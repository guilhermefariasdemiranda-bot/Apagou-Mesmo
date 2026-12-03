import {workspace} from "../../workspace.mjs";
import {getStore} from "@netlify/blobs";
import {emailAvailable,checkPassword} from "../../factor.mjs";
async function currentUser(request) {
  const token = /(?:^|;\s*)nf_jwt=([^;]+)/.exec(request.headers.get("cookie") || "")?.[1];
  if (!token) return null;
  const res = await fetch("https://apagoumesmo.netlify.app/.netlify/identity/user",{
    headers:{Authorization:"Bearer "+token},redirect:"error",cache:"no-store"
  });
  if (!res.ok) return null;
  const user=await res.json();
  return user.id && user.email ? user : null;
}
export default async function handler(request){
 const user=await currentUser(request);
 const services={emailAvailable,checkPassword,async changePassword(user,newPassword){
      const token=/(?:^|;\s*)nf_jwt=([^;]+)/.exec(request.headers.get("cookie"))[1];
      const result=await fetch("https://apagoumesmo.netlify.app/.netlify/identity/user",{method:"PUT",redirect:"error",headers:{Authorization:"Bearer "+token,"Content-Type":"application/json"},body:JSON.stringify({password:newPassword})});
      return result.ok;
 }};
 return workspace(request,user,getStore({name:"workspace-activity-v1",consistency:"strong"}),services);
}
export const config={path:"/api/workspace"};
