const el = id => document.getElementById(id);
function node(tag, text, cls) {
  const item = document.createElement(tag);
  if (text !== undefined) item.textContent = text;
  if (cls) item.className = cls;
  return item;
}
function evidence(report) {
  if (report.rows === null) return "Leitura indisponível\n" + report.issues.join("\n");
  const lines = report.rows.map(r => [r.id, r.nome, r.cidade, r.plano].join(" · "));
  return [...lines, ...report.issues].join("\n") || "Fonte vazia";
}
function details(label) {
  const block = node("details");
  block.append(node("summary", label));
  return block;
}
function notice(text, cls="") {
  el("notice").textContent = text;
  el("notice").className = cls;
}

async function loadState() {
  const result = await labRequest("/api/state", {cache: "no-store"});
  if (!result.ok) throw Error("Servidor indisponível (" + result.status + ")");
  return result.json();
}
function fillPeople(state) {
  for (const person of state.people) el("person").add(new Option(person.nome + " · " + person.id, person.id));
}
window.addEventListener("pageshow", event => { if (event.persisted) location.reload(); });
