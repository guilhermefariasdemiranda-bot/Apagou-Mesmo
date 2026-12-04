import {workspaceShell} from "../workspace-shell.mjs";
import {billing} from "./billing.mjs";
import {changeProject} from "./project-settings.mjs";
import {metering} from "./metering.mjs";
import {chat} from "./belle.mjs";
import {auth,member,changePassword,verifyPassword} from "./auth.mjs";
import {dataStore} from "./store.mjs";
import {plans} from "./plans.mjs";
import {refreshNews,newsEdition} from "./news.mjs";
import {move} from "./move.mjs";
import {workspace} from "../workspace.mjs";
import session from "../netlify/edge-functions/session.js";

const accountsOrigin = "https://apagoumesmo.netlify.app";
const publicOrigin="https://apagoumesmo.pages.dev";
const formerHost="apagoumesmo.guilherme-miranda.workers.dev";
const page = /^\/(precos|painel|conta|conhecer|assinar|noticias|oficina|investigar|conferir|evidencias|guia|administrador)$/;
const privateHeaders = {"Cache-Control":"private, no-store",Vary:"Cookie"};

async function forwardAccountRequest(request, url) {
  const method = request.method;
  if (!["GET", "HEAD", "POST", "PUT", "DELETE"].includes(method)) {
    return new Response(null, {status:405, headers:privateHeaders});
  }
  const upstream = new URL(accountsOrigin);
  upstream.pathname = url.pathname;
  upstream.search = url.search;
  const headers = new Headers();
  for (const name of ["accept", "authorization", "content-type", "cookie"]) {
    const value = request.headers.get(name);
    if (value) headers.set(name, value);
  }
  if (method !== "GET" && method !== "HEAD") {
    if (request.headers.get("origin") !== url.origin) return new Response(null, {status:403,headers:privateHeaders});
    headers.set("origin", accountsOrigin);
  }
  const response=await fetch(upstream, {method,headers,body:request.body,redirect:"manual",cache:"no-store"});
  const location=response.headers.get("Location");
  if(location && response.status>=300 && response.status<400){
    const destination=new URL(location,upstream);
    if(destination.hostname===formerHost){
      destination.host=new URL(publicOrigin).host;destination.protocol="https:";
      const redirected=new Response(response.body,response);
      redirected.headers.set("Location",destination.href);
      redirected.headers.set("Cache-Control","no-store");
      return redirected;
    }
  }
  return response;
}

