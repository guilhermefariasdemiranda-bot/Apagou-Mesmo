(()=>{
 const path=location.pathname.split("/")[1],en=document.documentElement.lang==="en",t=(a,b)=>en?b:a;
 document.body.classList.add("app-view");
 const bar=document.querySelector("body>header .bar"),publicView=["conhecer","precos"].includes(path)||(path==="conta"&&!document.body.classList.contains("member-account"));
 if(bar&&!publicView){
  document.body.classList.add("workspace-shell");
  const rail=document.createElement("nav");rail.id="workspace-navigation";rail.className="sidenav";rail.setAttribute("aria-label",t("Navegação da plataforma","Workspace navigation"));
  const items=[
   [t("Área de trabalho","Workspace"),[["painel",t("Visão geral","Overview"),"M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z"]]],
   [t("Ferramentas","Tools"),[["conferir",t("Conferir CSV","Check CSV"),"M3 4h18v16H3z M3 9h18 M8 13l3 3 5-5"],["oficina",t("Perfil de dados","Data profile"),"M4 20V9 M11 20V3 M18 20v-8"],["investigar",t("Investigar","Investigate"),"M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0z M15 15l6 6"],["evidencias",t("Evidências","Evidence"),"M5 3h10l4 4v14H5z M8 11h8 M8 15h8"]]],
   [t("Biblioteca","Library"),[["guia",t("Guia","Guide"),"M3 5q5-3 9 1 5-4 9-1v14q-4-2-9 1-5-3-9-1z M12 6v14"],["noticias",t("Notícias","News"),"M3 5h18v14H3z M6 9h5v5H6z M14 9h4 M14 13h4"]]],
   [t("Conta","Account"),[["conta",t("Meu perfil","My profile"),"M15 8a3 3 0 1 1-6 0 3 3 0 1 1 6 0z M4 20q1-9 8-9t8 9"],["assinar",t("Minha assinatura","Subscription"),"M3 5h18v14H3z M3 10h18 M6 15h4"]]]
  ];
  for(const [group,links] of items){const small=document.createElement("small");small.textContent=group;rail.append(small);
   for(const [slug,label,d] of links){const a=document.createElement("a");a.href="/"+slug+"/";a.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+d+'"/></svg>';a.append(label);if(path===slug)a.setAttribute("aria-current","page");rail.append(a);}
  }
  for(const el of bar.querySelectorAll("nav,.nav-toggle,.tour-entry,a:not(.brand)"))el.remove();
  const menu=document.createElement("button");menu.id="shell-menu";menu.type="button";menu.textContent="Menu";menu.setAttribute("aria-controls",rail.id);menu.setAttribute("aria-expanded","false");bar.append(menu);
  menu.onclick=()=>menu.setAttribute("aria-expanded",String(rail.classList.toggle("open")));
  document.addEventListener("keydown",e=>{if(e.key==="Escape"&&rail.classList.contains("open")){menu.click();menu.focus();}});
  const home=document.createElement("a");home.href="/";home.className="shell-link";home.textContent=t("Ver site ↗","Visit site ↗");bar.append(home);document.querySelector("header").after(rail);
 }
 if(path==="precos")fetch("/api/free-limits").then(r=>r.json()).then(limits=>document.querySelectorAll("[data-limit]").forEach(el=>{
  const key=el.dataset.limit;el.textContent=(key==="bytes"?limits[key]/1048576:limits[key]).toLocaleString(en?"en":"pt-BR");
 })).catch(()=>{});
 if(path==="guia"){
  const input=document.querySelector("#find-topic");
  input.oninput=()=>{
   const clean=s=>s.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase();let matches=0;
   for(const topic of document.querySelectorAll("article.guide>.guide-topic")){topic.hidden=!clean(topic.textContent).includes(clean(input.value.trim()));if(!topic.hidden)matches++;}
   document.querySelector("#topic-match").textContent=input.value?(matches+t(" assuntos"," topics")):"";
  };
 }
 if(!["conferir","oficina"].includes(path))return;
 for(const input of document.querySelectorAll("input[type=file]")){
  if(!["file","batch","exclusions"].includes(input.id))continue;
  const zone=document.createElement("div");zone.className="drop-zone";input.before(zone);zone.append(document.createTextNode(t("Arraste um arquivo ou selecione abaixo","Drop a file or browse below")),input);
  zone.ondragover=e=>{e.preventDefault();zone.classList.add("drag");};zone.ondragleave=()=>zone.classList.remove("drag");
  zone.ondrop=e=>{e.preventDefault();zone.classList.remove("drag");if(e.dataTransfer.files.length!==1||input.hidden)return;input.files=e.dataTransfer.files;input.dispatchEvent(new Event("change",{bubbles:true}));input.dispatchEvent(new Event("input",{bubbles:true}));};
 }
})();
