const form = document.querySelector("#check");
const result = document.querySelector("#result");
const message = document.querySelector("#feedback");
const sample = {
  batch: "codigo;nome\r\nP-001;Ana\r\nP-002;Bruno\r\nP-003;Carla\r\n",
  exclusions: "id\r\nP-001\r\n"
};
let filtered = null;
let example = false;

function clearResult() {
  result.hidden = true;
  filtered = null;
  message.textContent = "";
}
function switchInput(useExample) {
  clearResult();
  form.reset();
  example = useExample;
  for (const key of Object.keys(sample)) {
    const input = form.elements[key];
    input.required = !example;
    input.hidden = example;
    document.getElementById(key + "-sample").hidden = !example;
  }
  if (example) {
    form.elements.batch_key.value = "codigo";
    form.elements.batch_separator.value = ";";
  }
  document.querySelector("#example").textContent = example ? "Escolher meus arquivos" : "Usar exemplo de Ana";
}

async function readFile(key) {
  if (example) return sample[key];
  const file = form.elements[key].files[0];
  if (!file) throw Error("Selecione os dois arquivos.");
  if (file.size > 1048576) throw Error(file.name + " excede o limite de 1 MiB.");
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
  for (const row of findings.slice(0,100)) {
    const item = document.createElement("li");
    item.textContent = "Linha " + row.linha + " · " + (row.id || "(vazio)") + " · " + row.motivo;
    list.append(item);
  }
  document.querySelector("#limit").textContent = findings.length > 100 ? "Mostrando os primeiros 100 apontamentos." : "";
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
  document.querySelector("#controls").disabled = true;
  message.textContent = "Conferindo os registros…";
  try {
    [data.batch, data.exclusions] = await Promise.all([readFile("batch"), readFile("exclusions")]);
    const response = await fetch("/api/conferir", {method:"POST", headers:{"Content-Type":"application/json"}, body:JSON.stringify(data)});
    const report = await response.json();
    if (!response.ok) throw Error(typeof report.detail === "string" ? report.detail : "Confira os arquivos e os nomes das colunas.");
    message.textContent = "";
    renderReport(report);
    document.dispatchEvent(new Event("work-success"));
  } catch (error) { message.textContent = error.message; }
  finally { document.querySelector("#controls").disabled = false; }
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
