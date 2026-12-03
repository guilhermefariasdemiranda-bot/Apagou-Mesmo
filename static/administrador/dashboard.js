const en=document.documentElement.lang==="en";
const t=(pt,eng)=>en?eng:pt;
const $=id=>document.getElementById(id);
const names={inicio:t("Início","Home"),oficina:t("Perfil de dados","Data profile"),conferir:"CSV",investigar:t("Investigar","Investigate"),evidencias:t("Evidências","Evidence"),guia:t("Guia","Guide"),administrador:t("Administrador","Admin")};
const date=n=>new Date(n).toLocaleString(en?"en-US":"pt-BR");
const cell=(row,value)=>{row.insertCell().textContent=value;};
let loading=false;
async function refresh(){
  if(loading || document.hidden || document.getElementById("panel-administrador")?.hidden)return;
  loading=true;
  try {
    const response=await fetch("/api/workspace?action=dashboard",{cache:"no-store"});
    if(!response.ok)throw Error(response.status===403?t("Acesso exclusivo do proprietário.","Owner access only."):t("Painel indisponível.","Dashboard unavailable."));
    const {now,people,reports}=await response.json();
    $("online").textContent=people.filter(p=>now-p.last<120000).length;
    $("active").textContent=people.filter(p=>now-p.last<86400000).length;
    $("people").replaceChildren();$("files").replaceChildren();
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
