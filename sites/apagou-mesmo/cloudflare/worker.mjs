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
const page = /^\/(painel|conta|conhecer|assinar|noticias|oficina|investigar|conferir|evidencias|guia|administrador)$/;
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
    if(url.pathname==="/api/belle")return chat(request,env);
    if(url.pathname.startsWith("/api/account/")){
      if(["/api/account/move","/api/account/finish-move"].includes(url.pathname))return move(request,env,auth,member);
      try{return await auth(request,env);}catch{return Response.json({error:"unavailable"},{status:503,headers:privateHeaders});}
    }
    if(request.method==="GET" && url.pathname==="/conferir/" && url.searchParams.get("plano")==="1")return Response.redirect(new URL("/assinar/",url),302);
    const db=env.ACCOUNTS, store=dataStore(db);
    const services={
      news:()=>newsEdition(store),
      plans:plans(db),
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
      if(!user || !response.ok)return response;
      const accessResponse=await workspace(new Request(new URL("/api/workspace?action=access",url),{headers:request.headers}),user,store,services);
      const access=accessResponse.ok ? await accessResponse.json() : null;
      const snapshot={user:{email:user.email,id:user.id},access};
      return new HTMLRewriter()
        .on("body",{element(el){el.setAttribute("class","access member-account");el.setAttribute("data-account-session",JSON.stringify(snapshot));}})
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
      return env.ASSETS.fetch(new Request(url,request));
    };
    const cookies = new Map((request.headers.get("cookie") || "").split(/;\s*/).map(part=>{
      const split=part.indexOf("=");
      return [part.slice(0,split),part.slice(split+1)];
    }));
    const gated=await session(request,{cookies,next:serve,cookieName:"__Host-am-session",access:()=>runWorkspace(new Request(new URL("/api/workspace?action=access",url),{headers:request.headers}))});
    return gated || serve();
  }
};
