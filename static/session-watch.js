(() => {
  const login = "/conta/?next=" + encodeURIComponent(location.pathname + location.search);
  let checking = false;
  async function verify() {
    if (checking || document.hidden) return;
    checking = true;
    try {
      const result = await fetch("/belle.js", {method:"HEAD", cache:"no-store"});
      if (result.status === 401) location.replace(login);
    } finally { checking = false; }
  }
  addEventListener("pageshow", event => { if (event.persisted) location.reload(); });
  addEventListener("storage", event => {
    if (event.key === "apagou.logout") location.replace(login);
  });
  document.addEventListener("visibilitychange", () => verify().catch(() => {}));
  setInterval(() => verify().catch(() => {}), 60000);
})();
