const en=localStorage.getItem("lab.locale")==="en";
const t=(pt,english)=>en?english:pt;
const $=s=>document.querySelector(s);
const menu=$("#menu");
menu.onclick=()=>{const open=$("#navlinks").classList.toggle("open");menu.setAttribute("aria-expanded",String(open));};
$("#navlinks").addEventListener("click",()=>{if($("#navlinks").classList.contains("open"))menu.click();});
const steps=[...document.querySelectorAll(".steps button")];
const explanations=[
  t("Ana recebe o identificador P-001 no cadastro de origem.","Ana is assigned P-001 in the source system."),
  t("O pedido de Ana entra na lista de exclusões com o ID P-001.","Ana’s deletion request is recorded against P-001."),
  t("O sistema atual remove Ana. Uma cópia anterior ainda pode conter o registro.","The current system removes Ana. An older copy may still contain her record."),
  t("Um operador prepara uma importação a partir da cópia antiga.","An operator prepares to import the older copy."),
  t("Se o lote entrar sem conferência, P-001 poderá ser cadastrado novamente.","If the batch is imported unchecked, P-001 could return.")
];
steps.forEach((button,index)=>button.onclick=()=>{steps.forEach(b=>b.setAttribute("aria-pressed",String(b===button)));$("#step-detail").textContent=explanations[index];});
let worker,download,runs=0;
const check=$("#check"),ref=$("#excluded"),link=$("#download"),statusNode=$("#status");
function clearReport(){
  if(download)URL.revokeObjectURL(download);
  download=null;link.hidden=true;link.removeAttribute("href");statusNode.textContent="";
  document.querySelectorAll(".verdict").forEach(cell=>cell.textContent="—");
}
ref.onchange=clearReport;
check.onclick=()=>{
  clearReport();check.disabled=ref.disabled=true;
  statusNode.textContent=t("Conferindo no navegador… Na primeira vez, o laboratório pode levar alguns segundos para carregar.","Checking in your browser… The lab may take a few seconds to load on first use.");
  function finish(){check.disabled=ref.disabled=false;}
  function fail(){finish();worker?.terminate();worker=null;statusNode.textContent=t("Falha ao carregar o comparador. Tente novamente.","Could not load the checker. Please try again.");}
  try{
    worker ||= new Worker("/public-check.js");
    worker.onerror=fail;
    worker.onmessage=({data})=>{
      if(data.error)return fail();
      finish();
      const blocked=new Set(data.conflitos.map(row=>row.id));
      document.querySelectorAll(".verdict").forEach(cell=>cell.textContent=blocked.has(cell.parentElement.cells[0].textContent)?t("Bloqueado","Blocked"):t("Liberado","Cleared"));
      statusNode.textContent=t("Conferência concluída. ","Check complete. ")+data.sem_conflito+t(" registros liberados."," records cleared.");
      if(data.csv){download=URL.createObjectURL(new Blob([data.csv],{type:"text/csv;charset=utf-8"}));link.href=download;link.hidden=false;}
      $("#analyzed").textContent=data.total;$("#conflicts").textContent=data.bloqueados;
      $("#ops").textContent=t("Última conferência concluída localmente.","Latest check completed locally.");
      const item=document.createElement("li");item.textContent="#"+(++runs)+" · "+ref.value+" · "+data.bloqueados+t(" conflito"," conflict");$("#runs").prepend(item);
      if($("#runs").children.length>12)$("#runs").lastChild.remove();
    };
    worker.postMessage(ref.value);
  }catch{fail();}
};
const lang=$("#language");lang.value=en?"en":"pt";lang.onchange=()=>{localStorage.setItem("lab.locale",lang.value);location.reload();};
if(en){
  document.documentElement.lang="en";
  const walker=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);
  while(walker.nextNode()){const node=walker.currentNode,key=node.data.trim();if(Object.hasOwn(window.platformEnglish,key))node.data=node.data.replace(key,window.platformEnglish[key]);}
}
const motion=matchMedia("(prefers-reduced-motion: reduce)");
if(!motion.matches){
  const observer=new IntersectionObserver(entries=>entries.forEach(e=>{
    if(!e.isIntersecting)return;
    [...e.target.children].forEach((child,i)=>{child.style.setProperty("--delay",Math.min(i,4)*45+"ms");child.classList.add("entering");});observer.unobserve(e.target);
  }),{threshold:.1});
  document.querySelectorAll(".band").forEach(section=>observer.observe(section));
}

