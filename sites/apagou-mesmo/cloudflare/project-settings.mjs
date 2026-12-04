import {dataStore} from "./store.mjs";

// Keep the original project key stable for existing history and keyed IDs.
export async function changeProject(db,member,data){
  const key="premium-projects/"+member;
  const prior=await dataStore(db).getWithMetadata(key);
  const project=prior?.data.find(p=>p.name===data.name);
  if(!project)return {error:"missing"};
  if(data.type==="rename"){
    const title=typeof data.title==="string"?data.title.trim():"";
    if(!title||title.length>80||prior.data.some(p=>p!==project && (p.title||p.name).toLowerCase()===title.toLowerCase()))return {error:"invalid"};
    project.title=title;
  }else if(data.type==="archive"||data.type==="restore"){
    project.archived=data.type==="archive";
  }else if(data.type!=="delete")return {error:"invalid"};
  const projects=data.type==="delete"?prior.data.filter(p=>p!==project):prior.data;
  const nextTag=crypto.randomUUID();
  const writes=[db.prepare("UPDATE workspace SET data_json=?,etag=? WHERE blob_key=? AND etag=?").bind(JSON.stringify(projects),nextTag,key,prior.etag)];
  if(data.type==="delete"){
    for(const table of ["project_references","project_receipts","project_checks"]){
      writes.push(db.prepare("DELETE FROM "+table+" WHERE member=? AND project=? COLLATE NOCASE AND EXISTS(SELECT 1 FROM workspace WHERE blob_key=? AND etag=?)").bind(member,table==="project_checks"?project.name:project.name.toLowerCase(),key,nextTag));
    }
  }
  const [update]=await db.batch(writes);
  return update.meta.changes?{projects}:{error:"retry"};
}
