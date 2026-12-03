import {parse} from "csv-parse/browser/esm/sync";
import {member} from "./auth.mjs";
import {plans} from "./plans.mjs";
import {profile} from "../dist/oficina/profile.js";
export const ceiling=8*1024*1024;
const operationalRows=100000;
const json=(data,status=200)=>Response.json(data,{status,headers:{"Cache-Control":"private,no-store"}});
const fail=message=>{throw Error(message);};
function csv(text,column,delimiter,max){
 if(![",",";"].includes(delimiter)||typeof column!=="string"||text.includes("\0"))fail("CSV inválido.");
 const entries=parse(text,{delimiter,bom:true,skip_empty_lines:true,info:true,relax_column_count:false,to:max+2});
 const header=entries.shift()?.record||[],keys=header.map(s=>s.trim()),idx=keys.indexOf(column.trim());
 if(idx<0||keys.includes("")||new Set(keys).size!==keys.length)fail("Revise os nomes das colunas e o separador.");
 if(!entries.length||entries.length>max)fail("Quantidade de registros fora do limite por arquivo.");
 return {header,rows:entries.map(e=>({id:e.record[idx].trim(),linha:e.info.lines,values:e.record}))};
}
export function compare(data,max){
 const a=csv(data.batch,data.batch_key,data.batch_separator,max),b=csv(data.exclusions,data.exclusion_key,data.exclusion_separator,max);
 if(b.rows.some(r=>!r.id))fail("Existe um ID vazio na lista de exclusão.");
 const excluded=new Set(b.rows.map(r=>r.id)),freq=new Map(),kept=[],conflitos=[],pendencias=[];
 for(const {id} of a.rows)freq.set(id,(freq.get(id)||0)+1);
 for(const {id,linha,values} of a.rows){
  if(excluded.has(id))conflitos.push({id,linha});
  else if(!id||freq.get(id)>1)pendencias.push({id,linha,motivo:id?"ID duplicado no lote":"ID vazio"});
  else kept.push(values);
 }
 const sep=data.batch_separator;
 const escape=v=>(v.includes(sep)||/["\r\n]/.test(v))?'"'+v.replaceAll('"','""')+'"':v;
 return {total:a.rows.length,bloqueados:conflitos.length,revisar:pendencias.length,sem_conflito:kept.length,conflitos,pendencias,csv:kept.length&&!pendencias.length?[a.header,...kept].map(row=>row.map(escape).join(sep)+"\r\n").join(""):null};
}
async function bounded(request,limit){
 const reader=request.body?.getReader();if(!reader)fail("Conteúdo ausente.");
 const decode=new TextDecoder("utf-8",{fatal:true}),chunks=[];let bytes=0;
 for(;;){const {done,value}=await reader.read();if(done)break;bytes+=value.length;if(bytes>limit){await reader.cancel();fail("Envio acima do teto operacional.");}chunks.push(decode.decode(value,{stream:true}));}
 return JSON.parse(chunks.join("")+decode.decode());
}
export async function metering(request,env){
 const db=env.ACCOUNTS,user=await member(request,db);if(!user)return json({},401);
 const url=new URL(request.url),kind=url.pathname.split("/").pop(),now=Date.now(),cycle=new Date(now).toISOString().slice(0,7);
 const cfg=await db.prepare("SELECT * FROM plan_limits WHERE id=1").first(),plan=await plans(db,env.MP_MODE).status(user.id);
 const bytes=plan.active?ceiling:Math.min(cfg.bytes,ceiling),rows=plan.active?operationalRows:Math.min(cfg.records,operationalRows);
 if(kind==="usage"&&request.method==="GET"){
  const used=await db.prepare("SELECT count FROM analysis_usage WHERE member=? AND cycle=?").bind(user.id,cycle).first();
  const before=Number(url.searchParams.get("before"))||Number.MAX_SAFE_INTEGER;
  const history=(await db.prepare("SELECT seq,kind,at,records,conflicts FROM analysis_runs WHERE member=? AND seq<? AND (? OR seq IN (SELECT seq FROM analysis_runs WHERE member=? ORDER BY seq DESC LIMIT ?)) ORDER BY seq DESC LIMIT ?").bind(user.id,before,plan.active?1:0,user.id,cfg.history,50).all()).results;
  return json({used:used?.count||0,cycle,plan,limits:cfg,history});
 }
 if(request.method!=="POST"||request.headers.get("origin")!==url.origin||!["csv","profile"].includes(kind))return json({},403);
 if(!plan.active){
  const used=await db.prepare("SELECT count FROM analysis_usage WHERE member=? AND cycle=?").bind(user.id,cycle).first();
  if((used?.count||0)>=cfg.monthly)return json({detail:"Limite mensal atingido. Consulte Minha assinatura."},429);
 }
 let result,total,conflicts;
 try{
  const data=await bounded(request,Math.min(32*1024*1024,bytes*4+4096));
  for(const v of kind==="csv"?[data.batch,data.exclusions]:[data.input]){
   if(typeof v!=="string"||new TextEncoder().encode(v).length>bytes)fail("Limite de tamanho por arquivo atingido.");
  }
  if(kind==="csv"){result=compare(data,rows);total=result.total;conflicts=result.bloqueados;}
  else{result=profile(data.input,data.format,bytes);total=result.records;if(total>rows)fail("Limite de registros por análise atingido.");conflicts=result.fields.filter(f=>f.types.length>1).length;}
 }catch(e){return json({detail:e.code?"Confira o formato e o separador do CSV.":String(e.message).slice(0,180)},400);}
 const run=crypto.randomUUID();
 const writes=[db.prepare("INSERT INTO analysis_runs(member,request,kind,at,records,conflicts,paid) SELECT ?,?,?,?,?,?,? WHERE ? OR coalesce((SELECT count FROM analysis_usage WHERE member=? AND cycle=?),0)<(SELECT monthly FROM plan_limits WHERE id=1)").bind(user.id,run,kind,now,total,conflicts,plan.active?1:0,plan.active?1:0,user.id,cycle)];
 if(!plan.active)writes.push(db.prepare("DELETE FROM analysis_runs WHERE member=? AND paid=0 AND seq NOT IN (SELECT seq FROM analysis_runs WHERE member=? ORDER BY seq DESC LIMIT ?) AND changes()>0").bind(user.id,user.id,cfg.history));
 const [insert]=await db.batch(writes);
 return insert.meta.changes?json({...result,run}):json({detail:"Limite mensal atingido. Consulte Minha assinatura."},429);
}
