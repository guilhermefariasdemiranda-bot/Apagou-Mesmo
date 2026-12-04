const form = document.querySelector("#check");
const result = document.querySelector("#result");
const message = document.querySelector("#feedback");
const ana = {
  batch: "codigo;nome\r\nP-001;Ana\r\nP-002;Bruno\r\nP-003;Carla\r\n",
  exclusions: "id\r\nP-001\r\n"
};
const film = {
  batch: ["codigo;origem", ...Array.from({length:16},(_,i)=>"R-"+(101+i)+";backup"), "P-001;backup"].join("\r\n"),
  exclusions: "id,pedido\r\nP-001,EX-001\r\nP-002,EX-002\r\nP-003,EX-003"
};
const useReference=document.querySelector("#use-reference");
let selectedReference=null;
const fromFilm = new URLSearchParams(location.search).get("caso")==="linha18";
let sample=fromFilm ? film : ana;
let evidence=null;
const tr=(pt,en)=>document.documentElement.lang==="en"?en:pt;
let filtered = null;
let example = false;

function clearResult() {
  result.hidden = true;
  filtered = null;
  evidence=null;
  message.textContent = "";
}
function switchInput(useExample) {
  clearResult();
  form.reset();
  example = useExample;
  useReference.checked=false;form.elements.exclusions.disabled=false;
  document.getElementById("project-picker").value=selectedReference?.project||"";
  for (const key of Object.keys(sample)) {
    const input = form.elements[key];
    input.required = !example;
    input.hidden = example;
    document.getElementById(key + "-sample").hidden = !example;
    if(example)document.getElementById(key+"-sample").textContent=sample[key];
  }
  if (example) {
    form.elements.batch_key.value = "codigo";
    form.elements.batch_separator.value = ";";
  }
  document.querySelector("#example").textContent = example ? tr("Escolher meus arquivos","Choose my files") : sample===film ? tr("Usar o caso da linha 18","Use the row 18 case") : "Usar exemplo de Ana";
}

