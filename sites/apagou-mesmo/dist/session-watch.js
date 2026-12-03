(() => {
  const login = "/conta/?next=" + encodeURIComponent(location.pathname + location.search);
  let checking = false;
  async function verify() {
    if (checking || document.hidden) return;
    checking = true;
    try {
      const result = await fetch("/api/account/me", {cache:"no-store"});
      if (result.ok && (await result.json()).user === null) location.replace(login);
    } finally { checking = false; }
  }
  addEventListener("pageshow", event => { if (event.persisted) location.reload(); });
  addEventListener("storage", event => {
    if (event.key === "apagou.logout") verify().catch(() => {});
  });
  document.addEventListener("visibilitychange", () => verify().catch(() => {}));
  setInterval(() => verify().catch(() => {}), 60000);
})();
