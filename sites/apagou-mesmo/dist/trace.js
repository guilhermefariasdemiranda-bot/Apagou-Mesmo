function traceReading(report, id) {
  if (!report || !Array.isArray(report.rows)) return ["?", "Sem leitura"];
  const count = report.rows.filter(row => row.id === id).length;
  if (!count) return ["−", "Ausente"];
  return ["●", count === 1 ? "Presente" : count + " cópias"];
}

function inspectReading(entry, source, id, name) {
  el("reading-title").textContent = entry.action;
  el("reading-context").textContent = [source, name, id, entry.status].join(" · ");
  const body = el("reading-body");
  body.replaceChildren();
  for (const [title, reports] of [["Antes", entry.before], ["Depois", entry.after]]) {
    const report = reports.find(item => item.source === source);
    const part = node("section");
    part.append(node("h3", title + " · " + traceReading(report, id)[1]));
    if (report?.rows) {
      const matches = report.rows.filter(row => row.id === id);
      part.append(node("pre", matches.map(row => Object.values(row).join(" · ")).join("\n") ||
        "Nenhum registro com esse ID entre " + report.rows.length + " registros lidos."));
    }
    if (report?.issues.length) part.append(node("p", report.issues.join("\n")));
    body.append(part);
  }
  if (entry.error) body.append(node("p", entry.error));
  el("reading").showModal();
    document.dispatchEvent(new Event("work-success"));
}

function downloadCase(state, events) {
  const report = {
    versao: 1, cenario: state.scenario, dados_ficticios: true,
    exclusoes: state.excluded, referencia: state.people,
    ultima_leitura_da_interface: state.sources, operacoes: events
  };
  const blob = new Blob([JSON.stringify(report, null, 2)], {type: "application/json"});
  const url = URL.createObjectURL(blob);
  const link = node("a");
  link.href = url;
  link.download = "apagou-mesmo-" + state.scenario + ".json";
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function renderTrace(state, id, name) {
  el("trace").hidden = !state.scenario;
  if (!state.scenario) return;
  const events = state.history.filter(event => event.scenario === state.scenario).reverse();
  const sources = state.sources.map(report => report.source);
  el("trace-person").textContent = name + " / " + id;
  el("trace-case").textContent = "Cenário " + state.scenario.slice(0, 8);
  el("export").onclick = () => downloadCase(state, events);
  const headings = node("tr");
  for (const text of ["Operação", ...sources]) {
    const heading = node("th", text);
    heading.scope = "col";
    headings.append(heading);
  }
  el("trace-columns").replaceChildren(headings);
  const rows = events.map(event => {
    const row = node("tr");
    const title = node("th", event.action);
    title.scope = "row";
    title.append(node("small", event.status));
    row.append(title);
    for (const source of sources) {
      const report = event.after.find(item => item.source === source);
      const [symbol, label] = traceReading(report, id);
      const cell = node("td");
      const button = node("button", symbol + " " + label);
      button.className = report?.rows == null ? "unread" :
        report.issues.some(issue => issue.startsWith(id + " ")) ? "divergent" : "measured";
      button.setAttribute("aria-label", [name, event.action, source, label].join(", "));
      button.onclick = () => inspectReading(event, source, id, name);
      cell.append(button);
      row.append(cell);
    }
    return row;
  });
  el("trace-rows").replaceChildren(...rows);
}
