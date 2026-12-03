// A conversa pertence à aba. O backend recebe apenas as últimas mensagens.
(() => {
  if (location.pathname.startsWith("/conta") && !document.body.classList.contains("member-account")) return;
  const english = () => document.documentElement.lang === "en";
  const ui = (pt,en) => english() ? en : pt;
  const panel = document.createElement("dialog");
  panel.className = "belle-panel";
  panel.setAttribute("aria-labelledby", "belle-title");
  panel.innerHTML = `
    <div class="belle-top"><div class="belle-avatar" aria-hidden="true">✦</div>
    <div><h2 id="belle-title">Belle</h2><span>Assistente do laboratório</span></div>
    <button type="button" class="belle-close" aria-label="Fechar conversa">×</button></div>
    <div class="belle-scroll"><p class="belle-intro">Em que posso ajudar?</p>
    <div class="suggestions"></div><div class="messages" role="log" aria-label="Conversa com Belle"></div></div>
    <form class="belle-form"><label for="belle-input">Sua pergunta</label>
    <textarea id="belle-input" rows="2" maxlength="1500" placeholder="Pergunte à Belle…" required></textarea>
    <div class="belle-tools"><button class="belle-clear" type="button">Limpar conversa</button>
    <button class="belle-send">Enviar ↑</button></div></form>
    <p class="belle-state" role="status"></p>`;
  const open = document.createElement("button");
  open.type = "button";
  open.className = "belle-launch";
  open.textContent = "✦  Belle";
  open.setAttribute("aria-haspopup", "dialog");
  open.setAttribute("aria-label", "Conversar com Belle");
  document.body.append(open, panel);
  const $ = selector => panel.querySelector(selector);
  const input = $("textarea");
  const status = $(".belle-state");
  const page = document.querySelector('#workspace-navigation [aria-current="page"]')?.textContent || "Início";
  const key = "belle.conversa.v2";
  let history = [];
  let busy = false;

  try {
    const saved = JSON.parse(sessionStorage.getItem(key));
    if (Array.isArray(saved)) history = saved.filter(m => ["user","assistant"].includes(m.role) && typeof m.content === "string").slice(-16);
  } catch { /* Armazenamento opcional. */ }
  function draw() {
    $(".messages").replaceChildren(...history.map(m => {
      const bubble = document.createElement("div");
      bubble.className = "bubble " + m.role;
      const who = document.createElement("strong");
      who.textContent = m.role === "user" ? "Você" : "Belle";
      const text = document.createElement("p");
      text.textContent = m.content;
      bubble.append(who, text);
      return bubble;
    }));
    $(".belle-intro").hidden = $(".suggestions").hidden = history.length > 0;
    try { sessionStorage.setItem(key, JSON.stringify(history.slice(-16))); } catch {}
    $(".belle-scroll").scrollTop = $(".belle-scroll").scrollHeight;
  }
  function controls() {

    $(".belle-send").disabled = busy;
    $(".belle-clear").disabled = busy || !history.length;
  }
  let launcher = open;
  async function openPanel(event) {
    launcher = event?.currentTarget || open;
    panel.showModal();
    draw(); controls();
    input.focus();
    if (!busy) status.textContent = "";
  }
  const backupCase = new URLSearchParams(location.search).get("belle")==="backup" || new URLSearchParams(location.search).get("caso")==="linha18";
  const backupEnglish = english;
  async function ask() {
    const response=await fetch("/api/belle",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({
      en:english(),page:location.pathname,messages:history.slice(-5).map(({role,content})=>({role,content:content.slice(0,1500)}))
    })});
    if(response.status===429)throw Error(ui("Aguarde um minuto e envie novamente.","Wait a minute and send again."));
    if(response.status===401)throw Error(ui("Sua sessão expirou. Entre novamente pela aba Conta.","Your session expired. Sign in again from Account."));
    if(!response.ok)throw Error(ui("Belle está indisponível. Tente enviar novamente mais tarde.","Belle is unavailable. Try sending again later."));
    return (await response.json()).answer;
  }
  open.onclick = openPanel;
  const welcome = document.getElementById("welcome-belle");
  if (welcome) welcome.onclick = openPanel;
  for (const button of document.querySelectorAll("[data-belle-question]")) {
    button.onclick = event => {
      const hasDraft = Boolean(input.value.trim());
      if (!hasDraft) input.value = document.documentElement.lang === "en" ? button.dataset.questionEn : button.dataset.belleQuestion;
      openPanel(event);
      if (!busy && !hasDraft) $(".belle-form").requestSubmit();
    };
  }
  if (new URLSearchParams(location.search).has("belle")) window.addEventListener("DOMContentLoaded", () => {
    if (backupCase) input.value = backupEnglish() ? "What does row 18 in the video prove?" : "O que a linha 18 do vídeo comprova?";
    openPanel();
  }, {once:true});
  $(".belle-close").onclick = () => panel.close();
  panel.addEventListener("close", () => launcher.focus());
  $(".belle-clear").onclick = () => { history = []; draw(); controls(); input.focus(); };
  const prompts = {"Conta":"Como conversar com a Belle?","Perfil de dados":"O que significam tipos mistos no JSONL?",
    "Conferir CSV":"Como conferir meu primeiro CSV?",
    "Investigar":"Como reproduzir a exclusão incompleta?",
    "Evidências":"O que significa uma fonte não verificada?",
    "Guia":"Qual é a diferença entre restaurar e reiniciar?",
    "Início":"Por onde começo no laboratório?"
  };
  for (const prompt of [prompts[page] || ui("Como usar esta página?","How do I use this page?"), "Como funciona a restauração protegida?"]) {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = prompt;
    button.onclick = () => { input.value = button.textContent; $(".belle-form").requestSubmit(); };
    $(".suggestions").append(button);
  }
  $(".belle-form").onsubmit = async event => {
    event.preventDefault();
    const question = input.value.trim();
    if (!question || busy) return;
    history.push({role:"user",content:question});
    input.value = "";
    busy = true;
    draw(); controls();
    status.textContent = "Belle está escrevendo. A primeira resposta pode demorar…";
    try {
      const answer = await ask();
      history.push({role:"assistant", content:answer});
      status.textContent = "";
    } catch (error) {
      history.pop();
      input.value = question;
      status.textContent = error.message || ui("Falha de conexão. Tente novamente.","Connection failed. Try again.");
    } finally { busy = false; history = history.slice(-16); draw(); controls(); }
  };
  input.onkeydown = event => {
    if (event.key === "Enter" && !event.shiftKey && !event.isComposing) {
      event.preventDefault();
      $(".belle-form").requestSubmit();
    }
  };
})();
