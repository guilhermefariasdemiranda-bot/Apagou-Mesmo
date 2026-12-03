(()=>{
 const en=document.documentElement.lang==="en",t=(a,b)=>en?b:a,$=s=>document.querySelector(s);
 const box=$("#usage-box"),state=$("#bill-state");
 const names={authorized:t("Renovação autorizada","Renewal authorized"),pending:t("Pendente","Pending"),cancelled:t("Cancelada","Cancelled"),paused:t("Pausada","Paused"),creating:t("Em processamento","Processing"),none:t("Sem assinatura recorrente","No recurring subscription"),approved:t("Aprovado","Approved"),rejected:t("Recusado","Rejected"),refunded:t("Reembolsado","Refunded"),charged_back:t("Estornado","Charged back")};
 const date=v=>new Date(v).toLocaleDateString(en?"en":"pt-BR");
 async function api(url,method="GET"){
  const r=await fetch(url,{method,cache:"no-store"});const data=await r.json();
  if(!r.ok)throw Error(data.error==="setup"?t("Assinaturas ainda não habilitadas.","Subscriptions are not enabled yet."):t("Não foi possível concluir. Consulte o status antes de tentar novamente.","Unable to finish. Check the status before retrying."));
  return data;
 }
 function row(parent,values){
  const tr=document.createElement("tr");for(const value of values){const td=document.createElement("td");td.textContent=value;tr.append(td);}parent.append(tr);
 }
 let before,loading=false;
 async function load(more=false){
  if(loading)return;loading=true;
  try{
   if(box){
    const u=await api("/api/analysis/usage"+(more?"?before="+before:""));$("#usage-count").textContent=u.used+" / "+(u.plan.active?"∞":u.limits.monthly);
    $("#cycle").textContent=u.cycle+" UTC";const meter=$("#meter");meter.hidden=u.plan.active;meter.max=u.limits.monthly;meter.value=u.used;
    const body=$("#analysis-rows");if(!more)body.replaceChildren();
    for(const r of u.history)row(body,[date(r.at),r.kind==="csv"?"CSV":"JSON",r.records,r.conflicts]);
    if(!body.children.length)row(body,["—",t("Nenhuma análise registrada","No analyses recorded"),"—","—"]);
    before=u.history.at(-1)?.seq;$("#history-more").hidden=u.history.length<50;
   }
   if(state&&!more){
    const b=await api("/api/billing/status");$("#current-plan").textContent=b.plan.active?"Premium":t("Gratuito","Free");state.textContent=names[b.state]||b.state;
    $("#next-due").textContent=b.next&&b.state==="authorized"?date(b.next):"—";
    $("#paid-until").textContent=b.plan.active?date(b.plan.until):"—";
    const start=$("#subscribe");start.hidden=["authorized","paused"].includes(b.state)||(b.state==="cancelled"&&b.plan.active);start.disabled=!b.ready;$("#cancel").hidden=!b.ready||!["pending","authorized","paused"].includes(b.state);
    $("#billing-note").textContent=b.ready?"":t("O checkout recorrente aguarda a validação do Mercado Pago. Nenhuma cobrança será iniciada aqui por enquanto.","Recurring checkout is awaiting Mercado Pago validation.");
    const body=$("#payment-rows");body.replaceChildren();for(const p of b.payments)row(body,[date(p.starts),"R$ 19,90",names[p.state]||p.state]);if(!b.payments.length)row(body,["—","—",t("Nenhum pagamento recorrente","No recurring payments")]);
   }
  }catch(e){(state||$("#usage-count")).textContent=e.message;}finally{loading=false;}
 }
 if(box||state){load();$("#history-more")?.addEventListener("click",()=>load(true));window.addEventListener("pageshow",e=>{if(e.persisted)load();});document.addEventListener("visibilitychange",()=>{if(!document.hidden)load();});setInterval(()=>{if(!document.hidden)load();},30000);}
 $("#subscribe")?.addEventListener("click",async e=>{e.target.disabled=true;try{const r=await api("/api/billing/checkout","POST");location.assign(r.url);}catch(err){$("#billing-note").textContent=err.message;e.target.disabled=false;}});
 $("#cancel")?.addEventListener("click",async e=>{if(!confirm(t("Cancelar a renovação? O período já pago continua disponível.","Cancel renewals? Your paid period remains available.")))return;e.target.disabled=true;try{await api("/api/billing/cancel","POST");await load();}catch(err){$("#billing-note").textContent=err.message;}finally{e.target.disabled=false;}});
})();
