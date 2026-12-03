(() => {
  const key = "apagou.theme";
  const system = matchMedia("(prefers-color-scheme: dark)");
  let choice;
  try { choice = localStorage.getItem(key); } catch {}
  function apply() {
    document.documentElement.dataset.theme = choice === "dark" || choice === "light"
      ? choice : system.matches ? "dark" : "light";
  }
  apply();
  system.addEventListener("change", apply);
  addEventListener("storage", event => {
    if (event.key === key || event.key === null) {
      choice = event.newValue;
      apply();
      const input = document.querySelector("#theme-choice");
      if (input) input.value = choice || "system";
    }
  });
  document.addEventListener("DOMContentLoaded", () => {
    const input = document.querySelector("#theme-choice");
    if (!input) return;
    input.value = choice || "system";
    input.onchange = () => {
      choice = input.value;
      try { localStorage.setItem(key, choice); } catch {}
      apply();
    };
  });
  if (location.pathname !== "/conta/" && /^#(?:confirmation_token|recovery_token|invite_token|email_change_token|access_token)=/.test(location.hash)) {
    location.replace("/conta/" + location.hash);
  }
})();
