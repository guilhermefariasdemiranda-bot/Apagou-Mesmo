import {createHash} from "node:crypto";
import {monthlyPix} from "./pix.mjs";
import {updateProject} from "./premium-projects.mjs";


const sections = new Set(["inicio","oficina","conferir","investigar","evidencias","guia","administrador"]);
const shareable = new Set(["oficina","conferir","investigar","evidencias"]);
const json = (body,status=200) => Response.json(body,{status,headers:{"Cache-Control":"private, no-store","Vary":"Cookie"}});
// The first verified sign-in of the designated mailbox permanently binds its Identity ID.
const ownerMailboxHash="aa85e7b005ce1b4f5ce408ae626575ca93e1b8dd050e6ffac1d4a2e59e2ed84e";
async function isOwner(user,store) {
  if(!(user.confirmed_at || user.email_confirmed_at))return false;
  if(createHash("sha256").update(user.email.trim().toLowerCase()).digest("hex")!==ownerMailboxHash)return false;
  const configured=process.env.ADMIN_OWNER_ID?.trim();
  if(configured)return user.id===configured;
  const key="authorization/site-owner";
  const existing=await store.get(key,{type:"json"});
  if(existing)return existing.id===user.id;
  const claim=await store.setJSON(key,{id:user.id},{onlyIfNew:true});
  if(claim.modified)return true;
  return (await store.get(key,{type:"json"}))?.id===user.id;
}

