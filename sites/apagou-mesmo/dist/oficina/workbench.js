let busy=false;
const $ = id => document.getElementById(id);
const en = document.documentElement.lang === "en";
const t = (pt, english) => en ? english : pt;
const events = [{id:"evt-01",duration_ms:28,service:"orders"}, {id:"evt-02",duration_ms:"45",service:"orders"}, {id:"evt-03",duration_ms:null}];
async function analyze() {
  if(busy)return;busy=true;document.querySelector(".bench").setAttribute("aria-busy","true"); $("analyze").disabled=true; $("feedback").textContent=t("Analisando…","Analyzing…");
  const body = $("fields");
  body.replaceChildren();
  $("report").hidden = true;
  $("more").textContent = "";
  try {
    const response=await fetch("/api/analysis/profile",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({input:$("payload").value,format:$("format").value})});
    const result=await response.json();if(!response.ok)throw Error(result.detail||"Falha ao analisar.");
    const drift = result.fields.filter(f => f.types.length > 1).length;
    $("feedback").textContent = t(`${result.records} registros · ${result.fields.length} campos · ${drift} com tipos mistos`, `${result.records} records · ${result.fields.length} fields · ${drift} with mixed types`);
    for (const f of result.fields.slice(0,200)) {
      const row = body.insertRow();
      for (const value of [f.name, f.types.join(" / ") || "—", f.missing, f.nulls]) row.insertCell().textContent = value;
      if (f.types.length > 1) row.className = "mixed";
    }
    if (result.fields.length > 200) $("more").textContent = t("Exibindo os primeiros 200 campos.", "Showing the first 200 fields.");
    $("report").hidden = false;
    document.dispatchEvent(new Event("work-success"));
  } catch (e) {
    const [key, n] = e.message.split(":");
    const errors = {limit:t("Limite de 8 MiB.", "Limit of 8 MiB."), json:t("JSON inválido. Confira as aspas e vírgulas.", "Invalid JSON. Check quotes and commas."), line:t("JSON inválido na linha ", "Invalid JSON on line ") + n, object:t("Esperado um objeto no registro ", "Expected an object at record ") + n, empty:t("Inclua ao menos um registro.", "Add at least one record.")};
    $("feedback").textContent = errors[key] || e.message;
  }finally{document.querySelector(".bench").removeAttribute("aria-busy");busy=false;$("analyze").disabled=false;}
}
function example() {
  $("payload").value = $("format").value === "jsonl" ? events.map(x=>JSON.stringify(x)).join("\n") : JSON.stringify(events,null,2);
  analyze();
}
$("analyze").onclick = analyze;
$("example-data").onclick = example;
function reset() { $("report").hidden = true; $("feedback").textContent = ""; $("more").textContent = ""; }
$("payload").oninput = reset;
$("format").onchange = reset;
$("file").onchange = async event => {
  const file = event.target.files[0];
  if (!file) return;
  reset();
  if (file.size > 8388608) { $("feedback").textContent = t("Limite de 8 MiB.", "Limit of 8 MiB."); return; }
  try { $("payload").value = new TextDecoder("utf-8",{fatal:true}).decode(await file.arrayBuffer()); }
  catch { $("feedback").textContent = t("Use um arquivo UTF-8.", "Use a UTF-8 file."); return; }
  $("format").value = /\.(ndjson|jsonl)$/i.test(file.name) ? "jsonl" : "json";
};
