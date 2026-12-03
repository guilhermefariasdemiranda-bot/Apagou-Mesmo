const en=document.documentElement.lang==="en";
const t=(pt,eng)=>en?eng:pt;
const $=id=>document.getElementById(id);
const names={inicio:t("Início","Home"),oficina:t("Perfil de dados","Data profile"),conferir:"CSV",investigar:t("Investigar","Investigate"),evidencias:t("Evidências","Evidence"),guia:t("Guia","Guide"),administrador:t("Administrador","Admin")};
const date=n=>new Date(n).toLocaleString(en?"en-US":"pt-BR");
const cell=(row,value)=>{row.insertCell().textContent=value;};
let loading=false;
const grantForm=$("grant-plan");
if(grantForm){
  const fields=grantForm.elements, status=grantForm.querySelector("[role=status]");
  let giftRef=crypto.randomUUID();
  const kinds={gift:t("Cortesia","Gift"),pix:"Pix",coupon:"BELLE0K"};
  async function history(){
    const r=await fetch("/api/workspace?action=grant-history",{cache:"no-store"});
    if(!r.ok)throw Error();
    const {grants,active}=await r.json();
    const body=$("active-plans");
    body.replaceChildren();$("no-active-plans").hidden=active.length>0;
    for(const plan of active){
      const row=body.insertRow();
      cell(row,plan.email);cell(row,kinds[plan.origin]);cell(row,kinds[plan.kind]);cell(row,date(plan.until));
      const actions=row.insertCell();
      for(const operation of ["renew","revoke"]){
        const renew=operation==="renew",button=document.createElement("button");button.type="button";
        button.textContent=renew?t("Renovar +30 dias","Renew +30 days"):t("Tirar acesso","Revoke access");actions.append(button);
        button.onclick=async()=>{
          const prompt=renew?t("Adicionar 30 dias de cortesia ao vencimento de ","Add 30 complimentary days to "):t("Encerrar agora o plano de ","End plan access now for ");
          if(!confirm(prompt+plan.email+"?"))return;
          for(const b of actions.children)b.disabled=true;
          const notice=$("active-plan-status");
          try{
            const response=await fetch("/api/workspace?action=manage-plan",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({operation,member:plan.id,version:plan.version})});
            notice.textContent=response.ok?(renew?t("Renovação registrada.","Renewal recorded."):t("Acesso ao plano encerrado.","Plan access ended.")):t("Não foi possível aplicar a alteração. Confira a lista atualizada.","Change could not be applied. Check the updated list.");
            await history();
          }catch{notice.textContent=t("Falha ao atualizar. Recarregue a lista.","Update failed. Reload the list.");}
          finally{for(const b of actions.children)b.disabled=false;}
        };
      }
    }
    $("grants").replaceChildren(...grants.map(grant=>{
      const li=document.createElement("li");
      li.textContent=grant.email+" · "+kinds[grant.kind]+" · "+date(grant.at)+" → "+date(grant.until);
      return li;
    }));
  }
  fields.kind.onchange=()=>{
    fields.receipt.required=fields.kind.value==="pix";$("receipt-field").hidden=!fields.receipt.required;
  };
  grantForm.oninput=()=>{giftRef=crypto.randomUUID();};
  grantForm.onsubmit=async event=>{
    event.preventDefault();
    const email=fields.email.value.trim(),kind=fields.kind.value,reference=kind==="pix"?fields.receipt.value.trim():giftRef;
    const question=kind==="pix"?t("Você conferiu o recebimento no banco? Confirmar 30 dias para ","Have you verified the payment at your bank? Confirm 30 days for "):t("Conceder 30 dias de cortesia para ","Grant 30 complimentary days to ");
    if(!confirm(question+email+"?"))return;
    const submit=grantForm.querySelector("button");submit.disabled=true;
    try{
      const r=await fetch("/api/workspace?action=grant-plan",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({email,kind,reference})});
      const result=await r.json();
      if(!r.ok){const reasons={member:t("Conta confirmada não encontrada.","Confirmed account not found."),duplicate:t("Liberação já registrada. Nenhum dia adicional foi concedido.","Grant already recorded. No extra days added."),reference:t("Confira o identificador de 32 caracteres no comprovante.","Check the 32-character transaction ID on the receipt.")};throw Error(reasons[result.error]||t("Falha ao liberar.","Could not grant access."));}
      status.textContent=email+" · "+t("Plano válido até ","Plan valid until ")+date(result.until);
      grantForm.reset();fields.kind.onchange();giftRef=crypto.randomUUID();
      await history();
    }catch(e){status.textContent=e.message;}finally{submit.disabled=false;}
  };
  document.addEventListener("admin-open",()=>history().catch(()=>{status.textContent=t("Histórico indisponível.","History unavailable.");}));
  $("active-plan-refresh").onclick=()=>history().catch(()=>{$("active-plan-status").textContent=t("Lista indisponível.","List unavailable.");});
}
const pixAdmin=$("pix-admin");
if(pixAdmin){
  const endpoint="/api/workspace?action=configure-pix";
  const form=$("pix-enable"),stop=$("pix-disable"),status=$("pix-state");
  async function configure(settings){
    form.hidden=true;stop.hidden=true;
    try{
      const response=await fetch(endpoint,settings?{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(settings)}:{cache:"no-store"});
      if(!response.ok)throw Error();
      const {enabled}=await response.json();
      form.hidden=enabled;stop.hidden=!enabled;
      status.textContent=enabled?t("Pix liberado para contas autenticadas.","Pix is available to signed-in users."):t("Recebimento por Pix desativado.","Pix payments are disabled.");
    }catch{
      status.textContent=t("Falha ao consultar ou alterar o Pix. Feche e reabra esta seção para tentar novamente.","Could not read or update Pix settings. Close and reopen this section to retry.");
    }
  }
  pixAdmin.ontoggle=()=>{if(pixAdmin.open)configure();};
  form.onsubmit=event=>{
    event.preventDefault();
    if(confirm(t("Liberar agora o Pix de R$ 19,90 para os usuários?","Enable BRL 19.90 Pix payments for users now?")))configure({enabled:true,name:form.elements.merchant.value,city:form.elements.city.value});
  };
  stop.onclick=()=>configure({enabled:false});
}
async function refresh(){
  if(loading || document.hidden || document.getElementById("panel-administrador")?.hidden)return;
  loading=true;
  try {
    const response=await fetch("/api/workspace?action=dashboard",{cache:"no-store"});
    if(!response.ok)throw Error(response.status===403?t("Acesso exclusivo do proprietário.","Owner access only."):t("Painel indisponível.","Dashboard unavailable."));
    const {now,accounts,people,reports,logins=[],pilots=[],interests=[]}=await response.json();
    const list=$("plan-interest-list");
    if(list){
      list.replaceChildren();
      for(const entry of interests){
        const item=document.createElement("li");
        item.textContent=entry.email+" · "+date(entry.at);
        list.append(item);
      }
      $("plan-interest-count").textContent=String(interests.length);
    }
    if($("pilot-list")){
      $("pilot-list").replaceChildren();
      for(const pilot of pilots){
        const item=document.createElement("li");
        item.textContent=pilot.email+" · "+date(pilot.at);
        $("pilot-list").append(item);
      }
      $("pilot-empty").hidden=pilots.length>0;
    }
    $("registered").textContent=accounts?.total ?? "—";
    $("confirmed").textContent=accounts?.confirmed ?? "—";
    $("online").textContent=people.filter(p=>now-p.last<120000).length;
    $("active").textContent=people.filter(p=>now-p.last<86400000).length;
    $("people").replaceChildren();$("files").replaceChildren();
    const history=$("login-history");
    if(history){
      history.replaceChildren();
      const methods={password:t("Senha","Password"),google:"Google",email_link:t("Link por e-mail","Email link"),migration:t("Sessão migrada","Migrated session")};
      for(const login of logins){
        const row=history.insertRow();
        cell(row,login.email);cell(row,date(login.at));cell(row,methods[login.method] || "—");
      }
      $("login-empty").hidden=logins.length>0;
    }
    for(const p of people){
      const row=$("people").insertRow();cell(row,p.email);cell(row,date(p.last));cell(row,names[p.section]);
      cell(row,Object.entries(p.visits).map(([key,count])=>(names[key] || key)+" × "+count).join(" · "));
    }
    for(const f of reports){
      const row=$("files").insertRow();cell(row,f.email);cell(row,names[f.section]);cell(row,date(f.at));
      const button=document.createElement("button");button.textContent=f.name;row.insertCell().append(button);
      button.onclick=async()=>{
        try{
          const result=await fetch("/api/workspace?action=report&id="+encodeURIComponent(f.id),{cache:"no-store"});
          if(!result.ok)throw Error();
          const file=await result.json();$("file-title").textContent=file.name;$("file-preview").textContent=file.content;$("file-dialog").showModal();
        }catch{$("dash-status").textContent=t("Falha ao abrir arquivo.","Could not open file.");}
      };
    }
    $("file-empty").hidden=reports.length>0;$("people-empty").hidden=people.length>0;
    $("dash-status").textContent=t("Atualizado em ","Updated ")+date(now);
  }catch(e){$("dash-status").textContent=e.message;}finally{loading=false;}
}
$("refresh").onclick=refresh;
document.addEventListener("admin-open",refresh);refresh();setInterval(refresh,60000);
async function mountLimits(){
 const form=document.getElementById("limit-settings");if(!form)return;
 const url="/api/workspace?action=plan-limits",status=form.querySelector("[role=status]");
 try{const r=await fetch(url);if(!r.ok)throw Error();const v=await r.json();for(const key of Object.keys(v))if(form.elements[key])form.elements[key].value=v[key];}
 catch{status.textContent="Não foi possível carregar os limites.";}
 form.onsubmit=async e=>{
  e.preventDefault();const values=Object.fromEntries([...new FormData(form)].map(([k,v])=>[k,Number(v)]));
  try{const r=await fetch(url,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(values)});if(!r.ok)throw Error();status.textContent="Limites salvos.";}
  catch{status.textContent="Falha ao salvar os limites.";}
 };
}
mountLimits();
