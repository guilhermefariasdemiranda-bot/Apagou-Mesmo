const groups = [
  ["Cenário", [["prepare", "Preparar cenário"], ["audit", "Auditar fontes"]]],
  ["Exclusão de Ana", [["partial", "Exclusão incompleta"], ["delete", "Exclusão completa"]]],
  ["Backup e reimportação", [["naive", "Restaurar sem proteção"], ["protect", "Restaurar com proteção"], ["import", "Reimportar CSV antigo"]]]
];
const formats = ["SQL", "CSV", "JSON"];
let state, busy = false;
function controls() {
  el("actions").replaceChildren();
  for (const [group, actions] of groups) {
    if (!state.scenario && group !== "Cenário") continue;
    if (!state.excluded.length && group === "Backup e reimportação") continue;
    if (state.scenario) el("actions").append(node("div", group, "group"));
    for (const [key, name] of actions) {
      if (!state.scenario && key !== "prepare") continue;
      const button = node("button", key === "prepare" && state.scenario ? "Reiniciar demonstração" : name);
      button.dataset.action = key;
      button.disabled = busy || (key !== "prepare" && !state.scenario) ||
        (key === "partial" && !state.sources.find(s => s.source === "cache.json")?.rows?.some(r => r.id === state.people[0].id)) ||
        (["naive","protect","import"].includes(key) && !state.excluded.length);
      if (key === (state.scenario ? "audit" : "prepare")) button.className = "primary";
      button.onclick = () => run(key);
      el("actions").append(button);
    }
  }
}
function render() {
  controls();
  const id = el("person").value;
  const name = state.people.find(p => p.id === id).nome;

  const sources = el("sources");
  sources.replaceChildren();
  if (!state.scenario) {
    notice("Prepare o cenário para iniciar a investigação.");
    sources.append(node("p", "As evidências aparecem após a primeira leitura das fontes.", "empty"));
  } else {
    const valid = state.sources.filter(s => s.status === "Conforme").length;
    const error = state.history[0]?.status === "Erro";
    const intent = state.excluded.length ? "Exclusão de Ana registrada." : "Cenário inicial com as três pessoas.";
    notice(error ? "✕ Operação falhou. Consulte o evento em Evidências. " + intent :
      intent + " " + valid + " de " + state.sources.length + " fontes conformes.", error ? "error" : valid < state.sources.length ? "warn" : "");
  }
  state.sources.forEach((report, index) => {
    const card = node("article", undefined, "card");
    const hits = report.rows?.filter(row => row.id === id);
    const status = hits ? (hits.length ? name + " presente" : name + " ausente") : "Leitura indisponível";
    const cls = report.status === "Conforme" ? "ok" : hits ? "bad" : "unknown";
    const more = details("Ver evidência");
    more.append(node("pre", evidence(report)));
    card.append(node("span", formats[index], "format"), node("h3", report.source),
      node("div", hits ? report.rows.length + " registros lidos" : "Contagem desconhecida", "meta"),
      node("div", status, "presence"), node("b", ({ok:"✓ ",bad:"⚠ ",unknown:"? "})[cls]+report.status, cls), more);
    sources.append(card);
  });
}
async function run(key) {
  if (busy) return;
  busy = true; controls(); notice("◷ Operação em andamento…");
  try {
    const response = await labRequest("/api/run/"+key, {method:"POST"});
    const data = await response.json();
    if (!response.ok) throw Error(data.detail);
    state = data;
    document.dispatchEvent(new Event("work-success"));
    render();
  } catch(error) { notice("Falha na operação. "+error.message, "error"); }
  finally { busy = false; controls(); document.querySelector('[data-action="'+key+'"]')?.focus(); }
}
async function init() {
  try {
    state = await loadState();
    fillPeople(state);
    el("person").onchange = render;
    render();
  } catch(error) { notice("Falha ao carregar o laboratório. "+error.message, "error"); }
}
init();
