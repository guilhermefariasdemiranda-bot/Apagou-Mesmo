import {randomBytes,createHash} from "node:crypto";

const app="https://apagoumesmo.pages.dev";
const callback=app+"/api/account/google/callback";
const stateCookie="__Host-am-google";
const cookie=(value,age)=>stateCookie+"="+value+"; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age="+age;
export const hasGoogle=env=>Boolean(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET);
export async function google(request,env,issue){
  const db=env.ACCOUNTS,url=new URL(request.url),time=Math.floor(Date.now()/1000);
  const fail=()=>Response.redirect(app+"/conta/?google=retry",303);
  if(!hasGoogle(env))return fail();
  if(url.pathname==="/api/account/google"){
    const state=randomBytes(32).toString("base64url"),verifier=randomBytes(48).toString("base64url");
    const dest=url.searchParams.get("next")||"/";
    const destination=/^\/(?:[a-z]+\/)?(?:\?[^#]{0,300})?$/.test(dest)?dest:"/";
    await db.prepare("INSERT INTO oauth_requests VALUES(?,?,?,?)").bind(state,verifier,destination,time+600).run();
    const target=new URL("https://accounts.google.com/o/oauth2/v2/auth");
    target.search=new URLSearchParams({client_id:env.GOOGLE_CLIENT_ID,redirect_uri:callback,response_type:"code",scope:"openid email",state,code_challenge_method:"S256",code_challenge:createHash("sha256").update(verifier).digest("base64url")});
    return new Response(null,{status:302,headers:{Location:target.href,"Set-Cookie":cookie(state,600),"Cache-Control":"no-store"}});
  }
  const state=url.searchParams.get("state"),code=url.searchParams.get("code");
  const saved=(request.headers.get("Cookie")||"").split(/;\s*/).find(c=>c.startsWith(stateCookie+"="))?.slice(stateCookie.length+1);
  if(!state||state!==saved||!code)return fail();
  const flow=await db.prepare("DELETE FROM oauth_requests WHERE state=? AND expires>? RETURNING *").bind(state,time).first();
  if(!flow)return fail();
  const exchange=await fetch("https://oauth2.googleapis.com/token",{method:"POST",body:new URLSearchParams({grant_type:"authorization_code",client_id:env.GOOGLE_CLIENT_ID,client_secret:env.GOOGLE_CLIENT_SECRET,code,redirect_uri:callback,code_verifier:flow.verifier}),redirect:"manual"});
  if(!exchange.ok)return fail();
  const {access_token}=await exchange.json();
  const info=await fetch("https://openidconnect.googleapis.com/v1/userinfo",{headers:{Authorization:"Bearer "+access_token},redirect:"manual"});
  if(!info.ok)return fail();
  const identity=await info.json();
  if(!identity.sub||identity.email_verified!==true||!identity.email)return fail();
  let row=await db.prepare("SELECT m.* FROM members m JOIN google_accounts g ON g.user_id=m.id WHERE g.subject=?").bind(identity.sub).first();
  if(!row){
    const email=identity.email.trim().toLowerCase();
    if(!email.endsWith("@gmail.com")&&!identity.hd)return fail();
    await db.prepare("INSERT INTO members(id,email,confirmed_at) VALUES(?,?,?) ON CONFLICT(email) DO NOTHING").bind(crypto.randomUUID(),email,new Date().toISOString()).run();
    row=await db.prepare("SELECT * FROM members WHERE email=? AND confirmed_at IS NOT NULL").bind(email).first();
    if(!row)return fail();
    await db.prepare("INSERT INTO google_accounts(subject,user_id) VALUES(?,?) ON CONFLICT DO NOTHING").bind(identity.sub,row.id).run();
    const linked=await db.prepare("SELECT user_id FROM google_accounts WHERE subject=?").bind(identity.sub).first();
    if(linked?.user_id!==row.id)return fail();
  }
  const session=await issue(db,row,"google");
  const headers=new Headers({Location:app+"/conta/"+(flow.destination==="/conta/"?"":"?next="+encodeURIComponent(flow.destination)),"Cache-Control":"no-store"});
  headers.append("Set-Cookie",session.headers.get("Set-Cookie"));headers.append("Set-Cookie",cookie("",0));
  return new Response(null,{status:303,headers});
}
