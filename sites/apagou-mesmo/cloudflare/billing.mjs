import {createHmac,timingSafeEqual} from "node:crypto";
import {member} from "./auth.mjs";
import {plans} from "./plans.mjs";
const reply=(body,status=200)=>Response.json(body,{status,headers:{"Cache-Control":"private,no-store"}});
const safeId=id=>/^[a-zA-Z0-9_-]{1,100}$/.test(String(id||""));
const money=value=>Math.round(Number(value)*100);
export function signed(request,secret,now=Date.now()){
 const id=new URL(request.url).searchParams.get("data.id"),rid=request.headers.get("x-request-id");
 if(!secret||!safeId(id)||!rid)return false;
 const sig=Object.fromEntries((request.headers.get("x-signature")||"").split(",").map(x=>x.trim().split("=")));
 const ts=Number(sig.ts);
 if(!/^\d{10,13}$/.test(sig.ts)||Math.abs(now-(ts<1e12?ts*1000:ts))>300000||!/^[a-f0-9]{64}$/i.test(sig.v1||""))return false;
 const digest=createHmac("sha256",secret).update("id:"+id.toLowerCase()+";request-id:"+rid+";ts:"+sig.ts+";").digest();
 return timingSafeEqual(digest,Buffer.from(sig.v1,"hex"));
}
export function endOfMonthPeriod(start){
 const d=new Date(start),day=d.getUTCDate();d.setUTCDate(1);d.setUTCMonth(d.getUTCMonth()+1);
 const last=new Date(Date.UTC(d.getUTCFullYear(),d.getUTCMonth()+1,0)).getUTCDate();d.setUTCDate(Math.min(day,last));return +d;
}
function enabled(env){return ["sandbox","live"].includes(env.MP_MODE)&&!!env.MP_ACCESS_TOKEN&&!!env.MP_WEBHOOK_SECRET&&!!env.MP_COLLECTOR_ID&&(env.MP_MODE==="live"?env.MP_LIVE_VERIFIED==="yes":(!!env.MP_TEST_BUYER_EMAIL&&!!env.MP_TEST_MEMBER_ID));}
async function mp(env,path,method="GET",body,key){
 const response=await fetch("https://api.mercadopago.com"+path,{method,redirect:"error",headers:{Authorization:"Bearer "+env.MP_ACCESS_TOKEN,"Content-Type":"application/json",...(key?{"X-Idempotency-Key":key}:{})},body:body?JSON.stringify(body):undefined});
 if(!response.ok){const e=Error("provider");e.http=response.status;throw e;}return response.json();
}
async function syncSubscription(env,sub,raw){
 if(raw.external_reference!==sub.ref||!safeId(raw.id)||String(raw.collector_id)!==env.MP_COLLECTOR_ID||raw.auto_recurring?.currency_id!=="BRL"||money(raw.auto_recurring.transaction_amount)!==1990||raw.auto_recurring.frequency!==1||raw.auto_recurring.frequency_type!=="months")throw Error("identity");
 if(!["pending","authorized","paused","cancelled"].includes(raw.status))throw Error("state");
 const url=raw.init_point?new URL(raw.init_point):null;
 if(url&&(url.protocol!=="https:"||!["www.mercadopago.com.br","www.mercadopago.com","sandbox.mercadopago.com.br"].includes(url.hostname)))throw Error("checkout");
 await env.ACCOUNTS.prepare("UPDATE subscriptions SET provider=?,state=?,checkout=coalesce(?,checkout),next_due=?,modified=? WHERE ref=? AND (provider IS NULL OR provider=?) AND modified<=?").bind(String(raw.id),raw.status,url?.href||null,raw.next_payment_date||null,Date.parse(raw.last_modified)||0,sub.ref,String(raw.id),Date.parse(raw.last_modified)||0).run();
}
async function syncPayment(env,id,sub,start){
 const p=await mp(env,"/v1/payments/"+id);
 if(String(p.id)!==String(id)||String(p.collector_id)!==env.MP_COLLECTOR_ID||p.live_mode!==(env.MP_MODE==="live")||p.currency_id!=="BRL"||money(p.transaction_amount)!==1990)throw Error("payment");
 const modified=Date.parse(p.date_last_updated),at=Number(start);
 if(!Number.isFinite(modified)||!(at>0))throw Error("date");
 const state=Number(p.transaction_amount_refunded)>0?"refunded":p.status;
 await env.ACCOUNTS.prepare("INSERT INTO billing_payments VALUES(?,?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET state=excluded.state,modified=excluded.modified WHERE excluded.modified>=billing_payments.modified AND excluded.ref=billing_payments.ref").bind(String(id),sub.ref,state,1990,at,endOfMonthPeriod(at),modified).run();
}
async function applyInvoice(env,a){
  const sub=await env.ACCOUNTS.prepare("SELECT * FROM subscriptions WHERE ref=? AND mode=?").bind(String(a.external_reference),env.MP_MODE).first();
  if(sub){
   if(!safeId(a.preapproval_id))throw Error("association");
   await syncSubscription(env,sub,await mp(env,"/preapproval/"+a.preapproval_id));
   if(String(sub.provider||a.preapproval_id)!==String(a.preapproval_id))throw Error("association");
   if(a.currency_id!=="BRL"||money(a.transaction_amount)!==1990)throw Error("amount");
   if(safeId(a.payment?.id))await syncPayment(env,a.payment.id,sub,Date.parse(a.debit_date));
  }
}
async function notify(request,env){
 if(request.method!=="POST"||!signed(request,env.MP_WEBHOOK_SECRET))return reply({},403);
 const url=new URL(request.url),id=url.searchParams.get("data.id"),body=await request.json(),topic=url.searchParams.get("type")||body.type,db=env.ACCOUNTS;
 if(String(body.data?.id)!==id)return reply({},400);
 if(topic==="subscription_preapproval"){
  const raw=await mp(env,"/preapproval/"+id),sub=await db.prepare("SELECT * FROM subscriptions WHERE ref=? AND mode=?").bind(String(raw.external_reference),env.MP_MODE).first();
  if(sub)await syncSubscription(env,sub,raw);
 }else if(topic==="subscription_authorized_payment"){
  const a=await mp(env,"/authorized_payments/"+id);
  await applyInvoice(env,a);
 }else if(topic==="payment"){
  const sub=await db.prepare("SELECT s.ref,p.starts FROM subscriptions s JOIN billing_payments p ON p.ref=s.ref WHERE p.id=? AND s.mode=?").bind(id,env.MP_MODE).first();
  if(sub)await syncPayment(env,id,sub,sub.starts);
  else{
   const invoices=await mp(env,"/authorized_payments/search?payment_id="+encodeURIComponent(id));
   for(const invoice of invoices.results||[]){
    if(String(invoice.payment?.id)===id&&safeId(invoice.id))await applyInvoice(env,await mp(env,"/authorized_payments/"+invoice.id));
   }
  }
 }
 return reply({ok:true});
}
export async function billing(request,env){
 const url=new URL(request.url),action=url.pathname.split("/").pop(),db=env.ACCOUNTS,mode=env.MP_MODE||"disabled";
 try{
  if(action==="webhook")return enabled(env)?notify(request,env).catch(()=>reply({},503)):reply({},503);
  const user=await member(request,db);if(!user)return reply({},401);
  const ready=enabled(env)&&(mode==="live"||user.id===env.MP_TEST_MEMBER_ID);
  const get=()=>db.prepare("SELECT * FROM subscriptions WHERE member=? AND mode=? ORDER BY rowid DESC LIMIT 1").bind(user.id,mode).first();
  let sub=await get();
  if(action==="status"&&request.method==="GET"){
   const payments=(await db.prepare("SELECT p.state,p.cents,p.starts,p.ends FROM billing_payments p JOIN subscriptions s ON s.ref=p.ref WHERE s.member=? AND s.mode=? ORDER BY starts DESC LIMIT 100").bind(user.id,mode).all()).results;
   return reply({ready,state:sub?.state||"none",next:sub?.next_due,payments,plan:await plans(db,mode).status(user.id)});
  }
  if(request.method!=="POST"||request.headers.get("origin")!==url.origin)return reply({},403);
  if(!ready)return reply({error:"setup"},503);
  if(action==="cancel"&&sub?.provider){await syncSubscription(env,sub,await mp(env,"/preapproval/"+sub.provider,"PUT",{status:"cancelled"}));return reply({ok:true});}
  if(action!=="checkout")return reply({},400);
  if(sub?.state==="cancelled"&&(await plans(db,mode).status(user.id)).active)return reply({error:"paid_period"},409);
  if(!sub||["cancelled","failed"].includes(sub.state)){
   const ref=crypto.randomUUID();
   const insert=await db.prepare("INSERT OR IGNORE INTO subscriptions(ref,member,mode) VALUES(?,?,?)").bind(ref,user.id,mode).run();sub=await get();
   if(insert.meta.changes){let raw;try{raw=await mp(env,"/preapproval","POST",{reason:"Apagou Mesmo? Premium mensal",payer_email:mode==="sandbox"?env.MP_TEST_BUYER_EMAIL:user.email,external_reference:ref,auto_recurring:{frequency:1,frequency_type:"months",transaction_amount:19.90,currency_id:"BRL"},back_url:url.origin+"/assinar/",status:"pending"},ref);}catch(e){if([400,401,403,422].includes(e.http))await db.prepare("UPDATE subscriptions SET state='failed' WHERE ref=? AND provider IS NULL").bind(ref).run();throw e;}await syncSubscription(env,sub,raw);}
  }
  sub=await get();
  if(sub.state==="creating"){
   const list=await mp(env,"/preapproval/search?external_reference="+encodeURIComponent(sub.ref));
   const match=list.results?.find(x=>x.external_reference===sub.ref);
   if(match)await syncSubscription(env,sub,await mp(env,"/preapproval/"+match.id));sub=await get();
  }
  if(sub.state==="pending"&&sub.checkout)return reply({url:sub.checkout});
  return reply({error:sub.state},409);
 }catch{return reply({error:"provider_unavailable"},503);}
}
