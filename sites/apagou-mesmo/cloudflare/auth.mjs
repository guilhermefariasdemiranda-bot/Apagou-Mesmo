import {google,hasGoogle} from "./google.mjs";
import {createHash,randomBytes,timingSafeEqual} from "node:crypto";

const siteOrigins=new Set(["https://apagoumesmo.pages.dev"]);
const legacy="https://apagoumesmo.netlify.app/.netlify/identity";
const name="__Host-am-session";
const hash=value=>createHash("sha256").update(value).digest("hex");
const nonce=()=>randomBytes(32).toString("hex");
const now=()=>Math.floor(Date.now()/1000);
const publicUser=row=>({id:row.id,email:row.email,confirmed_at:row.confirmed_at});
const reply=(data,status=200,headers={})=>Response.json(data,{status,headers:{"Cache-Control":"private, no-store",...headers}});
export const sessionCookie=request=>(request.headers.get("Cookie")||"").split(/;\s*/).find(x=>x.startsWith(name+"="))?.slice(name.length+1)||"";
const cookie=(value,age)=>name+"="+value+"; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age="+age;
export async function member(request,db){
  const token=sessionCookie(request);
  if(!token)return null;
  return db.prepare("SELECT m.* FROM sessions s JOIN members m ON m.id=s.member_id AND m.rev=s.rev WHERE s.token=? AND s.expires>?").bind(hash(token),now()).first();
}
async function issue(db,row,method){
  const token=nonce(),age=7*86400;
  const at=now();
  await db.batch([
    db.prepare("INSERT INTO sessions(token,member_id,rev,expires) VALUES (?,?,?,?)").bind(hash(token),row.id,row.rev,at+age),
    db.prepare("INSERT INTO login_events(member_id,occurred_at,method) VALUES (?,?,?)").bind(row.id,at,method)
  ]);
  return reply({user:publicUser(row)},200,{"Set-Cookie":cookie(token,age)});
}
async function derive(password,salt){
  const key=await crypto.subtle.importKey("raw",new TextEncoder().encode(password),"PBKDF2",false,["deriveBits"]);
  const bits=await crypto.subtle.deriveBits({name:"PBKDF2",hash:"SHA-512",salt:Buffer.from(salt,"hex"),iterations:100000},key,256);
  return Buffer.from(bits);
}
async function encode(password){
  const salt=randomBytes(24).toString("hex");
  return salt+":"+(await derive(password,salt)).toString("hex");
}
export async function verifyPassword(row,password){
  if(!row?.password_hash || typeof password!=="string" || password.length>2048)return false;
  const [salt,digest]=row.password_hash.split(":");
  return timingSafeEqual(await derive(password,salt),Buffer.from(digest,"hex"));
}
export async function limit(db,key,max,seconds){
  const t=now();
  const value=await db.prepare("INSERT INTO account_limits VALUES(?,?,1) ON CONFLICT(key) DO UPDATE SET count=CASE WHEN until_at<=? THEN 1 ELSE count+1 END,until_at=CASE WHEN until_at<=? THEN excluded.until_at ELSE until_at END RETURNING count").bind(hash(key),t+seconds,t,t).first();
  return value.count<=max;
}
async function byEmail(db,email){return db.prepare("SELECT * FROM members WHERE email=?").bind(email).first();}
export async function sendMail(env,email,subject,text){
  const r=await fetch("https://api.brevo.com/v3/smtp/email",{method:"POST",redirect:"manual",headers:{"api-key":env.BREVO_API_KEY,"Content-Type":"application/json"},body:JSON.stringify({
    sender:{name:"Apagou Mesmo",email:"guilherme.fariasdemiranda@gmail.com"},to:[{email}],subject,textContent:text
  })});
  if(!r.ok)throw Error("Brevo HTTP "+r.status);
}
async function mailLink(env,row,signup,origin){
  const token=nonce(),db=env.ACCOUNTS;
  await db.prepare("INSERT INTO account_links VALUES(?,?,?,?)").bind(hash(token),row.id,row.rev,now()+1200).run();
  const subject=signup?"Confirme sua conta no Apagou Mesmo?":"Recuperação de senha · Apagou Mesmo?";
  try{
    await sendMail(env,row.email,subject,"Abra o link abaixo para definir sua senha. Ele vale por 20 minutos e pode ser usado uma vez.\n\n"+origin+"/conta/#am_reset="+token+"\n\nSe você não fez este pedido, ignore esta mensagem.");
  }catch(error){await db.prepare("DELETE FROM account_links WHERE token=?").bind(hash(token)).run();throw error;}
}
async function oldUser(accessToken){
  const r=await fetch(legacy+"/user",{headers:{Authorization:"Bearer "+accessToken},redirect:"manual"});
  if(!r.ok)return null;
  return r.json();
}
export async function changePassword(db,row,password){
  const digest=await encode(password);
  const result=await db.prepare("UPDATE members SET password_hash=?,legacy=0,rev=rev+1 WHERE id=? AND rev=?").bind(digest,row.id,row.rev).run();
  return result.meta.changes===1;
}
export async function auth(request,env){
  const origin=new URL(request.url).origin;
  if(!siteOrigins.has(origin))return reply({error:"request"},403);
  const db=env.ACCOUNTS,path=new URL(request.url).pathname.slice("/api/account/".length);
  if(request.method==="GET" && path==="settings")return reply({disableSignup:false,providers:{google:true},nativeGoogle:hasGoogle(env)});
  if(request.method==="GET" && (path==="google" || path==="google/callback"))return google(request,env,issue);
  if(request.method==="GET" && path==="me"){
    const row=await member(request,db);return reply({user:row?publicUser(row):null});
  }
  if(request.method!=="POST" || request.headers.get("Origin")!==origin || !request.headers.get("Content-Type")?.startsWith("application/json"))return reply({error:"request"},403);
  const raw=await request.text();if(raw.length>10000)return reply({error:"size"},413);
  let data;try{data=JSON.parse(raw);}catch{return reply({error:"request"},400);}
  if(!data || typeof data!=="object")return reply({error:"request"},400);
  if(path==="logout"){await db.prepare("DELETE FROM sessions WHERE token=?").bind(hash(sessionCookie(request))).run();return reply({ok:true},200,{"Set-Cookie":cookie("",0)});}
  const ip=request.headers.get("CF-Connecting-IP")||"unknown";
  if(!await limit(db,"ip:"+ip,60,600))return reply({error:"wait"},429);
  if(path==="redeem"){
    if(typeof data.token!=="string"||!/^\w{64}$/.test(data.token)||typeof data.password!=="string"||data.password.length<8||data.password.length>256)return reply({error:"invalid"},400);
    const key=hash(data.token);
    const link=await db.prepare("SELECT member_id,rev FROM account_links WHERE token=? AND expires>?").bind(key,now()).first();
    if(!link)return reply({error:"expired"},400);
    const digest=await encode(data.password);
    const row=await db.prepare("UPDATE members SET password_hash=?,legacy=0,confirmed_at=coalesce(confirmed_at,?),rev=rev+1 WHERE id=? AND rev=? AND EXISTS (SELECT 1 FROM account_links WHERE token=? AND expires>?) RETURNING *").bind(digest,new Date().toISOString(),link.member_id,link.rev,key,now()).first();
    if(!row)return reply({error:"expired"},400);
    return issue(db,row,"email_link");
  }
  if(path==="exchange"){
    // Transitional Google/old-session callback: resolve the original ID at the issuer.
    const token=data.token;if(typeof token!=="string" || token.length>8000)return reply({error:"login"},401);
    const identity=await oldUser(token);
    if(!identity?.confirmed_at)return reply({error:"login"},401);
    const email=identity.email.trim().toLowerCase();
    if(identity.app_metadata?.provider==="google"){
      await db.prepare("INSERT INTO members(id,email,confirmed_at,legacy) VALUES(?,?,?,1) ON CONFLICT DO NOTHING").bind(identity.id,email,identity.confirmed_at).run();
    }
    const row=await byEmail(db,email);
    if(!row||row.id!==identity.id||(!row.legacy && identity.app_metadata?.provider!=="google"))return reply({error:"login"},401);
    return issue(db,row,identity.app_metadata?.provider==="google"?"google":"migration");
  }
  const email=String(data.email||"").trim().toLowerCase();
  if(email.length>254||!/^\S+@[^\s@]+\.[^\s@]+$/.test(email))return reply({error:"email"},400);
  let row=await byEmail(db,email);
  if(path==="recover"||path==="signup"){
    if(!await limit(db,"mail:"+email,3,900) || !await limit(db,"send:"+ip,8,900))return reply({ok:true});
    if(path==="signup" && !row){
      await db.prepare("INSERT INTO members(id,email) VALUES(?,?) ON CONFLICT(email) DO NOTHING").bind(crypto.randomUUID(),email).run();
      row=await byEmail(db,email);
    }
    if(row && (path==="recover" || !row.confirmed_at))await mailLink(env,row,path==="signup",origin);
    return reply({ok:true});
  }
  if(path!=="login")return reply({error:"request"},404);
  if(!await limit(db,"login:"+email,20,600))return reply({error:"wait"},429);
  const password=data.password;
  if(typeof password!=="string"||!password||password.length>2048||!row?.confirmed_at)return reply({error:"login"},401);
  if(await verifyPassword(row,password))return issue(db,row,"password");
  if(row.password_hash||!row.legacy)return reply({error:"login"},401);
  // Imported hashes are unavailable. Validate once with the original provider.
  const r=await fetch(legacy+"/token",{method:"POST",redirect:"manual",body:new URLSearchParams({grant_type:"password",username:email,password})});
  if(!r.ok)return reply({error:"login"},401);
  const identity=await oldUser((await r.json()).access_token);
  if(identity?.id!==row.id || identity.email?.toLowerCase()!==email)return reply({error:"login"},401);
  if(!await changePassword(db,row,password))return reply({error:"retry"},409);
  return issue(db,await byEmail(db,email),"password");
}
