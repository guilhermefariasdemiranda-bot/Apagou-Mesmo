import * as auth from "./identity-sdk.js";
const button=document.querySelector("#logout");
if(button){
 button.onclick=async()=>{
   button.disabled=true;
   try{
     await fetch("/api/workspace?action=end-session",{method:"POST",headers:{"Content-Type":"application/json"},body:"{}"}).catch(()=>{});
     if(await auth.getUser())await auth.logout();
     try{localStorage.setItem("apagou.logout",String(Date.now()));sessionStorage.removeItem("belle.conversa.v1");}catch{}
     location.replace("/conta/");
   }catch{
     const en=document.documentElement.lang==="en";
     button.textContent=en?"Retry sign out":"Tentar sair novamente";button.disabled=false;
   }
 };
}
