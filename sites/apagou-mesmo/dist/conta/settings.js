const $=id=>document.getElementById(id);
const t=(pt,en)=>document.documentElement.lang==="en"?en:pt;
const labels=()=>({perfil:t("Perfil","Profile"),arquivos:t("Meus arquivos","My files"),cupons:t("Plano e cupons","Plan and coupons"),seguranca:t("Segurança","Security"),administrador:t("Administrador","Administrator")});
async function api(action,data){
  const options=data===undefined?{cache:"no-store"}:{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(data)};
  const r=await fetch("/api/workspace?action="+action,options);
  const body=await r.json();
  if(!r.ok){
    const messages={"coupon-expired":t("Este cupom encerrou em 31/12/2026 (horário de Brasília).","This coupon expired on December 31, 2026 (Brasília time)."),password:t("Confira a senha atual.","Check your current password."),used:t("Esta conta já usou o cupom.","This account already used the coupon."),coupon:t("Cupom inválido.","Invalid coupon.")};
    const error=Error(messages[body.error] || t("Não foi possível concluir. Tente novamente.","Could not complete the request. Try again."));
    error.status=r.status;throw error;
  }
  return body;
}
const field=(name,label,type,attrs="")=>`<label>${label}<input required name="${name}" type="${type}" ${attrs}></label>`;
const passwordField=()=>field("password",t("Senha atual","Current password"),"password",'autocomplete="current-password" maxlength="2048"');
function actionForm(id,fields,button){return `<form id="${id}">${fields}<button type="submit">${button}</button><p role="status"></p></form>`;}
function handle(id,callback){
 const form=$(id);
 form.onsubmit=async event=>{
   event.preventDefault();const button=form.querySelector("button"),msg=form.querySelector("[role=status]");
   button.disabled=true;msg.textContent="";
   try{await callback(Object.fromEntries(new FormData(form)),msg,form);}
   catch(e){msg.textContent=e.message;}
   finally{button.disabled=false;}
 };
}
export function closeSettings(){
 document.body.classList.remove("member-account");
 $("account-center").hidden=true;
 $("footer-admin")?.remove();
}
export async function openSettings(user,next,forward,initialAccess){
 const center=$("account-center");
 center.hidden=false;document.body.classList.add("member-account");
 $("continue").hidden=true;
 $("footer-admin")?.remove();
 const access=initialAccess ?? await api("access");
 if(forward){location.replace(next);return;}
 import("/premium-welcome.js").catch(()=>{});
 $("continue").hidden=false;
 const names=labels(), keys=Object.keys(names).filter(k=>k!=="administrador" || access.owner);
 let adminLink;
 if(access.owner===true){
   adminLink=document.createElement("a");adminLink.href="#administrador";adminLink.id="footer-admin";
   adminLink.className="admin-entry";adminLink.textContent=names.administrador;
   document.querySelector("footer").append(adminLink);
 }
 center.innerHTML='<nav class="settings-nav" aria-label="'+t("Seções da conta","Account sections")+'">'+keys.filter(k=>k!=="administrador").map(k=>'<a href="#'+k+'">'+names[k]+'</a>').join("")+'</nav>'+
   keys.map(k=>'<section class="settings-panel" id="panel-'+k+'" hidden></section>').join("");
 const profile=$("panel-perfil");
 profile.innerHTML='<h3>'+names.perfil+'</h3><dl><dt>'+t("E-mail da conta","Account email")+'</dt><dd></dd></dl><a href="#seguranca">'+t("Gerenciar segurança →","Manage security →")+'</a>';
 profile.querySelector("dd").textContent=user.email;
 let adminLoaded=false;
 async function activate(){
   if(location.hash==="#administrador" && !adminLink){
     history.replaceState(null,"",location.pathname+location.search+"#perfil");
     $("account-status").textContent=t("Esta conta não tem acesso ao painel administrativo.","This account does not have administrator access.");
   }
   const key=keys.includes(location.hash.slice(1))?location.hash.slice(1):"perfil";
   for(const a of [...center.querySelectorAll("nav a"),...(adminLink?[adminLink]:[])]){if(a.hash==="#"+key)a.setAttribute("aria-current","page");else a.removeAttribute("aria-current");}
   for(const k of keys)$("panel-"+k).hidden=k!==key;
   const panel=$("panel-"+key);
   try{
     if(key==="arquivos")await files(panel);
     if(key==="cupons")await coupons(panel);
     if(key==="seguranca" && !panel.childElementCount)security(panel);
     if(key==="administrador"){
       if(!adminLoaded){
         const result=await fetch("/administrador/panel.html",{cache:"no-store"});
         if(!result.ok)throw Error(t("Painel indisponível.","Dashboard unavailable."));
         panel.innerHTML=await result.text();
         await import("/administrador/dashboard.js");adminLoaded=true;
       }
       document.dispatchEvent(new Event("admin-open"));
       if(location.hash==="#administrador"){panel.tabIndex=-1;panel.focus();panel.scrollIntoView({block:"start"});}
     }
   }catch(e){panel.textContent=e.message;}
 }
 if(adminLink)adminLink.onclick=()=>{if(access.owner && location.hash==="#administrador")activate();};
 window.onhashchange=activate;await activate();
}
async function coupons(panel){
 const state=await api("my-plan");
 panel.innerHTML="<h3>"+t("Plano e cupons","Plan and coupons")+"</h3><p class='plan-state'></p>"+actionForm("coupon-form",field("code",t("Código do cupom","Coupon code"),"text",'maxlength="40" autocomplete="off"'),t("Resgatar cupom","Redeem coupon"));
 const link=document.createElement("a");link.href="/assinar/";link.textContent=t("Minha assinatura →","My subscription →");panel.prepend(link);
 const display=result=>{
   panel.querySelector(".plan-state").textContent=result.active?t("Plano ativo até ","Plan active until ")+new Date(result.until).toLocaleString(document.documentElement.lang):t("Você está no plano gratuito.","You are on the free plan.");
 };
 const replay=document.createElement("button");replay.type="button";
 replay.textContent=t("Conhecer meu Premium","Explore my Premium plan");
 replay.hidden=!state.active;panel.append(replay);
 replay.onclick=async()=>{const tour=await import("/premium-welcome.js");await tour.checkWelcome(true);};
 display(state);
 handle("coupon-form",async(data,msg,form)=>{
   display(await api("redeem-coupon",{code:data.code}));form.reset();
     replay.hidden=false;document.dispatchEvent(new Event("premium-activated"));
   msg.textContent=t("Cupom aplicado. Você ganhou 30 dias.","Coupon applied. You received 30 days.");
 });
}
async function files(panel){
 panel.innerHTML='<h3>'+t("Meus arquivos","My files")+'</h3><p>'+t("Último arquivo que você enviou em cada ferramenta.","Your latest submission from each tool.")+'</p><ul></ul><pre hidden></pre>';
 const list=panel.querySelector("ul"),preview=panel.querySelector("pre");
 const data=await api("my-files");
 if(!data.files.length){list.replaceWith(document.createTextNode(t("Você ainda não enviou arquivos.","You haven’t sent any files yet.")));return;}
 for(const file of data.files){
   const item=document.createElement("li"),b=document.createElement("button"),meta=document.createElement("small");
   b.textContent=file.name;meta.textContent=" · "+new Date(file.at).toLocaleString(document.documentElement.lang);
   b.onclick=async()=>{preview.hidden=false;try{preview.textContent=(await api("my-file&section="+encodeURIComponent(file.section))).content;}catch(e){preview.textContent=e.message;}};
   item.append(b,meta);list.append(item);
 }
}
function security(panel){
 panel.innerHTML='<h3>'+t("Segurança","Security")+'</h3><div class="security-grid"><section><h4>'+t("Alterar senha","Change password")+'</h4>'+
 actionForm("change-pass",passwordField()+field("newPassword",t("Nova senha","New password"),"password",'minlength="8" maxlength="256" autocomplete="new-password"')+field("repeat",t("Repita a nova senha","Repeat new password"),"password",'autocomplete="new-password"'),t("Salvar senha","Save password"))+
 '</section></div>';
 handle("change-pass",async(d,msg,f)=>{if(d.newPassword!==d.repeat)throw Error(t("As senhas precisam coincidir.","Passwords must match."));await api("change-password",{password:d.password,newPassword:d.newPassword});f.reset();msg.textContent=t("Senha alterada.","Password changed.");});
}
