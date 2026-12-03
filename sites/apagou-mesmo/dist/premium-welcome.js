const t=(pt,en)=>document.documentElement.lang==="en"?en:pt;
const endpoint="/api/workspace?action=premium-welcome";
let current=null,checking=null,shown=false,poll;

function present(until){
  const dialog=document.createElement("dialog");
  dialog.className="premium-tour";dialog.setAttribute("aria-labelledby","premium-heading");
  const slides=[
    {title:t("Salve sua configuração","Save your settings"),copy:t("No Conferir CSV, escolha a coluna de ID e o separador de cada arquivo. Use Salvar configuração para guardá-los na sua conta.","In Check CSV, choose the ID column and delimiter for each file. Select Save settings to keep them in your account."),top:t("Lote de entrada","Incoming batch"),bottom:t("Lista de exclusão","Exclusion list"),a:"codigo  ·  ;",b:"id  ·  ,"},
    {title:t("Reutilize no próximo lote","Reuse it on the next batch"),copy:t("Abra os novos CSVs e escolha Aplicar configuração salva. Confira as colunas e os separadores antes de rodar a comparação.","Open your next CSV files and select Apply saved settings. Review the columns and delimiters before running the comparison."),top:"lote_02.csv",bottom:"exclusoes.csv",a:"codigo  ·  ;",b:"id  ·  ,"},
    {title:t("Organize por cliente","Organize by client"),copy:t("Na Carteira de clientes, dê um nome ao projeto e guarde as regras de importação dele.","Name a project in the client portfolio and save its import settings."),top:"Cliente A",bottom:"Cliente B",a:"codigo · ;",b:"id · ,"},
    {title:t("Compare conferências","Compare batch checks"),copy:t("Registre os totais de um lote para comparar com o anterior. Cada projeto conserva as 12 últimas conferências.","Save batch totals to compare with the previous run. Each project keeps the last 12 checks."),top:t("Anterior","Previous"),bottom:t("Atual","Current"),a:"3 → 1",b:"−2"}
  ];
  dialog.innerHTML=`<div class="premium-top"><strong>Apagou Mesmo? · Premium</strong><button type="button" class="premium-close">×</button></div>
    <h2 id="premium-heading"></h2><p class="premium-until"></p>
    <div class="premium-stage" aria-live="polite"><div class="premium-visual" aria-hidden="true"><div><span></span><code></code></div><div><span></span><code></code></div></div><h3></h3><p></p></div>
    <div class="premium-nav"><span class="premium-page"></span><button type="button" class="premium-prev"></button><button type="button" class="premium-next"></button></div>`;
  const find=selector=>dialog.querySelector(selector);
  find("h2").textContent=t("Seu Premium está ativo","Your Premium plan is active");
  find(".premium-until").textContent=t("Acesso até ","Access through ")+new Date(until).toLocaleDateString(document.documentElement.lang);
  find(".premium-close").setAttribute("aria-label",t("Fechar apresentação","Close tour"));
  find(".premium-close").onclick=()=>dialog.close();
  const prev=find(".premium-prev"),next=find(".premium-next");
  prev.textContent=t("Voltar","Back");
  let index=0,startX,startY;
  function draw(i){
    index=Math.max(0,Math.min(i,slides.length-1));
    const s=slides[index],cards=dialog.querySelectorAll(".premium-visual>div");
    for(const [card,label,value] of [[cards[0],s.top,s.a],[cards[1],s.bottom,s.b]]){
      card.querySelector("span").textContent=label;card.querySelector("code").textContent=value;
    }
    find(".premium-stage h3").textContent=s.title;find(".premium-stage p").textContent=s.copy;
    find(".premium-page").textContent=(index+1)+" / "+slides.length;
    prev.disabled=index===0;
    next.textContent=index===slides.length-1?t("Abrir Conferir CSV","Open Check CSV"):t("Próximo","Next");
    if(!matchMedia("(prefers-reduced-motion: reduce)").matches)find(".premium-stage").animate([{opacity:.4,transform:"translateX(10px)"},{opacity:1,transform:"none"}],{duration:240});
  }
  prev.onclick=()=>draw(index-1);
  next.onclick=()=>{if(index<slides.length-1)draw(index+1);else{dialog.close();location.assign("/conferir/#plan-rules");}};
  dialog.addEventListener("keydown",e=>{if(["ArrowLeft","ArrowRight"].includes(e.key)){e.preventDefault();draw(index+(e.key==="ArrowLeft"?-1:1));}});
  const stage=find(".premium-stage");
  stage.ontouchstart=e=>{startX=e.touches[0].clientX;startY=e.touches[0].clientY;};
  stage.ontouchend=e=>{const dx=e.changedTouches[0].clientX-startX,dy=e.changedTouches[0].clientY-startY;if(Math.abs(dx)>50&&Math.abs(dx)>Math.abs(dy))draw(index+(dx<0?1:-1));};
  dialog.onclose=()=>{current=null;dialog.remove();};
  document.body.append(dialog);draw(0);dialog.showModal();current=dialog;shown=true;
}

export async function checkWelcome(replay=false){
  if(document.hidden||current||(!replay&&shown))return;
  try{
    checking??=fetch(endpoint,{cache:"no-store"}).then(r=>r.ok?r.json():null).finally(()=>{checking=null;});
    const plan=await checking;
    if(!plan?.active||document.hidden||current)return;
    clearInterval(poll);
    if(plan.seen&&!replay){shown=true;return;}
    if(!document.querySelector("link[data-premium-style]")){
      const link=document.createElement("link");link.rel="stylesheet";link.href="/premium-welcome.css";link.dataset.premiumStyle="";document.head.append(link);
      await new Promise(resolve=>{link.onload=link.onerror=resolve;});
    }
    if(current||document.hidden)return;
    present(plan.until);
    if(!plan.seen)await fetch(endpoint,{method:"POST",headers:{"Content-Type":"application/json"},body:"{}",keepalive:true});
  }catch{/* A later page visit retries the welcome check. */}
}
poll=setInterval(()=>checkWelcome(),60000);
document.addEventListener("visibilitychange",()=>checkWelcome());
document.addEventListener("premium-activated",async()=>{if(checking)await checking.catch(()=>{});await checkWelcome();});
checkWelcome();
