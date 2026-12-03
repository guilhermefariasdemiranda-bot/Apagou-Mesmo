(()=>{
 const path=location.pathname.split("/")[1],en=document.documentElement.lang==="en",t=(a,b)=>en?b:a;
 const rail=document.getElementById("workspace-navigation"),menu=document.getElementById("shell-menu");
 if(rail && menu){
  const setOpen=open=>{rail.classList.toggle("open",open);menu.setAttribute("aria-expanded",String(open));};
  menu.onclick=()=>setOpen(!rail.classList.contains("open"));
  document.addEventListener("keydown",event=>{if(event.key==="Escape"&&rail.classList.contains("open")){setOpen(false);menu.focus();}});
  window.addEventListener("pageshow",()=>setOpen(false));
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
  const zone=input.closest(".drop-zone");if(!zone)continue;
  zone.ondragover=e=>{e.preventDefault();zone.classList.add("drag");};zone.ondragleave=()=>zone.classList.remove("drag");
  zone.ondrop=e=>{e.preventDefault();zone.classList.remove("drag");if(e.dataTransfer.files.length!==1||input.hidden)return;input.files=e.dataTransfer.files;input.dispatchEvent(new Event("change",{bubbles:true}));input.dispatchEvent(new Event("input",{bubbles:true}));};
 }
})();
