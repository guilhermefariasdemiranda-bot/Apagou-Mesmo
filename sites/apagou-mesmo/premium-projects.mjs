export async function updateProject(store,id,data,normalized=false){
  const name=typeof data?.name==="string"?data.name.trim():"";
  if(!name || name.length>80 || !["rules","snapshot"].includes(data.type))return {error:"invalid"};
  let rules,summary;
  if(data.type==="rules"){
    rules={};
    for(const k of ["batch_key","exclusion_key","batch_separator","exclusion_separator"]){
      const v=data.rules?.[k];
      if(typeof v!=="string"||!v.trim()||v.length>256||(k.endsWith("separator")&&![";",","].includes(v)))return {error:"invalid"};
      rules[k]=v;
    }
  }else{
    summary={};
    for(const k of ["total","bloqueados","revisar","sem_conflito"]){
      const v=data.summary?.[k];
      if(!Number.isSafeInteger(v)||v<0||v>1048576)return {error:"invalid"};
      summary[k]=v;
    }
    if(summary.total!==summary.bloqueados+summary.revisar+summary.sem_conflito || !/^[a-f0-9-]{36}$/i.test(data.run||""))return {error:"invalid"};
  }
  const key="premium-projects/"+id;
  for(let attempt=0;attempt<4;attempt++){
    const prior=await store.getWithMetadata(key,{type:"json"}),projects=prior?.data||[];
    let project=projects.find(x=>x.name.toLowerCase()===name.toLowerCase());
    if(!project){
      if(projects.length>=30)return {error:"limit"};
      project={name,history:[]};projects.push(project);
    }
    if(rules)project.rules=rules;
    if(summary && !normalized && !project.history.some(x=>x.run===data.run)){
      project.history.unshift({...summary,at:Date.now(),run:data.run});
      project.history=project.history.slice(0,12);
    }
    const saved=await store.setJSON(key,projects,prior?{onlyIfMatch:prior.etag}:{onlyIfNew:true});
    if(saved.modified)return {projects};
  }
  return {error:"retry"};
}
