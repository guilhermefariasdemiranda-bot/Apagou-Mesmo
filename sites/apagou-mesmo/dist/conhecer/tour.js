for (const demo of document.querySelectorAll(".case-sample")) {
  demo.addEventListener("click", event => {
    const choice = event.target.closest("[data-view]");
    if (!choice) return;
    for (const button of demo.querySelectorAll("[data-view]")) {
      button.setAttribute("aria-pressed", String(button === choice));
    }
    for (const panel of demo.querySelectorAll("[data-reading]")) {
      panel.hidden = panel.dataset.reading !== choice.dataset.view;
    }
  });
}

const tourNav = document.querySelector(".tour-nav");
if (tourNav) {
  const links = [...tourNav.querySelectorAll("a")];
  function selectStop() {
    const selected = links.find(link => link.hash === location.hash) || links[0];
    for (const link of links) {
      const active = link === selected;
      if (active) link.setAttribute("aria-current", "step");
      else link.removeAttribute("aria-current");
      document.getElementById(link.hash.slice(1)).hidden = !active;
    }
  }
  selectStop();
  addEventListener("hashchange", selectStop);
}
