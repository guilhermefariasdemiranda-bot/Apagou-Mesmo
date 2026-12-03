import {createHash,randomBytes,randomInt} from "node:crypto";
import {Secret,TOTP} from "otpauth";

const digest=value=>createHash("sha256").update(value).digest("hex");
const cookieName="__Host-apagou-factor";
const lifetime=8*60*60;
const cookie=(value,age)=>cookieName+"="+value+"; Path=/; Secure; HttpOnly; SameSite=Strict; Max-Age="+age;
const cookieValue=(req,name)=>(req.headers.get("cookie") || "").split(/;\s*/).find(x=>x.startsWith(name+"="))?.slice(name.length+1) || "";
const proof=(req,token)=>digest((cookieValue(req,"__Host-am-session") || cookieValue(req,"nf_jwt"))+"|"+token);
export function admitted(req,row){
  if(!row?.enabled)return true;
  const key=proof(req,cookieValue(req,cookieName));
  return row.sessions?.some(s=>s.key===key && s.until>Date.now()) || false;
}
function grant(req,row,now){
  const token=randomBytes(32).toString("hex");
  row.sessions=[...(row.sessions || []).filter(s=>s.until>now).slice(-7),{key:proof(req,token),until:now+lifetime*1000}];
  return cookie(token,lifetime);
}
export async function checkPassword(user,password){
  if(typeof password!=="string" || !password || password.length>2048)return false;
  const response=await fetch("https://apagoumesmo.netlify.app/.netlify/identity/token",{method:"POST",redirect:"error",
    headers:{"Content-Type":"application/x-www-form-urlencoded"},body:new URLSearchParams({grant_type:"password",username:user.email,password})});
  return response.ok;
}
export const emailAvailable=()=>Boolean(process.env.SENDGRID_API_KEY && process.env.FACTOR_EMAIL_FROM);