export default {
  async scheduled(event,env){
    const cutoff=Math.floor(event.scheduledTime/1000);
    await env.ACCOUNTS.batch([
      env.ACCOUNTS.prepare("DELETE FROM login_events WHERE occurred_at<=?").bind(cutoff-90*86400),
      env.ACCOUNTS.prepare("DELETE FROM sessions WHERE expires<=?").bind(cutoff),
      env.ACCOUNTS.prepare("DELETE FROM account_links WHERE expires<=?").bind(cutoff),
      env.ACCOUNTS.prepare("DELETE FROM account_limits WHERE until_at<=?").bind(cutoff),
      env.ACCOUNTS.prepare("DELETE FROM oauth_requests WHERE expires<=?").bind(cutoff)
    ]);
    await refreshNews(dataStore(env.ACCOUNTS));
  },
  async fetch(request, env) {
    const url = new URL(request.url);
    if(url.hostname===formerHost){
      if(!["GET","HEAD"].includes(request.method) && !(url.pathname==="/api/account/move" && request.method==="POST" && request.headers.get("Origin")===accountsOrigin))return new Response(null,{status:403,headers:privateHeaders});
      url.protocol="https:";url.host=new URL(publicOrigin).host;
      return new Response(null,{status:307,headers:{Location:url.href,"Cache-Control":"no-store"}});
    }
    if(url.pathname==="/" && url.searchParams.has("belle"))return Response.redirect(new URL("/painel/"+url.search,url),302);
    if(url.pathname==="/api/free-limits"&&request.method==="GET")return Response.json(await env.ACCOUNTS.prepare("SELECT monthly,records,bytes,history FROM plan_limits WHERE id=1").first());
    if(url.pathname.startsWith("/api/billing/"))return billing(request,env);
    if(url.pathname.startsWith("/api/analysis/"))return metering(request,env);
    if(url.pathname==="/api/belle")return chat(request,env);
    if(url.pathname.startsWith("/api/account/")){
      if(["/api/account/move","/api/account/finish-move"].includes(url.pathname))return move(request,env,auth,member);
      try{return await auth(request,env);}catch{return Response.json({error:"unavailable"},{status:503,headers:privateHeaders});}
    }
    if(request.method==="GET" && url.pathname==="/conferir/" && url.searchParams.get("plano")==="1")return Response.redirect(new URL("/assinar/",url),302);
    const db=env.ACCOUNTS, store=dataStore(db);
    const services={
      changeProject:(id,data)=>changeProject(db,id,data),
      recentProjects:async(id,projects)=>{
        if(!projects.length)return projects;
        const plan=await plans(db,env.MP_MODE).status(id),cfg=await db.prepare("SELECT history FROM plan_limits WHERE id=1").first();
        const rows=(await db.prepare("SELECT * FROM (SELECT p.project,r.request AS run,r.at,r.records AS total,r.conflicts AS bloqueados,p.review AS revisar,p.cleared AS sem_conflito,receipt.version AS referenceVersion,row_number() OVER(PARTITION BY p.project ORDER BY r.seq DESC) AS n FROM project_checks p JOIN analysis_runs r ON r.member=p.member AND r.request=p.run LEFT JOIN project_receipts receipt ON receipt.member=p.member AND receipt.run=p.run WHERE p.member=? AND (? OR r.seq IN (SELECT seq FROM analysis_runs WHERE member=? ORDER BY seq DESC LIMIT ?))) WHERE n<=12 ORDER BY at DESC").bind(id,plan.active?1:0,id,cfg.history).all()).results;
        return projects.map(project=>({...project,history:[...rows.filter(r=>r.project.toLowerCase()===project.name.toLowerCase()),...(project.history||[])].filter((r,i,all)=>i===all.findIndex(x=>x.run===r.run)).slice(0,plan.active?12:Math.min(12,cfg.history))}));
      },
      projectHistory:async(id,name,before)=>{
        const plan=await plans(db,env.MP_MODE).status(id);
        const result=await db.prepare("SELECT r.seq,r.request AS run,receipt.version AS referenceVersion,r.at,r.records AS total,r.conflicts AS bloqueados,p.review AS revisar,p.cleared AS sem_conflito FROM project_checks p JOIN analysis_runs r ON r.member=p.member AND r.request=p.run LEFT JOIN project_receipts receipt ON receipt.member=p.member AND receipt.run=p.run WHERE p.member=? AND p.project=? AND r.seq<? AND (? OR r.seq IN (SELECT seq FROM analysis_runs WHERE member=? ORDER BY seq DESC LIMIT (SELECT history FROM plan_limits WHERE id=1))) ORDER BY seq DESC LIMIT 50").bind(id,name,before,plan.active?1:0,id).all();
        return result.results;
      },
      tagCheck:async(id,data)=>{
        const s=data?.summary;
        if(typeof data?.name!=="string"||!data.name.trim()||data.name.trim().length>80||typeof data.run!=="string"||!s||![s.total,s.bloqueados,s.revisar,s.sem_conflito].every(x=>Number.isSafeInteger(x)&&x>=0)||s.revisar+s.sem_conflito+s.bloqueados!==s.total)return false;
        const row=await db.prepare("SELECT p.review,p.cleared FROM analysis_runs r JOIN project_receipts p ON p.member=r.member AND p.run=r.request WHERE r.member=? AND r.request=? AND r.kind='csv' AND records=? AND conflicts=?").bind(id,data.run,s.total,s.bloqueados).first();
        if(!row || row.review!==s.revisar || row.cleared!==s.sem_conflito)return false;
        await db.prepare("INSERT OR IGNORE INTO project_checks VALUES(?,?,?,?,?)").bind(id,data.name.trim(),data.run,s.revisar,s.sem_conflito).run();
        return true;
      },
      limits:async req=>{
        if(req.method==="POST"){
          if(req.headers.get("origin")!==url.origin)return Response.json({}, {status:403});
          const v=await req.json(),keys=["monthly","records","bytes","history"],caps=[100000,100000,8388608,10000];
          if(keys.some((k,i)=>!Number.isSafeInteger(v[k])||v[k]<1||v[k]>caps[i]))return Response.json({}, {status:400});
          await db.prepare("UPDATE plan_limits SET monthly=?,records=?,bytes=?,history=? WHERE id=1").bind(...keys.map(k=>v[k])).run();
        }
        return Response.json(await db.prepare("SELECT monthly,records,bytes,history FROM plan_limits WHERE id=1").first(),{headers:privateHeaders});
      },
      news:()=>newsEdition(store),
      plans:plans(db,env.MP_MODE),
      recentLogins:async()=> {
        const query="SELECT m.email, l.occurred_at*1000 AS at, l.method FROM login_events l JOIN members m ON m.id=l.member_id WHERE l.occurred_at>? ORDER BY l.occurred_at DESC,l.id DESC LIMIT 100";
        return (await db.prepare(query).bind(Math.floor(Date.now()/1000)-90*86400).all()).results;
      },
      accountCounts:()=>db.prepare("SELECT COUNT(*) AS total, COUNT(confirmed_at) AS confirmed FROM members").first(),
      checkPassword:verifyPassword,
      changePassword:(user,password)=>changePassword(db,user,password),
    };
    const runWorkspace=async req=>workspace(req,await member(request,db),store,services);
    if(url.pathname==="/api/workspace")return runWorkspace(request);
    if (url.pathname.startsWith("/.netlify/identity/")) {
      return forwardAccountRequest(request,url);
    }
    // Choose the account layout before streaming HTML so the sign-in hero cannot paint first.
    if(request.method==="GET" && ["/conta/","/conta/index.html"].includes(url.pathname)){
      const tpl=new URL("/conta/index.html",url);
      const [asset,user]=await Promise.all([env.ASSETS.fetch(new Request(tpl)),member(request,db)]);
      const response=new Response(asset.body,{status:asset.status,headers:asset.headers});
      for(const [key,value] of Object.entries(privateHeaders))response.headers.set(key,value);
      response.headers.delete("etag");
      if(!response.ok)return response;
      if(!user){
        const guest=new HTMLRewriter()
        .on("#form-title",{element(el){el.setInnerContent("Entrar na plataforma");}})
        .on("#account-status",{element(el){el.setInnerContent("");}});
        for(const selector of ["#credentials","#modes","#google-signin","#recover"])guest.on(selector,{element(el){el.removeAttribute("hidden");}});
        return guest.transform(response);
      }
      const accessResponse=await workspace(new Request(new URL("/api/workspace?action=access",url),{headers:request.headers}),user,store,services);
      const access=accessResponse.ok ? await accessResponse.json() : null;
      const snapshot={user:{email:user.email,id:user.id},access};
      return new HTMLRewriter()
        .on("body",{element(el){el.setAttribute("class","access member-account app-view workspace-shell");el.setAttribute("data-account-session",JSON.stringify(snapshot));}})
        .on("body > header",{element(el){el.replace(workspaceShell("conta"),{html:true});}})
        .on("head",{element(el){el.append('<script defer src="/belle.js"></script>',{html:true});}})
        .on("#form-title",{element(el){el.setInnerContent("Sua conta");}})
        .on("#account-status",{element(el){el.setInnerContent(user.email);}})
        .transform(response);
    }
    const serve = async () => {
      if(page.test(url.pathname)) {
        url.pathname += "/";
        return Response.redirect(url.href, 302);
      }
      if(url.pathname.endsWith("/"))url.pathname+="index.html";
      const response=await env.ASSETS.fetch(new Request(url,request));
      if(response.status!==404||request.method!=="GET"||!request.headers.get("accept")?.includes("text/html"))return response;
      const missingPage=await env.ASSETS.fetch(new Request(new URL("/404.html",url)));
      return new Response(missingPage.body,{status:404,headers:{"Content-Type":"text/html;charset=utf-8","Cache-Control":"no-store"}});

    };
    const cookies = new Map((request.headers.get("cookie") || "").split(/;\s*/).map(part=>{
      const split=part.indexOf("=");
      return [part.slice(0,split),part.slice(split+1)];
    }));
    if(request.method==="GET" && /^\/[a-z0-9-]+\/?$/i.test(url.pathname) && !page.test(url.pathname.replace(/\/$/,"")) && request.headers.get("accept")?.includes("text/html")){
      const missingPage=await env.ASSETS.fetch(new Request(new URL("/404.html",url)));
      return new Response(missingPage.body,{status:404,headers:{"Content-Type":"text/html;charset=utf-8","Cache-Control":"no-store"}});
    }
    const gated=await session(request,{cookies,next:serve,cookieName:"__Host-am-session",access:()=>runWorkspace(new Request(new URL("/api/workspace?action=access",url),{headers:request.headers}))});
    return gated || serve();
  }
};
