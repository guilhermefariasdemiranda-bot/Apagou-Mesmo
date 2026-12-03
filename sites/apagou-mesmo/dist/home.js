const samples = document.querySelector(".sample-switch");
samples.addEventListener("click", event => {
  const selected = event.target.closest("[data-sample]");
  if (!selected) return;
  for (const button of samples.querySelectorAll("button")) {
    const active = button === selected;
    button.setAttribute("aria-pressed", String(active));
    document.querySelector("#sample-" + button.dataset.sample).hidden = !active;
  }
});
const filters = document.querySelector(".shelf-filter");
filters.addEventListener("click", event => {
  const selected = event.target.closest("[data-category]");
  if (!selected) return;
  for (const button of filters.querySelectorAll("button")) {
    button.setAttribute("aria-pressed", String(button === selected));
  }
  for (const card of document.querySelectorAll(".work-tool")) {
    card.hidden = selected.dataset.category !== "all" && selected.dataset.category !== card.dataset.kind;
  }
});
