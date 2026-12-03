const $=id=>document.getElementById(id);
const t=(pt,en)=>document.documentElement.lang==="en"?en:pt;
const labels=()=>({perfil:t("Perfil","Profile"),arquivos:t("Meus arquivos","My files"),seguranca:t("Segurança","Security"),administrador:t("Administrador","Administrator")});
async function api(action,data){
  const options=data===undefined?{cache:"no-store"}:{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(data)};
  const r=await fetch("/api/workspace?action="+action,options);
  const body=await r.json();
  if(!r.ok){
    const messages={wait:t("Aguarde antes de solicitar outro código.","Wait before requesting another code."),"mail-delivery":t("Falha no envio do e-mail. Tente novamente em um minuto.","Email delivery failed. Try again in one minute."),"mail-unavailable":t("Envio de códigos indisponível.","Email verification is unavailable."),password:t("Confira a senha atual.","Check your current password."),code:t("Código inválido ou já utilizado. Use o próximo código.","Invalid or already used code. Try the next code."),rate:t("Muitas tentativas. Aguarde cinco minutos.","Too many attempts. Wait five minutes."),retry:t("Tente novamente.","Please try again."),expired:t("A configuração expirou. Comece novamente.","Setup expired. Start again.")};
    throw Error(messages[body.error] || t("Não foi possível concluir. Tente novamente.","Could not complete the request. Try again."));
  }
  return body;
}
const field=(name,label,type,attrs="")=>`<label>${label}<input required name="${name}" type="${type}" ${attrs}></label>`;
const passwordField=()=>field("password",t("Senha atual","Current password"),"password",'autocomplete="current-password" maxlength="2048"');
const codeField=()=>field("code",t("Código de verificação ou de recuperação","Verification or recovery code"),"text",'autocomplete="one-time-code" maxlength="16" autocapitalize="none" spellcheck="false"');
function emailButton(container,purpose){
 const button=document.createElement("button"),status=document.createElement("p");
 button.type="button";button.textContent=t("Enviar código por e-mail","Email me a code");status.setAttribute("role","status");
 container.prepend(button,status);
 async function send(automatic){
   button.disabled=true;
   status.textContent=t("Solicitando código…","Requesting code…");
   try{
     await api("send-factor",{purpose,automatic,lang:document.documentElement.lang});
     status.textContent=t("Confira o e-mail da sua conta. O código vale por 10 minutos.","Check your account email. The code expires in 10 minutes.");
     button.textContent=t("Reenviar código","Resend code");
   }catch(e){status.textContent=e.message;}finally{button.disabled=false;}
 }
 button.onclick=()=>send(false);
 if(purpose==="login")send(true);
}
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
export async function openSettings(user,next,forward){
 const center=$("account-center");
 center.hidden=false;document.body.classList.add("member-account");
 $("continue").hidden=true;
 $("footer-admin")?.remove();
 const access=await api("access");
 if(access.locked){
   center.innerHTML='<h3>'+t("Confirme sua identidade","Verify your identity")+'</h3>'+actionForm("challenge",codeField(),t("Confirmar e continuar","Verify and continue"));
   if(access.method==="email")emailButton(center,"login");
   handle("challenge",async data=>{await api("verify-factor",data);await openSettings(user,next,forward);});
   return;
 }
 if(forward){location.replace(next);return;}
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
 profile.innerHTML='<h3>'+names.perfil+'</h3><dl><dt>'+t("E-mail da conta","Account email")+'</dt><dd></dd><dt>'+t("Confirmação em duas etapas","Two-step verification")+'</dt><dd></dd></dl><a href="#seguranca">'+t("Gerenciar segurança →","Manage security →")+'</a>';
 const defs=profile.querySelectorAll("dd");defs[0].textContent=user.email;defs[1].textContent=access.enabled?t("Ativada","Enabled"):t("Desativada","Off");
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
     if(key==="seguranca" && !panel.childElementCount)security(panel,access);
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
function security(panel,access){
 const title=t("Confirmação em duas etapas","Two-step verification");
 panel.innerHTML='<h3>'+t("Segurança","Security")+'</h3><div class="security-grid"><section><h4>'+t("Alterar senha","Change password")+'</h4>'+
 actionForm("change-pass",passwordField()+field("newPassword",t("Nova senha","New password"),"password",'minlength="8" maxlength="256" autocomplete="new-password"')+field("repeat",t("Repita a nova senha","Repeat new password"),"password",'autocomplete="new-password"'),t("Salvar senha","Save password"))+
 '</section><section><h4>'+title+'</h4><div id="factor-controls"></div></section></div>';
 handle("change-pass",async(d,msg,f)=>{if(d.newPassword!==d.repeat)throw Error(t("As senhas precisam coincidir.","Passwords must match."));await api("change-password",{password:d.password,newPassword:d.newPassword});f.reset();msg.textContent=t("Senha alterada.","Password changed.");});
 const controls=$("factor-controls");
 function draw(){
   controls.innerHTML='<p>'+ (access.enabled?t("Ativada. Use um código novo para desativar.","Enabled. Use a fresh code to turn it off."):t("Receba um código no e-mail da sua conta após informar a senha.","Receive a code at your account email after entering your password."))+'</p>'+
     (access.enabled?actionForm("disable",codeField(),t("Desativar duas etapas","Turn off two-step verification")):actionForm("begin",passwordField(),t("Enviar código de ativação","Email activation code")));
   if(access.enabled && access.method==="email")emailButton(controls,"disable");
   if(!access.enabled && !access.emailAvailable){
     controls.querySelector("form").remove();
     const note=document.createElement("p");note.textContent=t("O envio de códigos por e-mail ainda não está disponível.","Email code delivery is not available yet.");controls.append(note);return;
   }
   if(access.enabled)handle("disable",async d=>{await api("disable-factor",d);access.enabled=false;$("panel-perfil").querySelectorAll("dd")[1].textContent=t("Desativada","Off");draw();});
   else handle("begin",async d=>{
     await api("begin-factor",{...d,lang:document.documentElement.lang});
     controls.innerHTML='<p>'+t("Confira o e-mail da sua conta e digite o código em até 10 minutos.","Check your account email and enter the code within 10 minutes.")+'</p>'+
       actionForm("confirm",field("code",t("Código de 6 dígitos","6-digit code"),"text",'inputmode="numeric" pattern="[0-9]{6}" autocomplete="one-time-code"'),t("Ativar","Enable"));
     const resend=document.createElement("button");resend.type="button";resend.textContent=t("Solicitar outro código","Request another code");resend.onclick=draw;controls.append(resend);
     handle("confirm",async d=>{
       const {codes}=await api("confirm-factor",d);access.enabled=true;access.method="email";$("panel-perfil").querySelectorAll("dd")[1].textContent=t("Ativada","Enabled");
       controls.innerHTML='<p>'+t("Ativada. Guarde estes códigos em um lugar seguro. Cada um permite um acesso se perder acesso ao e-mail.","Enabled. Save these codes somewhere safe. Each grants access once if you lose access to your email.")+'</p><pre></pre><button>'+t("Já guardei os códigos","I saved my codes")+'</button>';
       controls.querySelector("pre").textContent=codes.join("\n");controls.querySelector("button").onclick=draw;
     });
   });
 }
 draw();
}
