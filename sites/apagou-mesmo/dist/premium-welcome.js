const t=(pt,en)=>document.documentElement.lang==="en"?en:pt;
const endpoint="/api/workspace?action=premium-welcome";
let current=null,checking=null,shown=false,poll;

function present(until){
  const dialog=document.createElement("dialog");
  dialog.className="premium-tour";dialog.setAttribute("aria-labelledby","premium-heading");
  const slides=[
    {title:t("Análises sem cota mensal","No monthly analysis quota"),copy:t("Use as mesmas ferramentas quantas vezes precisar durante o período pago.","Use the same tools as often as you need during your paid period."),top:"CSV",bottom:"JSON",a:"∞",b:"∞"},
    {title:t("Histórico da assinatura","Subscription history"),copy:t("Consulte as análises anteriores no painel e navegue pelas páginas do histórico.","Browse your previous checks in the dashboard history."),top:t("Painel","Workspace"),bottom:t("Histórico","History"),a:"CSV",b:"JSON"},
    {title:t("Relatórios e downloads","Reports and downloads"),copy:t("Exporte os resultados de suas análises. Os limites técnicos de segurança continuam disponíveis na página de preços.","Export analysis results. See pricing for the technical safety limits."),top:"CSV",bottom:"HTML",a:"↓",b:"↓"}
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
