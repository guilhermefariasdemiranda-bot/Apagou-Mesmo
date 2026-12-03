async function initReplay() {
  const status = el("replay-status");
  try {
    const state = await loadState();
    const events = state.history.filter(event => event.scenario === state.scenario).reverse();
    if (!events.length) {
      status.textContent = "O replay começa com a primeira operação. Prepare um cenário em Investigar.";
      return;
    }
    const slider = el("frame");
    slider.max = events.length;
    slider.value = events.length;
    const sources = state.sources.map(source => source.source);
    function show() {
      const number = Number(slider.value);
      const event = events[number - 1];
      status.textContent = event.action + " · " + event.status;
      el("position").textContent = number + " / " + events.length;
      slider.setAttribute("aria-valuetext", number + " de " + events.length + ", " + event.action);
      el("back").disabled = number === 1;
      el("next").disabled = number === events.length;
      el("frames").replaceChildren(...sources.map(source => {
        const report = event.after.find(item => item.source === source);
        const [symbol, reading] = traceReading(report, state.people[0].id);
        const row = node("div", undefined, "film-row");
        row.append(node("span", source), node("b", symbol + " " + reading));
        if (report?.issues.some(issue => issue.startsWith(state.people[0].id + " "))) row.classList.add("alert");
        return row;
      }));
    }
    el("back").onclick = () => { slider.stepDown(); show(); };
    el("next").onclick = () => { slider.stepUp(); show(); };
    slider.oninput = show;
    el("transport").hidden = false;
    show();
  } catch (error) { status.textContent = "Falha ao carregar o histórico. " + error.message; }
}
initReplay();

