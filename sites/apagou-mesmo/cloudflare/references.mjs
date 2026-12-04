import {createHmac} from "node:crypto";
import {dataStore} from "./store.mjs";

export function referenceKey(secret, member, project) {
  return createHmac("sha256", secret).update(JSON.stringify(["reference-v1", member, project])).digest();
}
export const fingerprint = (key, value) => createHmac("sha256", key).update(value).digest("base64url");
const reply = (data, status=200) => Response.json(data,{status,headers:{"Cache-Control":"private,no-store"}});
const metadata = "version,updated,origin,amount,active";
export async function projectReference(request, env, user, parseCsv, readBody, bytes, rows) {
  if (!env.REFERENCE_SECRET || env.REFERENCE_SECRET.length < 32) return reply({detail:"Referências salvas indisponíveis."},503);
  const url=new URL(request.url);
  const project=(url.searchParams.get("project")||"").trim().toLowerCase();
  if(!project || project.length>80)return reply({},400);
  const db=env.ACCOUNTS;
  const projectKey="premium-projects/"+user.id;
  const snapshot=await dataStore(db).getWithMetadata(projectKey);
  const projects=snapshot?.data||[];
  if(!projects.some(p=>!p.archived && p.name.toLowerCase()===project))return reply({},404);
  const where=" WHERE member=? AND project=?";
  const current=await db.prepare("SELECT "+metadata+" FROM project_references"+where).bind(user.id,project).first();
  if(request.method==="GET")return reply({reference:current??null});
  if(request.method!=="POST"||request.headers.get("origin")!==url.origin)return reply({},403);
  let data;
  try{data=await readBody(request,bytes*2+2048);}catch{return reply({detail:"Envio inválido ou muito grande."},400);}
  if(!data || typeof data!=="object")return reply({},400);
  if((current?.version||null)!==data.version)return reply({detail:"A referência mudou. Consulte o projeto novamente."},409);
  if(["remove","disable"].includes(data.action)){
    if(!current)return reply({},404);
    const sql=data.action==="remove"?"DELETE FROM project_references":"UPDATE project_references SET active=0,version=lower(hex(randomblob(16)))";
    const change=await db.prepare(sql+where+" AND version=?").bind(user.id,project,data.version).run();
    return reply({},change.meta.changes?200:409);
  }
  if(!["preview","save"].includes(data.action)||typeof data.csv!=="string"||Buffer.byteLength(data.csv)>bytes||typeof data.origin!=="string"||!data.origin.trim()||data.origin.length>80)return reply({detail:"Informe a origem e um CSV válido."},400);
  const key=referenceKey(env.REFERENCE_SECRET,user.id,project);
  let ids;
  try{ids=parseCsv(data.csv,data.column,data.separator,Math.min(rows,10000)).rows.map(row=>row.id);}
  catch{return reply({detail:"Revise a coluna, o separador e o limite de 10.000 linhas."},400);}
  if(ids.some(id=>!id))return reply({detail:"Corrija os IDs vazios antes de salvar."},400);
  const hashes=[...new Set(ids.map(id=>fingerprint(key,id)))].sort();
  const encoded=JSON.stringify(hashes);
  const proof=fingerprint(key,JSON.stringify([data.version,data.origin,data.column,data.separator,encoded,ids.length]));
  if(data.action==="preview")return reply({amount:hashes.length,duplicates:ids.length-hashes.length,proof});
  if(data.proof!==proof)return reply({detail:"Confira a prévia antes de salvar."},409);
  const version=crypto.randomUUID(),tag=fingerprint(key,"").slice(0,16);
  const values=[version,Date.now(),data.origin.trim(),encoded,hashes.length,tag,user.id,project];
  const guard="EXISTS(SELECT 1 FROM workspace WHERE blob_key=? AND etag=?)";
  const statement=current
    ? db.prepare("UPDATE project_references SET version=?,updated=?,origin=?,fingerprints=?,amount=?,key_tag=?,active=1"+where+" AND version=? AND "+guard).bind(...values,data.version,projectKey,snapshot.etag)
    : db.prepare("INSERT INTO project_references(version,updated,origin,fingerprints,amount,key_tag,member,project) SELECT ?,?,?,?,?,?,?,? WHERE "+guard+" ON CONFLICT DO NOTHING").bind(...values,projectKey,snapshot.etag);
  const written=await statement.run();
  return reply({version},written.meta.changes?200:409);
}