async function record(store,user,section,visit) {
  const key="users/"+user.id;
  for(let attempt=0;attempt<4;attempt++){
    const prior=await store.getWithMetadata(key,{type:"json"});
    const now=Date.now();
    const row=prior?.data || {first:now,visits:{}};
    if (visit) row.visits[section]=(row.visits[section] || 0)+1;
    Object.assign(row,{last:now,section,email:user.email});
    const saved=await store.setJSON(key,row,prior?{onlyIfMatch:prior.etag}:{onlyIfNew:true});
    if(saved.modified) return;
  }
  throw Error("Concurrent update");
}
async function rows(store,prefix){
  const result=[];
  for await (const page of store.list({prefix,paginate:true})) {
    for(let i=0;i<page.blobs.length;i+=16) {
      const items=await Promise.all(page.blobs.slice(i,i+16).map(async ({key})=>prefix==="files/"
        ? (await store.getMetadata(key))?.metadata : store.get(key,{type:"json"})));
      result.push(...items.filter(Boolean));
    }
  }
  return result;
}
export async function workspace(request,user,store,services){
  try {
    const url=new URL(request.url), action=url.searchParams.get("action");
    if(!user) return json({error:"login"},401);
    if(request.method==="GET" && action==="news")return json(await services.news());
    const owner=await isOwner(user,store);
    if(!owner && ["dashboard","report","configure-pix","grant-plan","grant-history","manage-plan"].includes(action))return json({error:"forbidden"},403);
    if(request.method==="GET" && action==="grant-history"){
      const [grants,active]=await Promise.all([services.plans.list(),services.plans.active()]);
      return json({grants,active});
    }
    if(action==="plan-limits"){
      if(!owner)return json({},403);
      return services.limits(request);
    }
    if(request.method==="GET" && action==="my-plan")return json(await services.plans.status(user.id));
    if(request.method==="GET" && action==="premium-welcome"){
      const plan=await services.plans.status(user.id);
      const seen=plan.active && Boolean(await store.get("premium-welcome/"+user.id,{type:"json"}));
      return json({...plan,seen});
    }
    if(request.method==="GET" && action==="saved-rules"){
      return json({rules:await store.get("plan-rules/"+user.id,{type:"json"})});
    }
    if(request.method==="GET" && action==="project-history")return json({runs:await services.projectHistory(user.id,url.searchParams.get("name")||"",Number(url.searchParams.get("before"))||Number.MAX_SAFE_INTEGER)});
    if(request.method==="GET" && action==="projects"){
      const projects=await store.get("premium-projects/"+user.id,{type:"json"})||[];
      return json({projects:services.recentProjects?await services.recentProjects(user.id,projects):projects});
    }

    if(request.method==="GET" && action==="access")return json({owner,locked:false,enabled:false});
    if(request.method==="GET" && action==="monthly-pix"){
      const pix=await store.get("billing/monthly-pix",{type:"json"});
      return pix?.enabled===true?json(monthlyPix(pix.name,pix.city)):json({error:"closed"},404);
    }
    if(request.method==="GET" && action==="configure-pix"){
      return json(await store.get("billing/monthly-pix",{type:"json"}) || {enabled:false});
    }
    if(request.method==="GET" && action==="my-files"){
      const files=await Promise.all([...shareable].map(async section=>(await store.getMetadata("files/"+user.id+"/"+section))?.metadata));
      return json({files:files.filter(Boolean).sort((a,b)=>b.at-a.at)});
    }
    if(request.method==="GET" && action==="my-file"){
      const section=url.searchParams.get("section");if(!shareable.has(section))return json({error:"invalid"},400);
      const file=await store.get("files/"+user.id+"/"+section,{type:"json"});
      return file?json(file):json({error:"missing"},404);
    }
    if(request.method==="GET"){
      if(!owner) return json({error:"forbidden"},403);
      if(action==="report"){
        const id=url.searchParams.get("id") || "";
        if(!/^[\w-]+\/(oficina|conferir|investigar|evidencias)$/.test(id)) return json({error:"invalid"},400);
        const data=await store.get("files/"+id,{type:"json"});
        return data ? json(data) : json({error:"missing"},404);
      }
      if(action!=="dashboard") return json({error:"unknown"},404);
      const [people,reports,accounts,logins,pilots,interests]=await Promise.all([rows(store,"users/"),rows(store,"files/"),services.accountCounts?.(),services.recentLogins?.(),rows(store,"pilot/"),rows(store,"plan-interest/")]);
      return json({now:Date.now(),accounts,logins,interests:interests.sort((a,b)=>b.at-a.at),pilots:pilots.sort((a,b)=>b.at-a.at),people:people.sort((a,b)=>b.last-a.last),reports:reports.sort((a,b)=>b.at-a.at)});
    }
    if(request.method!=="POST" || request.headers.get("origin")!==url.origin ||
       !request.headers.get("content-type")?.startsWith("application/json")) return json({error:"request"},403);
    const raw=await request.text();
    if(raw.length>160000) return json({error:"size"},413);
    let data;
    try{data=JSON.parse(raw);}catch{return json({error:"invalid"},400);}
    if(action==="projects"){
      if(data.type==="snapshot" && services.tagCheck && !await services.tagCheck(user.id,data))return json({error:"analysis"},400);
      const result=services.changeProject && ["rename","archive","restore","delete"].includes(data.type)?await services.changeProject(user.id,data):await updateProject(store,user.id,data,Boolean(services.tagCheck));
      if(result.projects&&services.recentProjects)result.projects=await services.recentProjects(user.id,result.projects);
      return json(result,result.error==="retry"?409:result.error?400:200);
    }
    if(action==="premium-welcome" && request.method==="POST"){
      if(!(await services.plans.status(user.id)).active)return json({error:"plan"},403);
      await store.setJSON("premium-welcome/"+user.id,{seen:true},{onlyIfNew:true});
      return json({ok:true});
    }
    if(action==="manage-plan"){
      const result=await services.plans.manage(user,data);
      return json(result,result.error?409:200);
    }
    if(action==="grant-plan" || action==="redeem-coupon"){
      const result=await services.plans.grant(user,data,action==="redeem-coupon");
      return json(result,result.error?400:200);
    }
    if(action==="saved-rules"){
      const rules={};
      for(const k of ["batch_key","exclusion_key","batch_separator","exclusion_separator"]){
        const v=data?.[k];
        if(typeof v!=="string" || !v.trim() || v.length>256 || (k.endsWith("separator") && ![",",";"].includes(v)))return json({error:"invalid"},400);
        rules[k]=v;
      }
      await store.setJSON("plan-rules/"+user.id,rules);return json({ok:true});
    }
    if(action==="configure-pix"){
      if(typeof data?.enabled!=="boolean")return json({error:"invalid"},400);
      if(data.enabled){
        try{monthlyPix(data.name,data.city);}catch{return json({error:"merchant"},400);}
      }
      await store.setJSON("billing/monthly-pix",data.enabled?{enabled:true,name:data.name.trim(),city:data.city.trim()}:{enabled:false});
      return json({enabled:data.enabled});
    }
    if(action==="pilot"){
      await store.setJSON("pilot/"+user.id,{email:user.email,at:Date.now()},{onlyIfNew:true});
      return json({ok:true});
    }
    if(action==="change-password"){
      if(typeof data?.newPassword!=="string" || data.newPassword.length<8 || data.newPassword.length>256)return json({error:"length"},400);
      if(!await services.checkPassword(user,data.password))return json({error:"password"},403);
      return await services.changePassword(user,data.newPassword)?json({ok:true}):json({error:"change"},400);
    }
    if(!data || !sections.has(data.section)) return json({error:"section"},400);
    if(action==="presence"){
      await record(store,user,data.section,data.visit===true);
      return json({owner});
    }
    if(action==="share" && shareable.has(data.section)){
      if(typeof data.name!=="string" || !/\.(csv|json|jsonl|ndjson|txt)$/i.test(data.name) || data.name.length>180 ||
        typeof data.content!=="string" || !data.content.trim() || Buffer.byteLength(data.content)>65536) return json({error:"file"},400);
      const id=user.id+"/"+data.section;
      const info={id,email:user.email,section:data.section,name:data.name,at:Date.now()};
      await store.setJSON("files/"+id,{...info,content:data.content},{metadata:info});
      return json({ok:true});
    }
    return json({error:"unknown"},404);
  }catch{return json({error:"unavailable"},503);}
}