async function sendCode(req,user,store,key,prior,row,purpose,data,json,services){
  if(!services.emailAvailable())return json({error:"mail-unavailable"},503);
  if(purpose==="setup"){
    if(row.enabled || !await services.checkPassword(user,data.password))return json({error:"password"},403);
  }else if(!row.enabled || row.method!=="email" || (purpose==="disable" && !admitted(req,row)))return json({error:"challenge"},403);
  const now=Date.now();
  const binding=proof(req,user.email);
  if(row.retryAt>now && row.failures>=5)return json({error:"rate"},429);
  const recent=row.mail?.purpose===purpose && row.mail.binding===binding && row.mail.expires>now;
  if(recent && row.mail.state==="sent" && (data.automatic===true || row.sentAt>now-60000))return json({sent:true});
  if(row.mail?.state==="pending" && row.sentAt>now-30000)return json({error:"retry"},409);
  row.sends=(row.sends || []).filter(at=>at>now-900000);
  if(row.sends.length>=5)return json({error:"wait"},429);
  row.sends.push(now);
  const code=String(randomInt(1000000)).padStart(6,"0");
  const salt=randomBytes(16).toString("hex");
  row.mail={salt,hash:digest(salt+code),purpose,expires:now+600000,binding,state:"pending"};
  row.sentAt=now;
  const saved=await store.setJSON(key,row,prior?{onlyIfMatch:prior.etag}:{onlyIfNew:true});
  if(!saved.modified)return json({error:"retry"},409);
  const en=data.lang==="en";
  const result=services.sendCode ? await services.sendCode(user.email,code,en).then(()=>({ok:true})).catch(()=>null) : await fetch("https://api.sendgrid.com/v3/mail/send",{method:"POST",redirect:"error",headers:{Authorization:"Bearer "+process.env.SENDGRID_API_KEY,"Content-Type":"application/json"},body:JSON.stringify({
    personalizations:[{to:[{email:user.email}]}],from:{email:process.env.FACTOR_EMAIL_FROM,name:"Apagou Mesmo?"},
    subject:en?"Your Apagou Mesmo? verification code":"Seu código de verificação do Apagou Mesmo?",
    content:[{type:"text/plain",value:(en?"Your verification code is ":"Seu código de verificação é ")+code+(en?". It expires in 10 minutes.":". Ele expira em 10 minutos.")}]
  })}).catch(()=>null);
  const latest=await store.getWithMetadata(key,{type:"json"});
  if(!latest || latest.data.mail?.salt!==salt)return json({error:"retry"},409);
  if(result?.ok)latest.data.mail.state="sent";else delete latest.data.mail;
  const finalized=await store.setJSON(key,latest.data,{onlyIfMatch:latest.etag});
  if(!finalized.modified)return json({error:"retry"},409);
  return result?.ok?json({sent:true}):json({error:"mail-delivery"},503);
}
export async function factorAction(req,user,store,action,data,json,services={emailAvailable,checkPassword}){
  const key="factor/"+user.id, now=Date.now();
  const prior=await store.getWithMetadata(key,{type:"json"});
  const row=prior?.data || {};
  if(action==="end-session"){
    if(row.enabled){const k=proof(req,cookieValue(req,cookieName));row.sessions=(row.sessions || []).filter(s=>s.key!==k);}
    if(row.enabled && !(await store.setJSON(key,row,{onlyIfMatch:prior.etag})).modified)return json({error:"retry"},409);
    const res=json({ok:true});res.headers.set("Set-Cookie",cookie("",0));return res;
  }
  if(action==="begin-factor" || action==="send-factor"){
    const purpose=action==="begin-factor"?"setup":data.purpose;
    if(!["setup","login","disable"].includes(purpose) || (action==="send-factor" && purpose==="setup"))return json({error:"request"},400);
    return sendCode(req,user,store,key,prior,row,purpose,data,json,services);
  }
  if(!["begin-factor","confirm-factor","verify-factor","disable-factor"].includes(action))return json({error:"unknown"},404);
  let body={ok:true}, status=200, header;
  {
    const setup=action==="confirm-factor", email=setup || row.method==="email";
    if(setup?row.enabled || !row.mail:!row.enabled)return json({error:"expired"},409);
    if(action==="disable-factor" && !admitted(req,row))return json({error:"challenge"},403);
    if(row.retryAt>now && row.failures>=5)return json({error:"rate"},429);
    const code=String(data.code || "").trim();
    const index=row.enabled && /^[a-f0-9]{16}$/i.test(code)?row.recovery.indexOf(digest(code.toLowerCase())):-1;
    let tick=0, valid=false;
    if(email){
      const mail=row.mail, purpose=setup?"setup":action==="disable-factor"?"disable":"login";
      valid=mail?.purpose===purpose && mail.state==="sent" && mail.expires>now && mail.binding===proof(req,user.email) && /^\d{6}$/.test(code) && digest(mail.salt+code)===mail.hash;
    }else if(row.seed){
      const otp=new TOTP({secret:Secret.fromBase32(row.seed),period:30,digits:6,algorithm:"SHA1"});
      const delta=/^\d{6}$/.test(code)?otp.validate({token:code,window:1,timestamp:now}):null;
      tick=delta===null?0:Math.floor(now/30000)+delta;
      valid=tick>(row.lastTick || 0);
    }
    if(index<0 && !valid){
      if(!(row.retryAt>now)){row.failures=0;row.retryAt=now+300000;}
      row.failures=(row.failures || 0)+1;body={error:"code"};status=403;
    }else{
      if(index>=0)row.recovery.splice(index,1);else if(tick)row.lastTick=tick;
      delete row.mail;
      row.failures=0;row.retryAt=0;
      if(action==="disable-factor"){
        for(const k of Object.keys(row))delete row[k];
        header=cookie("",0);
      }else{
        if(action==="confirm-factor"){
          const codes=Array.from({length:8},()=>randomBytes(8).toString("hex"));
          row.enabled=true;row.method="email";delete row.seed;row.recovery=codes.map(digest);delete row.expires;body={codes};
        }
        header=grant(req,row,now);
      }
    }
  }
  const saved=await store.setJSON(key,row,prior?{onlyIfMatch:prior.etag}:{onlyIfNew:true});
  if(!saved.modified)return json({error:"retry"},409);
  const response=json(body,status);if(header)response.headers.set("Set-Cookie",header);return response;
}
