import * as auth from "./client.js";
const button=document.querySelector("#logout");
if(button){
 button.onclick=async()=>{
   button.disabled=true;
   try{
     if(await auth.getUser())await auth.logout();
     try{localStorage.setItem("apagou.logout",String(Date.now()));sessionStorage.removeItem("belle.conversa.v1");sessionStorage.removeItem("belle.conversa.v2");}catch{}
     location.replace("/conta/");
   }catch{
     const en=document.documentElement.lang==="en";
     button.textContent=en?"Retry sign out":"Tentar sair novamente";button.disabled=false;
   }
 };
}
