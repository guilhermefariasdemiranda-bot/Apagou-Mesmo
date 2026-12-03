let link=null;
async function api(path,data){
  const r=await fetch("/api/account/"+path,data===undefined?{cache:"no-store"}:{method:"POST",cache:"no-store",headers:{"Content-Type":"application/json"},body:JSON.stringify(data)});
  if(!r.ok)throw Object.assign(Error("Account request failed ("+r.status+")"),{status:r.status});
  return r.json();
}
export const getSettings=()=>api("settings");
export const getUser=async()=>(await api("me")).user;
export const login=(email,password)=>api("login",{email,password});
export const signup=email=>api("signup",{email});
export const requestPasswordRecovery=email=>api("recover",{email});
export const logout=()=>api("logout",{});
export async function updateUser({password}){
  await api("redeem",{token:link,password});link=null;
}
export async function handleAuthCallback(){
  const params=new URLSearchParams(location.hash.slice(1));
  if(params.has("am_reset")){
    link=params.get("am_reset");history.replaceState(null,"",location.pathname+location.search);
    return {type:"recovery"};
  }
  if(params.has("access_token")){
    const token=params.get("access_token");history.replaceState(null,"",location.pathname+location.search);
    await api("exchange",{token});return {type:"oauth"};
  }
  // Existing confirmation/invite links can finish with their original issuer.
  if(["confirmation_token","invite_token","recovery_token","email_change_token"].some(key=>params.has(key))){
    const legacy=await import("./identity-sdk.js");
    const result=await legacy.handleAuthCallback();
    if(result?.type==="invite"||result?.type==="recovery")throw Error("Request a new recovery link");
    await refreshSession();return result;
  }
  return null;
}
export async function refreshSession(){
  const token=/(?:^|;\s*)nf_jwt=([^;]+)/.exec(document.cookie)?.[1];
  if(!token)return;
  try{await api("exchange",{token:decodeURIComponent(token)});}
  catch(error){if(error.status!==401)throw error;}
  for(const key of ["nf_jwt","nf_refresh"])document.cookie=key+"=; Path=/; Secure; SameSite=Lax; Max-Age=0";
  return true;
}
