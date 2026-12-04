import test from "node:test";
import assert from "node:assert/strict";
import {DatabaseSync} from "node:sqlite";
import {readFileSync} from "node:fs";
import {createHash,createHmac} from "node:crypto";
import {billing,signed,endOfMonthPeriod} from "../cloudflare/billing.mjs";
import {metering,compare} from "../cloudflare/metering.mjs";

const origin="https://sandbox.example",cookie="__Host-am-session=test",secret="fixture";
function setup(){
 const sqlite=new DatabaseSync(":memory:");
 sqlite.exec("CREATE TABLE members(id,email,rev);CREATE TABLE sessions(token,member_id,rev,expires);CREATE TABLE plan_grants(member_id,expires_at);CREATE TABLE plan_revocations(member_id,last_grant);INSERT INTO members VALUES('qa','buyer@example.invalid',1)");
 sqlite.prepare("INSERT INTO sessions VALUES(?,'qa',1,9999999999)").run(createHash("sha256").update("test").digest("hex"));
 sqlite.exec(readFileSync(new URL("../cloudflare/migration/billing.sql",import.meta.url),"utf8"));
 sqlite.exec(readFileSync(new URL("../cloudflare/migration/billing_events.sql",import.meta.url),"utf8"));
 sqlite.exec(readFileSync(new URL("./migration/project_references.sql",import.meta.url),"utf8"));
 const db={prepare(sql){const stmt=sqlite.prepare(sql);return{bind(...values){return{first:()=>stmt.get(...values),all:()=>({results:stmt.all(...values)}),run:()=>({meta:stmt.run(...values)})};},first:()=>stmt.get()};},
 async batch(list){sqlite.exec("BEGIN");try{const results=list.map(x=>x.run());sqlite.exec("COMMIT");return results;}catch(e){sqlite.exec("ROLLBACK");throw e;}}};
 return {sqlite,ACCOUNTS:db,MP_MODE:"sandbox",MP_TEST_MEMBER_ID:"qa",MP_TEST_BUYER_EMAIL:"buyer@example.invalid",MP_ACCESS_TOKEN:"fixture",MP_COLLECTOR_ID:"42",MP_WEBHOOK_SECRET:secret};
}
function req(path,data){
 return new Request(origin+path,{method:data?"POST":"GET",headers:{Cookie:cookie,Origin:origin,"Content-Type":"application/json"},body:data?JSON.stringify(data):undefined});
}
function hook(type,id){
 const ts=Math.floor(Date.now()/1000),rid="test";
 const v1=createHmac("sha256",secret).update("id:"+id+";request-id:"+rid+";ts:"+ts+";").digest("hex");
 return new Request(origin+"/api/billing/webhook?data.id="+id,{method:"POST",headers:{"x-request-id":rid,"x-signature":"ts="+ts+",v1="+v1},body:JSON.stringify({type,data:{id}})});
}
test("limites atômicos, registros, histórico, virada do mês e CSV multilinha",async()=>{
 const env=setup(),data={batch:'id,nome\r\n1,"A\nB"\r\n2,Bruno',exclusions:"id\n1",batch_key:"id",exclusion_key:"id",batch_separator:",",exclusion_separator:","};
 assert.equal(compare(data,2).csv,"id,nome\r\n2,Bruno\r\n");assert.throws(()=>compare(data,1));
 env.sqlite.exec("UPDATE plan_limits SET history=2");
 for(let i=0;i<5;i++)assert.equal((await metering(req("/api/analysis/csv",data),env)).status,200);
 assert.equal((await metering(req("/api/analysis/csv",data),env)).status,429);
 assert.equal(env.sqlite.prepare("select count(*) n from analysis_runs").get().n,2);
 env.sqlite.exec("UPDATE analysis_usage SET cycle='2000-01'");
 assert.equal((await metering(req("/api/analysis/profile",{format:"json",input:'[{"a":1}]'}),env)).status,200);
 env.sqlite.exec("UPDATE plan_limits SET bytes=2");
 assert.equal((await metering(req("/api/analysis/csv",data),env)).status,400);
});
test("checkout, notificação validada, repetição, cancelamento e estorno",async()=>{
 const env=setup(),old=globalThis.fetch,now=Date.now(),iso=new Date(now).toISOString();
 let pre,refund=false,created=0,paymentState="pending",cents=1990;
 globalThis.fetch=async(url,options)=>{
   if(url.endsWith("/preapproval")&&options.method==="POST"){created++;pre={...JSON.parse(options.body),id:"sub1",collector_id:42,last_modified:iso,init_point:"https://www.mercadopago.com.br/subscriptions/checkout?preapproval_id=sub1"};return Response.json(pre);}
   if(url.endsWith("/preapproval/sub1")){if(options.method==="PUT")pre.status="cancelled";return Response.json(pre);}
   if(url.endsWith("/authorized_payments/11"))return Response.json({external_reference:pre.external_reference,preapproval_id:"sub1",debit_date:iso,currency_id:"BRL",transaction_amount:19.90,payment:{id:99}});
   if(url.endsWith("/v1/payments/99"))return Response.json({id:99,collector_id:42,live_mode:false,currency_id:"BRL",transaction_amount:cents/100,date_last_updated:new Date(now+(refund?2000:0)).toISOString(),status:refund?"refunded":paymentState});
   throw Error("Unexpected API call");
 };
 try{
 const status=async()=>await (await billing(req("/api/billing/status"),env)).json();
 assert.equal((await billing(req("/api/billing/checkout",{}),{...env,MP_ACCESS_TOKEN:""})).status,503);
 for(let i=0;i<2;i++)assert.equal((await billing(req("/api/billing/checkout",{}),env)).status,200);
 assert.equal(created,1);assert.equal(env.sqlite.prepare("SELECT count(*) n FROM billing_events WHERE kind='subscription'").get().n,2);assert.equal((await status()).plan.active,false);
 const invalid=hook("payment","99");invalid.headers.set("x-signature","ts=1,v1=bad");
 assert.equal((await billing(invalid,env)).status,403);
 assert.equal(signed(hook("payment","99"),secret,now+600000),false);
 assert.equal((await billing(hook("subscription_authorized_payment","11"),env)).status,200);
 assert.equal((await status()).plan.active,false);
 cents=100;assert.equal((await billing(hook("payment","99"),env)).status,503);assert.equal((await status()).plan.active,false);
 cents=1990;paymentState="approved";
 for(let i=0;i<2;i++)assert.equal((await billing(hook("subscription_authorized_payment","11"),env)).status,200);
 assert.equal((await status()).plan.active,true);assert.equal((await status()).payments.length,1);
 assert.equal((await billing(req("/api/billing/cancel",{}),env)).status,200);
 assert.equal((await status()).plan.active,true);
 assert.equal((await billing(req("/api/billing/checkout",{}),env)).status,409);
 env.sqlite.exec("UPDATE billing_payments SET ends=1");assert.equal((await status()).plan.active,false);
 env.sqlite.prepare("UPDATE billing_payments SET ends=?").run(endOfMonthPeriod(now));
 refund=true;await billing(hook("payment","99"),env);assert.equal((await status()).plan.active,false);
 assert.equal(new Date(endOfMonthPeriod(Date.parse("2024-01-31T12:00Z"))).toISOString(),"2024-02-29T12:00:00.000Z");
 }finally{globalThis.fetch=old;}
});

