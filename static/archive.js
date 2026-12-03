function renderHistory(events) {
  const history = el("history");
  history.replaceChildren();
  if (!events.length) history.append(node("p", "Nenhuma operação registrada.", "empty"));
  for (const entry of events) {
    const event = details(entry.action + " · " + entry.status);
    event.className = "event";
    event.firstChild.append(node("small", new Date(entry.time).toLocaleString("pt-BR") + " · cenário " + entry.scenario.slice(0,8)));
    const body = node("section");
    if (entry.error) body.append(node("pre", entry.error));
    if (Object.keys(entry.counts).length) body.append(node("p", Object.entries(entry.counts).map(([k,v]) => v+" "+k).join(" · ")));
    const compare = node("div", undefined, "comparison");
    for (const [label, reports] of [["Antes", entry.before], ["Depois", entry.after]]) {
      const col = node("div");
      col.append(node("b", label));
      if (!reports.length) col.append(node("p", "Sem leitura anterior."));
      for (const r of reports) col.append(node("h4", r.source+" · "+r.status), node("pre", evidence(r)));
      compare.append(col);
    }
    body.append(compare); event.append(body); history.append(event);
  }
}

async function initArchive() {
  try {
    const state = await loadState();
    fillPeople(state);
    function render() {
      const person = state.people.find(p => p.id === el("person").value);
      renderTrace(state, person.id, person.nome);
      const events = el("scope").value === "active"
        ? state.history.filter(event => event.scenario === state.scenario) : state.history;
      renderHistory(events);
    }
    el("person").onchange = render;
    el("scope").onchange = render;
    notice(state.scenario ? "Cenário ativo · " + state.scenario.slice(0,8) : "Prepare o cenário em Investigar para gerar evidências.");
    render();
  } catch(error) { notice("Falha ao ler as evidências. " + error.message, "error"); }
}
initArchive();