async function readFile(key) {
  if (example) return sample[key];
  const file = form.elements[key].files[0];
  if (!file) throw Error("Selecione os dois arquivos.");
  if (file.size > 8388608) throw Error(file.name + " excede o limite de 8 MiB.");
  try {
    return new TextDecoder("utf-8", {fatal: true}).decode(await file.arrayBuffer());
  } catch { throw Error("Salve o arquivo " + file.name + " como CSV em UTF-8."); }
}
function renderReport(data) {
  document.querySelector("#decision").textContent = data.revisar ? "Corrija o lote antes de importar" :
    data.sem_conflito === 0 ? "Todos os registros estão na lista de exclusão" :
    data.bloqueados ? "Use o lote filtrado" : "Nenhum ID coincide com a lista de exclusão";
  document.querySelector("#totals").textContent = [
    data.total + " no lote", data.bloqueados + (data.bloqueados === 1 ? " bloqueado" : " bloqueados"), data.revisar + " para revisão",
    data.sem_conflito + " sem conflito"
  ].join(" · ");
  const list = document.querySelector("#findings");
  list.replaceChildren();
  const findings = [...data.conflitos.map(row => ({...row, motivo:"ID na lista de exclusão"})), ...data.pendencias];
  findings.sort((a,b) => a.linha-b.linha);
  const fileName=(key)=>example ? (key==="batch"?(sample===film?"clientes_restaurados.csv":"lote_ana.csv"):"exclusoes.csv") : form.elements[key].files[0].name;
  evidence={run:data.run||crypto.randomUUID(),data,findings,batch:fileName("batch"),ref:data.reference?.origin||fileName("exclusions"),batchKey:form.elements.batch_key.value,refKey:form.elements.exclusion_key.value,date:new Date(data.at||Date.now())};
  document.querySelector("#case-proof").hidden=!(example && sample===film && data.conflitos.some(r=>r.linha===18 && r.id==="P-001"));
  for (const row of findings.slice(0,100)) {
    const item = document.createElement("li");
    item.textContent = "Linha " + row.linha + " · " + (row.id || "(vazio)") + " · " + row.motivo;
    if(example && sample===film && row.linha===18)item.classList.add("film-match");
    list.append(item);
  }
  document.querySelector("#limit").textContent = findings.length > 100 ? "Mostrando os primeiros 100 apontamentos." : "";
  const explain=document.getElementById("explain-totals");
  explain.dataset.belleQuestion="Explique esta conferência de CSV e a próxima ação. Registros: "+data.total+", bloqueados: "+data.bloqueados+", para revisão: "+data.revisar+", liberados: "+data.sem_conflito+". Considere somente o lote analisado.";
  explain.dataset.questionEn="Explain this CSV check and the next step. Rows: "+data.total+", blocked: "+data.bloqueados+", pending review: "+data.revisar+", cleared: "+data.sem_conflito+". Consider only this batch.";
  const receipt=document.getElementById("receipt");
  receipt.hidden=!data.reference;
  if(data.reference)receipt.href="/api/analysis/receipt?"+new URLSearchParams({run:data.run});else receipt.removeAttribute("href");
  filtered = data.csv;
  document.querySelector("#download").hidden = filtered === null;
  result.hidden = false;
  document.querySelector("#decision").focus();
}
form.oninput = clearResult;
document.querySelector("#example").onclick = () => switchInput(!example);
form.onsubmit = async event => {
  event.preventDefault();
  clearResult();
  const data = Object.fromEntries(new FormData(form));
  delete data["project-picker"];
  document.querySelector("#controls").disabled = true;form.setAttribute("aria-busy","true");
  message.textContent = "Conferindo os registros…";
  try {
    data.batch=await readFile("batch");
    if(useReference.checked && !example && selectedReference?.active){
      data.reference={project:selectedReference.project,version:selectedReference.version};
      delete data.exclusions;
    }else data.exclusions=await readFile("exclusions");
    const response = await fetch("/api/analysis/csv", {method:"POST", headers:{"Content-Type":"application/json"}, body:JSON.stringify(data)});
    const report = await response.json();
    if (!response.ok) throw Error(typeof report.detail === "string" ? report.detail : "Confira os arquivos e os nomes das colunas.");
    message.textContent = "";
    renderReport(report);
    document.dispatchEvent(new Event("work-success"));
  } catch (error) { message.textContent = error.message; }
  finally { document.querySelector("#controls").disabled = false;form.removeAttribute("aria-busy"); }
};
function exportReport(printable){
  if(!evidence)return;
  const {data,findings,batch,ref,batchKey,refKey,date}=evidence;
  const aliases=new Map();
  const lines=[
    tr("Apagou Mesmo? | Conferência de migração","Apagou Mesmo? | Migration check"),
    date.toISOString(), "Conferência "+data.run+" · "+data.rulesVersion,
    data.reference?"Projeto "+data.reference.project+" · Referência "+data.reference.version:"",
    "O resultado cobre somente as fontes conferidas. Não certifica conformidade com a LGPD ou apagamento definitivo.","",
    tr("Lote","Batch")+": "+batch+" · "+batchKey,
    tr("Lista de exclusão","Exclusion list")+": "+ref+" · "+refKey,"",
    tr("Registros verificados","Records checked")+": "+data.total,
    tr("Correspondências neste arquivo","Matches in this file")+": "+data.bloqueados,
    tr("Pendentes de revisão","Pending review")+": "+data.revisar,
    tr("Sem conflito","Clear")+": "+data.sem_conflito,"",
    data.bloqueados ? tr("Foram encontradas correspondências neste arquivo.","Matches were found in this file.") : tr("Nenhuma correspondência encontrada neste arquivo.","No matches found in this file."),
    tr("Escopo: somente o lote e a lista identificados acima.","Scope: the batch and exclusion list named above."),""
  ];
  const firstFinding=lines.length;
  for(const row of findings){
    if(row.id && !aliases.has(row.id))aliases.set(row.id,"REF-"+String(aliases.size+1).padStart(3,"0"));
    const reason=row.motivo==="ID na lista de exclusão"?tr("ID na lista de exclusão","ID on exclusion list"):row.motivo==="ID vazio"?tr("ID vazio","Empty ID"):tr("ID duplicado no lote","Duplicate batch ID");
    lines.push(tr("Linha ","Row ")+row.linha+" · "+(aliases.get(row.id)||"—")+" · "+reason);
  }
  let content=lines.join("\r\n");
  if(printable){
    const doc=document.implementation.createHTMLDocument(lines[0]);
    doc.documentElement.lang=document.documentElement.lang;
    const charset=doc.createElement("meta");charset.setAttribute("charset","utf-8");doc.head.prepend(charset);
    const style=doc.createElement("style");
    style.textContent="body{max-width:46rem;margin:4rem auto;padding:0 1rem;color:#102c39;font:16px/1.5 system-ui}h1{font-size:2rem;line-height:1.2;border-bottom:3px solid #19795d;padding-bottom:1rem}p{margin:.45rem 0;overflow-wrap:anywhere}li{break-inside:avoid;overflow-wrap:anywhere}@media print{body{margin:0}@page{margin:2cm}}";
    doc.head.append(style);
    const add=(tag,value,parent=doc.body)=>{const el=doc.createElement(tag);el.textContent=value;parent.append(el);return el;};
    add("h1",lines[0]);
    for(const line of lines.slice(1,firstFinding))if(line)add("p",line);
    if(findings.length){
      add("h2",tr("Apontamentos por linha","Findings by row"));
      const list=add("ul","");
      for(const line of lines.slice(firstFinding))if(line)add("li",line,list);
    }
    content="<!doctype html>\n"+doc.documentElement.outerHTML;
  }
  const url=URL.createObjectURL(new Blob([content],{type:(printable?"text/html":"text/plain")+";charset=utf-8"}));
  const link=document.createElement("a");link.href=url;link.download="apagou-mesmo-relatorio."+(printable?"html":"txt");link.click();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
}
document.querySelector("#report-download").onclick=()=>exportReport(false);
document.querySelector("#report-print").onclick=()=>exportReport(true);
if(fromFilm){
  switchInput(true);
  window.addEventListener("DOMContentLoaded",()=>form.requestSubmit(),{once:true});
}
const pilotButton=document.querySelector("#pilot-request");
const rulesBox=document.querySelector("#plan-rules");
const ruleKeys=["batch_key","exclusion_key","batch_separator","exclusion_separator"];
const rulesUrl="/api/workspace?action=saved-rules";
let savedRules;
async function loadRules(){
  const r=await fetch(rulesUrl,{cache:"no-store"});
  if(!r.ok)return;
  savedRules=(await r.json()).rules;
  rulesBox.hidden=false;
  await loadClients();
  if(location.hash==="#plan-rules")rulesBox.scrollIntoView({block:"center"});
  document.querySelector("#use-rules").disabled=!savedRules;
}
const clientsBox=document.querySelector("#client-projects"),clientName=document.querySelector("#client-name");
const clientStatus=document.querySelector("#client-status"),projectApi="/api/workspace?action=projects";
let clients=[];
function currentClient(){return clients.find(p=>p.name.toLowerCase()===clientName.value.trim().toLowerCase());}
function drawClient(){
  const project=currentClient(),history=document.querySelector("#client-history");
  history.replaceChildren();document.querySelector("#client-apply").disabled=!project?.rules;
  document.querySelector("#client-names").replaceChildren(...clients.map(p=>{const o=document.createElement("option");o.value=p.name;o.label=(p.title||p.name)+(p.archived?" (arquivado)":"");return o;}));
  const picker=document.getElementById("project-picker");
  picker.replaceChildren(new Option("Conferência avulsa",""),...clients.filter(p=>!p.archived).map(p=>new Option(p.title||p.name,p.name)));
  picker.value=project?.name||"";
  document.getElementById("project-picker-label").hidden=!clients.length;
  for(const action of ["rename","archive","delete"])document.getElementById("project-"+action).hidden=!project;
  document.getElementById("project-archive").textContent=project?.archived?"Restaurar projeto":"Arquivar";
  const runs=project?.history||[];
  if(!runs.length)return;
  function addReceipt(item,row){
    if(!row.referenceVersion)return;
    const link=document.createElement("a");
    link.href="/api/analysis/receipt?"+new URLSearchParams({run:row.run});
    link.textContent=tr("Baixar evidência JSON","Download JSON receipt");
    item.append(" · ",link);
  }
  const list=document.createElement("ol");
  for(const run of runs){
    const li=document.createElement("li");li.textContent=new Date(run.at).toLocaleString(document.documentElement.lang)+" · "+run.total+tr(" registros · "," records · ")+run.bloqueados+tr(" bloqueados · "," blocked · ")+run.revisar+tr(" para revisão"," for review");addReceipt(li,run);list.append(li);
  }
  history.append(list);
  const more=document.createElement("button");more.type="button";more.textContent=tr("Abrir histórico de análises salvas","Open saved analysis history");history.append(more);
  let before=0;
  more.onclick=async()=>{
    more.disabled=true;
    try{
      const query=new URLSearchParams({action:"project-history",name:project.name,before:String(before)});
      const response=await fetch("/api/workspace?"+query,{cache:"no-store"});if(!response.ok)throw Error();
      const {runs:page}=await response.json();
      if(!before&&page.length)list.replaceChildren();
      for(const row of page){const li=document.createElement("li");li.textContent=new Date(row.at).toLocaleString()+" · "+row.total+tr(" registros · "," records · ")+row.bloqueados+tr(" bloqueados"," blocked");addReceipt(li,row);list.append(li);}
      before=page.at(-1)?.seq||0;more.hidden=page.length<50;more.textContent=tr("Carregar mais","Load more");
    }catch{clientStatus.textContent=tr("Não foi possível abrir o histórico.","Could not load history.");}finally{more.disabled=false;}
  };
}
async function loadClients(){
  const r=await fetch(projectApi,{cache:"no-store"});if(!r.ok)return;
  clients=(await r.json()).projects;clientsBox.hidden=false;drawClient();await refreshReference();
}
clientName.addEventListener("input",()=>refreshReference());
document.getElementById("project-picker").onchange=async event=>{
  clientName.value=event.target.value;drawClient();
  const rules=currentClient()?.rules;
  if(rules)for(const key of ruleKeys)form.elements[key].value=rules[key];
  clearResult();
  await refreshReference();
  if(!example && selectedReference?.active){useReference.checked=true;toggleReference();}
};
clientName.oninput=()=>{clientStatus.textContent="";drawClient();};
for(const action of ["rename","archive","delete"])document.getElementById("project-"+action).onclick=async()=>{
  const p=currentClient();if(!p)return;
  const type=action==="archive" && p.archived?"restore":action;
  const data={name:p.name,type};
  if(type==="rename"){data.title=prompt("Novo nome do projeto",p.title||p.name)?.trim();if(!data.title)return;}
  if(type==="delete"&&!confirm("Excluir o projeto, a referência e seus relatórios salvos?"))return;
  if(type==="archive"&&!confirm("Arquivar o projeto e suspender o uso da referência?"))return;
  try{
    const response=await fetch(projectApi,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(data)});
    if(!response.ok)throw Error();
    if(type==="delete")clientName.value="";
    await loadClients();clientStatus.textContent="Projeto atualizado.";
  }catch{clientStatus.textContent="Falha ao atualizar o projeto. Recarregue e tente novamente.";}
};
async function saveClient(type){
  const name=clientName.value.trim();
  if(!name){clientStatus.textContent=tr("Informe o nome do cliente.","Enter a client name.");clientName.focus();return;}
  const payload={name,type};
  if(type==="rules")payload.rules=Object.fromEntries(ruleKeys.map(k=>[k,form.elements.namedItem(k).value]));
  else{
    if(!evidence){clientStatus.textContent=tr("Confira um lote antes de registrar.","Check a batch before saving.");return;}
    payload.run=evidence.run;payload.summary=Object.fromEntries(["total","bloqueados","revisar","sem_conflito"].map(k=>[k,evidence.data[k]]));
  }
  try{
    const r=await fetch(projectApi,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(payload)});
    if(!r.ok)throw Error();
    clients=(await r.json()).projects;drawClient();if(type==="rules")await refreshReference();clientStatus.textContent=tr("Salvo na sua conta.","Saved to your account.");
  }catch{clientStatus.textContent=tr("Não foi possível salvar. Confira a conexão e o limite operacional de 30 projetos.","Could not save. Check your connection and the operational cap of 30 projects.");}
}
document.querySelector("#client-save").onclick=()=>saveClient("rules");
document.querySelector("#client-record").onclick=()=>saveClient("snapshot");
document.querySelector("#client-apply").onclick=()=>{
  const rules=currentClient()?.rules;if(!rules)return;
  for(const k of ruleKeys)form.elements.namedItem(k).value=rules[k];clearResult();
  clientStatus.textContent=tr("Regras do cliente aplicadas.","Client rules applied.");
};
loadRules().catch(()=>{});
document.querySelector("#save-rules").onclick=async()=>{
  const rules=Object.fromEntries(ruleKeys.map(k=>[k,form.elements.namedItem(k).value]));
  const msg=rulesBox.querySelector("[role=status]");
  try{
    const r=await fetch(rulesUrl,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(rules)});
    if(!r.ok)throw Error();
    savedRules=rules;document.querySelector("#use-rules").disabled=false;
    msg.textContent=tr("Configuração salva na sua conta.","Settings saved to your account.");
  }catch{msg.textContent=tr("Não foi possível salvar. Confira seu plano e as colunas.","Could not save. Check your plan and columns.");}
};
document.querySelector("#use-rules").onclick=()=>{
  if(!savedRules)return;
  for(const k of ruleKeys)form.elements.namedItem(k).value=savedRules[k];
  clearResult();
  rulesBox.querySelector("[role=status]").textContent=tr("Configuração aplicada.","Settings applied.");
};
if(new URLSearchParams(location.search).has("piloto"))window.addEventListener("load",()=>{document.querySelector("#pilot-offer").open=true;pilotButton.focus();},{once:true});
pilotButton.onclick=async()=>{
  pilotButton.disabled=true;
  const status=document.querySelector("#pilot-status");
  try{
    const r=await fetch("/api/workspace?action=pilot",{method:"POST",headers:{"Content-Type":"application/json"},body:"{}"});
    if(!r.ok)throw Error();
    status.textContent=tr("Pedido registrado. O proprietário pode entrar em contato pelo e-mail da sua conta.","Request recorded. The owner can follow up using your account email.");
  }catch{
    status.textContent=tr("Falha ao registrar o pedido. Tente novamente.","Could not record your request. Try again.");
    pilotButton.disabled=false;
  }
};
document.querySelector("#download").onclick = () => {
  if (filtered === null) return;
  const url = URL.createObjectURL(new Blob(["\ufeff", filtered], {type:"text/csv;charset=utf-8"}));
  const link = document.createElement("a");
  link.href = url;
  link.download = "lote-conferido.csv";
  link.click();
  setTimeout(() => URL.revokeObjectURL(url),1000);
};