test("referência protegida: prévia, duplicatas, escopo, reuso, rotação e remoção",async()=>{
 const env=setup();
 env.REFERENCE_SECRET="a".repeat(48);
 env.sqlite.exec("CREATE UNIQUE INDEX member_pk ON members(id); CREATE TABLE workspace(blob_key PRIMARY KEY,data_json,metadata_json,etag)");
 env.sqlite.exec(readFileSync(new URL("./migration/project_references.sql",import.meta.url),"utf8"));
 env.sqlite.exec(readFileSync(new URL("./migration/project_checks.sql",import.meta.url),"utf8"));
 env.sqlite.prepare("INSERT INTO workspace VALUES(?,?,?,?)").run("premium-projects/qa",'[{"name":"CRM"}]',"{}","1");
 const route="/api/analysis/reference?project=CRM";
 const post=data=>metering(req(route,data),env);
 const source={action:"preview",version:null,column:"id",separator:",",origin:"CRM",csv:"id\n001\nA\na\n001"};
 const preview=await (await post(source)).json();
 assert.equal(preview.amount,3);assert.equal(preview.duplicates,1);
 assert.equal((await post({...source,action:"save",proof:"bad"})).status,409);
 const saved=await (await post({...source,action:"save",proof:preview.proof})).json();
 assert.ok(saved.version);
 assert.equal((await post({...source,action:"save",proof:preview.proof})).status,409);
 const check={batch:"id\n1\nA\n001\na\nB",batch_key:"id",batch_separator:",",reference:{project:"CRM",version:saved.version}};
 const compareSaved=()=>metering(req("/api/analysis/csv",check),env);
 const result=await (await compareSaved()).json();assert.equal(result.bloqueados,3);
 assert.equal(result.csv,"id\r\n1\r\nB\r\n");
 const receipt=()=>metering(req("/api/analysis/receipt?run="+result.run),env);
 assert.equal((await (await receipt()).json()).version,saved.version);
 assert.equal(env.sqlite.prepare("SELECT count(*) n FROM project_checks").get().n,1);
 const data=await (await metering(req(route),env)).json();assert.equal(data.reference.fingerprints,undefined);
 env.sqlite.exec("INSERT INTO members VALUES('other','other@example.invalid',1); UPDATE sessions SET member_id='other'");
 assert.equal((await receipt()).status,404);assert.equal((await metering(req(route),env)).status,404);assert.equal((await compareSaved()).status,409);
 env.sqlite.exec("UPDATE sessions SET member_id='qa'");env.REFERENCE_SECRET="b".repeat(48);
 assert.equal((await compareSaved()).status,409);
 assert.equal((await post({action:"disable",version:saved.version})).status,200);
 const disabled=(await (await metering(req(route),env)).json()).reference;
 assert.equal(disabled.active,0);
 assert.equal((await post({action:"remove",version:disabled.version})).status,200);
 assert.equal((await (await metering(req(route),env)).json()).reference,null);
});
test("recibo avulso mantém somente o escopo e as contagens da execução",async()=>{
 const env=setup();
 const data={batch:"id\n001\n1\nX\nX",batch_key:"id",batch_separator:",",exclusions:"id\n001",exclusion_key:"id",exclusion_separator:","};
 const analysis=await(await metering(req("/api/analysis/csv",data),env)).json();
 const response=await metering(req("/api/analysis/receipt?run="+analysis.run),env);
 assert.equal(response.status,200);
 const receipt=await response.json();
 assert.equal(receipt.run,analysis.run);
 assert.deepEqual([receipt.records,receipt.conflicts,receipt.review,receipt.cleared],[4,1,2,1]);
 assert.equal(receipt.project,"");
 assert.equal(receipt.csv,undefined);
});