// Perspective drawing of three inspection gates. Packets on the exclusion lane stop at the middle gate.
const canvas=$("#stream"),ctx=canvas.getContext("2d");
if(ctx){
 let w,h,last=0,time=0,frame=0,inView=false,aim=0,offset=0;
 const project=(x,y,z)=>[w*.49+(x*.89+z*.47)*w*.164, h*.53+(x*.18-z*.39-y*.77)*Math.min(w*.18,h*.23)];
 function path(vertices,fill,stroke,width=1){
   ctx.beginPath();vertices.forEach(([x,y,z],i)=>{const p=project(x,y,z);i?ctx.lineTo(...p):ctx.moveTo(...p);});
   if(fill){ctx.closePath();ctx.fillStyle=fill;ctx.fill();}
   if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=width;ctx.stroke();}
 }
 function packet(x,z,blocked){
   const y=.23,dx=.11,dz=.09,tint=blocked?"#ffbb86":"#88f3bd";
   path([[x-dx,y,z-dz],[x+dx,y,z-dz],[x+dx,y,z+dz],[x-dx,y,z+dz]],tint,tint);
   path([[x-dx,y,z-dz],[x+dx,y,z-dz],[x+dx,y-.10,z-dz],[x-dx,y-.10,z-dz]],blocked?"#986b4c":"#3c9a7c");
 }
 function gate(x,strong){
   const corners=[[x,-.65,-.96],[x,-.65,1.12],[x,1.11,1.12],[x,1.11,-.96]];
   path(corners,strong?"#61deac27":"#7bcbe217",strong?"#7beab5":"#508390",1.6);
   const rim=corners.map(([a,b,c])=>[a+.075,b,c]);path([...rim,rim[0]],null,strong?"#4aa18c":"#395e71");
   for(let j=0;j<9;j++){const y=-.52+j*.17;path([[x,y,.93],[x,y,1.03]],null,"#81b5b6");}
   const p=project(x,1.26,.85);ctx.font="600 "+Math.max(10,w*.018)+"px Inter, sans-serif";ctx.fillStyle=strong?"#a8ffcd":"#a3bac9";ctx.fillText(strong?"ID / CHECK":"CSV",...p);
 }
 function draw(){
  if(!w||!h)return;ctx.clearRect(0,0,w,h);ctx.save();offset+=(aim-offset)*.12;ctx.translate(offset*w*.024,0);
  for(let j=-5;j<=5;j++){const z=j*.33;path([[-3.8,-.72,z],[3.7,-.72,z]],null,"#5da29228");}
  for(let i=-8;i<=8;i++){const x=i*.45;path([[x,-.72,-1.6],[x,-.72,1.65]],null,"#6e9aa328");}
  for(let lane=-2;lane<=2;lane++){const z=lane*.32;path([[-3.8,.18,z],[lane===0?-.12:3.7,.18,z]],null,lane===0?"#bc977766":"#5bbf9e77",1.4);}
  gate(-1.7,false);gate(.02,true);
  for(let i=0;i<20;i++){const lane=i%5-2,x=((i*.97+time*.58)%6)-3;packet(lane===0?Math.min(x,-.16):x,lane*.32,lane===0&&x>-.16);}
  gate(1.78,false);ctx.restore();
 }
 function tick(now){if(now-last>=32){time+=Math.min(.05,(now-last)/1000);last=now;draw();}frame=requestAnimationFrame(tick);}
 function update(){cancelAnimationFrame(frame);draw();if(inView&&!motion.matches&&!document.hidden){last=performance.now();frame=requestAnimationFrame(tick);}}
 new ResizeObserver(()=>{w=canvas.clientWidth;h=canvas.clientHeight;const d=Math.min(devicePixelRatio,1.6);canvas.width=Math.round(w*d);canvas.height=Math.round(h*d);ctx.setTransform(d,0,0,d,0,0);update();}).observe(canvas);
 new IntersectionObserver(([e])=>{inView=e.isIntersecting;update();}).observe(canvas);
 canvas.onpointermove=e=>{if(!motion.matches)aim=(e.clientX-canvas.getBoundingClientRect().left)/w*2-1;};canvas.onpointerleave=()=>aim=0;
 document.addEventListener("visibilitychange",update);motion.addEventListener("change",update);
}