// Loaded after the checker. All selections are scoped to the signed-in project.
const referenceUi=id=>document.getElementById(id);
const referenceStatus=referenceUi("reference-status");
const referenceUrl=name=>"/api/analysis/reference?"+new URLSearchParams({project:name});
let referencePreview=null;
function toggleReference(){
  const enabled=useReference.checked && selectedReference?.active && !example;
  form.elements.exclusions.required=!example && !enabled;
  form.elements.exclusions.disabled=!!enabled;
  clearResult();
}
useReference.addEventListener("change",toggleReference);
async function refreshReference(){
  const project=currentClient()?.name;
  referencePreview=null;selectedReference=null;useReference.checked=false;form.elements.exclusions.disabled=false;form.elements.exclusions.required=!example;
  for(const id of ["reference-choice","reference-tools","reference-save","reference-disable","reference-remove"])referenceUi(id).hidden=true;
  if(!project)return;
  try{
    const response=await fetch(referenceUrl(project),{cache:"no-store"});
    if(!response.ok||currentClient()?.name!==project)return;
    const {reference}=await response.json();
    if(currentClient()?.name!==project)return;
    selectedReference=reference?{...reference,project}:null;
    referenceUi("reference-tools").hidden=false;
    referenceUi("reference-choice").hidden=!reference?.active;
    referenceUi("reference-project").textContent=project;
    referenceUi("reference-disable").hidden=!reference?.active;
    referenceUi("reference-remove").hidden=!reference;
    referenceStatus.textContent=reference?reference.amount+" IDs · "+reference.origin+" · "+new Date(reference.updated).toLocaleDateString()+" · "+(reference.active?"Ativa":"Desativada"):"Nenhuma referência salva.";
  }catch{referenceStatus.textContent="Não foi possível consultar a referência.";}
}
async function changeReference(action){
  const project=currentClient()?.name;
  if(!project)return;
  if(["remove","disable"].includes(action)&&!confirm((action==="remove"?"Excluir":"Desativar")+" a referência de "+project+"?"))return;
  try{
    const data={action,version:selectedReference?.version||null};
    if(action==="preview"||action==="save"){
      if(example)throw Error("Selecione seu arquivo CSV para salvar uma referência.");
      Object.assign(data,{origin:referenceUi("reference-origin").value.trim(),column:form.elements.exclusion_key.value,separator:form.elements.exclusion_separator.value,csv:await readFile("exclusions"),proof:referencePreview});
    }
    const response=await fetch(referenceUrl(project),{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(data)});
    const answer=await response.json();
    if(currentClient()?.name!==project)return;
    if(!response.ok)throw Error(answer.detail||"Atualize o projeto e tente novamente.");
    if(action==="preview"){
      referencePreview=answer.proof;referenceUi("reference-save").hidden=false;
      referenceStatus.textContent=answer.amount+" IDs distintos · "+answer.duplicates+" repetições. Confirme para armazenar.";
    }else await refreshReference();
  }catch(error){referencePreview=null;referenceUi("reference-save").hidden=true;referenceStatus.textContent=error.message;}
}
for(const action of ["preview","save","disable","remove"])referenceUi("reference-"+action).onclick=()=>changeReference(action);
