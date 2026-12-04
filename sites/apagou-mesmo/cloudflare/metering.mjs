import {dataStore} from "./store.mjs";
import {projectReference,referenceKey,fingerprint} from "./references.mjs";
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
export function compare(data,max,saved=null){
 const a=csv(data.batch,data.batch_key,data.batch_separator,max);
 const b=saved?null:csv(data.exclusions,data.exclusion_key,data.exclusion_separator,max);
 if(b?.rows.some(r=>!r.id))fail("Existe um ID vazio na lista de exclusão.");
 const excluded=saved||new Set(b.rows.map(r=>r.id)),freq=new Map(),kept=[],conflitos=[],pendencias=[];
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
 if(kind==="receipt" && request.method==="GET"){
  const row=await db.prepare("SELECT p.run,p.project,p.origin,p.version,p.rules,p.review,p.cleared,r.at,r.records,r.conflicts FROM project_receipts p JOIN analysis_runs r ON r.member=p.member AND r.request=p.run WHERE p.member=? AND p.run=? AND (? OR r.seq IN (SELECT seq FROM analysis_runs WHERE member=? ORDER BY seq DESC LIMIT ?))").bind(user.id,url.searchParams.get("run"),plan.active?1:0,user.id,cfg.history).first();
  if(!row)return json({},404);
  return new Response(JSON.stringify({...row,scope:"Somente o lote e a versão indicada da referência; sem certificação de conformidade ou apagamento definitivo."},null,2),{headers:{"Content-Type":"application/json;charset=utf-8","Content-Disposition":"attachment; filename=conferencia.json","Cache-Control":"private,no-store"}});
 }
 if(kind==="reference")return projectReference(request,env,user,csv,bounded,bytes,rows);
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
 let result,total,conflicts,reference=null,projectTag,projectName;
 try{
  const data=await bounded(request,Math.min(32*1024*1024,bytes*4+4096));
  for(const v of kind==="csv"?(data.reference?[data.batch]:[data.batch,data.exclusions]):[data.input]){
   if(typeof v!=="string"||new TextEncoder().encode(v).length>bytes)fail("Limite de tamanho por arquivo atingido.");
  }
  if(kind==="csv"){let membership=null;
   if(data.reference){
    if(typeof data.reference.project!=="string"||!env.REFERENCE_SECRET)return json({detail:"Referência indisponível."},409);
    const project=data.reference.project.trim().toLowerCase();
    const snapshot=await dataStore(db).getWithMetadata("premium-projects/"+user.id);
    const projects=snapshot?.data||[];
    projectTag=snapshot?.etag;
    projectName=projects.find(p=>!p.archived && p.name.toLowerCase()===project)?.name;
    if(!projectName)return json({detail:"Projeto indisponível."},409);
    const stored=await db.prepare("SELECT * FROM project_references WHERE member=? AND project=? AND active=1 AND version=?").bind(user.id,project,String(data.reference.version)).first();
    if(!stored)return json({detail:"Referência alterada ou indisponível. Selecione o projeto novamente."},409);
    const key=referenceKey(env.REFERENCE_SECRET,user.id,project);
    if(stored.key_tag!==fingerprint(key,"").slice(0,16))return json({detail:"Reimporte a referência após a atualização da chave."},409);
    const hashes=new Set(JSON.parse(stored.fingerprints));
    membership={has:id=>hashes.has(fingerprint(key,id))};
    reference={project,version:stored.version,origin:stored.origin};
   }
   result=compare(data,rows,membership);total=result.total;conflicts=result.bloqueados;}
  else{result=profile(data.input,data.format,bytes);total=result.records;if(total>rows)fail("Limite de registros por análise atingido.");conflicts=result.fields.filter(f=>f.types.length>1).length;}
 }catch(e){return json({detail:e.code?"Confira o formato e o separador do CSV.":String(e.message).slice(0,180)},400);}
 const run=crypto.randomUUID();
 const quotaGuard="(? OR coalesce((SELECT count FROM analysis_usage WHERE member=? AND cycle=?),0)<(SELECT monthly FROM plan_limits WHERE id=1))";
 const snapshotGuard="EXISTS(SELECT 1 FROM project_references WHERE member=? AND project=? AND version=? AND active=1) AND EXISTS(SELECT 1 FROM workspace WHERE blob_key=? AND etag=?)";
 const scopeValues=reference?[user.id,reference.project,reference.version,"premium-projects/"+user.id,projectTag]:[];
 const insertSql="INSERT INTO analysis_runs(member,request,kind,at,records,conflicts,paid) SELECT ?,?,?,?,?,?,? WHERE "+quotaGuard+(reference?" AND "+snapshotGuard:"");
 const writes=[db.prepare(insertSql).bind(user.id,run,kind,now,total,conflicts,plan.active?1:0,plan.active?1:0,user.id,cycle,...scopeValues)];

 if(!plan.active)writes.push(db.prepare("DELETE FROM analysis_runs WHERE member=? AND paid=0 AND seq NOT IN (SELECT seq FROM analysis_runs WHERE member=? ORDER BY seq DESC LIMIT ?) AND changes()>0").bind(user.id,user.id,cfg.history));
 if(reference)writes.push(db.prepare("INSERT INTO project_checks(member,project,run,review,cleared) SELECT ?,?,?,?,? WHERE EXISTS(SELECT 1 FROM analysis_runs WHERE member=? AND request=?)").bind(user.id,projectName,run,result.revisar,result.sem_conflito,user.id,run));
 if(kind==="csv")writes.push(db.prepare("INSERT INTO project_receipts(member,run,project,version,origin,rules,review,cleared) SELECT ?,?,?,?,?,?,?,? WHERE EXISTS(SELECT 1 FROM analysis_runs WHERE member=? AND request=?)").bind(user.id,run,reference?.project||"",reference?.version||run,reference?.origin||"Lista CSV enviada nesta conferência","csv-1",result.revisar,result.sem_conflito,user.id,run));
 const [insert]=await db.batch(writes);
 if(!insert.meta.changes && reference && !(await db.prepare("SELECT 1 WHERE "+snapshotGuard).bind(...scopeValues).first()))return json({detail:"O projeto ou a referência mudou durante a conferência. Selecione o projeto novamente."},409);
 return insert.meta.changes?json({...result,run,reference,at:now,rulesVersion:"csv-1"}):json({detail:"Limite mensal atingido. Consulte Minha assinatura."},429);
}
