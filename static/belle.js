// A conversa pertence à aba. O backend recebe apenas as últimas mensagens.
(() => {
  const panel = document.createElement("dialog");
  panel.className = "belle-panel";
  panel.setAttribute("aria-labelledby", "belle-title");
  panel.innerHTML = `
    <div class="belle-top"><div class="belle-avatar" aria-hidden="true">✦</div>
    <div><h2 id="belle-title">Belle</h2><span>Assistente do laboratório</span></div>
    <button type="button" class="belle-close" aria-label="Fechar conversa">×</button></div>
    <label class="belle-mode">Modo<select id="belle-mode"><option value="guide">Consulta ao guia</option><option value="ai">IA na nuvem · Puter</option></select></label><button type="button" class="cloud-connect" hidden>Conectar conta Puter</button><div class="belle-scroll"><p class="belle-intro">Em que posso ajudar?</p>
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
  const page = document.querySelector('header [aria-current="page"]')?.textContent || "Início";
  const guideLink = document.createElement("a");
  const guideSections = {"Conta":"belle","Perfil de dados":"perfil","Início":"primeira", "Conferir CSV":"conferencia", "Investigar":"operacoes", "Evidências":"leituras", "Guia":"objetivo"};
  guideLink.href = "/guia/#" + guideSections[page];
  guideLink.textContent = "Consultar o guia desta página ↗";
  guideLink.className = "belle-guide";
  $(".belle-form").prepend(guideLink);
  const key = "belle.conversa.v1";
  let history = [];
  let busy = false;
  let installed = false;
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
    $("#belle-mode").disabled = busy;
    $(".belle-send").disabled = !installed || busy;
    $(".belle-clear").disabled = busy || !history.length;
  }
  let launcher = open;
  async function openPanel(event) {
    launcher = event?.currentTarget || open;
    panel.showModal();
    draw(); controls();
    input.focus();
    if (busy) return;
    installed = $("#belle-mode").value !== "ai" || !!window.puter?.auth.isSignedIn();
    status.textContent = modeText();
    controls();
  }
  function modeText() {
    return $("#belle-mode").value === "ai" ? "Puter recebe suas mensagens recentes. O uso segue as cotas e preços da sua conta." : "Consulta ao guia da plataforma.";
  }
  let sdk;
  function loadCloud() {
    if (window.puter) return Promise.resolve(window.puter);
    if (!sdk) sdk=new Promise((resolve,reject)=>{
      const script=document.createElement("script");
      script.src="https://js.puter.com/v2/";
      script.onload=()=>resolve(window.puter);
      script.onerror=()=>{script.remove();sdk=null;reject(Error("Provedor indisponível."));};
      document.head.append(script);
    });
    return sdk;
  }
  $("#belle-mode").onchange = async () => {
    const cloud=$("#belle-mode").value === "ai";
    $(".cloud-connect").hidden=true;
    installed=!cloud;
    status.textContent=modeText();
    controls();
    if (!cloud) return;
    try {
      const provider=await loadCloud();
      if ($("#belle-mode").value !== "ai") return;
      installed=provider.auth.isSignedIn();
      $(".cloud-connect").hidden=installed;
    } catch {status.textContent="Provedor indisponível. Use a consulta ao guia.";}
    controls();
  };
  $(".cloud-connect").onclick=async()=>{
    try {
      await window.puter.auth.signIn();
      installed=window.puter.auth.isSignedIn();
      $(".cloud-connect").hidden=installed;
      status.textContent=modeText();
    } catch {status.textContent="Conexão cancelada. A consulta ao guia continua disponível.";}
    controls();
  };
  async function guideAnswer(question) {
    const response=await fetch(document.documentElement.lang === "en" ? "/guide-en.html" : "/guia/");
    if (!response.ok) throw Error("O guia está indisponível.");
    const doc=new DOMParser().parseFromString(await response.text(),"text/html");
    const normalize = text => text.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"");
    const ignored=new Set(["como","para","qual","quais","uma","que","dos","das","por","com","meu","pelo","funciona","belle","what","how","the","does","and","can","with","about"]);
    const words=normalize(question).match(/[a-z0-9]+/g)?.filter(w=>w.length>2 && !ignored.has(w)) || [];
    const results=Array.from(doc.querySelectorAll("article p,article li,article dd")).map(item=>{
      const title=item.closest("details")?.querySelector("summary")?.textContent || (item.tagName==="DD" ? item.previousElementSibling?.textContent : "");
      const body=item.textContent.trim();
      const score=words.reduce((n,w)=>n+(normalize(body).split(/[^a-z0-9]+/).includes(w)?1:0)+(normalize(title || "").split(/[^a-z0-9]+/).includes(w)?2:0),0);
      return {body,score};
    }).sort((a,b)=>b.score-a.score);
    return results[0]?.score ? (document.documentElement.lang === "en" ? "From the guide: " : "Do guia: ")+results[0].body : "Não encontrei esse assunto no guia. Selecione IA na nuvem acima para fazer uma pergunta livre.";
  }
  async function cloudAnswer() {
    const language=document.documentElement.lang === "en" ? "English" : "Português brasileiro";
    const messages=[{role:"system",content:"You are Belle, assistant for Apagou Mesmo?. Reply briefly in "+language+". Data profile inspects first-level field types, missing keys and nulls in JSON or JSONL locally. CSV check compares two CSV ID columns and blocks excluded IDs. Investigate demonstrates incomplete deletion, naive and protected restore across SQLite, CSV and JSON. Evidence compares historical reads. You cannot access files or perform actions. Current page: "+page+"."},...history.slice(-5).map(m=>({...m,content:m.content.slice(0,1500)}))];
    const result=await window.puter.ai.chat(messages);
    const content=result?.message?.content;
    const text=Array.isArray(content)?content.map(part=>part.text || "").join(""):content;
    if (typeof text !== "string" || !text.trim()) throw Error("O provedor não retornou texto.");
    return text;
  }
  open.onclick = openPanel;
  const welcome = document.getElementById("welcome-belle");
  if (welcome) welcome.onclick = openPanel;
  for (const button of document.querySelectorAll("[data-belle-question]")) {
    button.onclick = event => {
      if (!input.value.trim()) input.value = document.documentElement.lang === "en" ? button.dataset.questionEn : button.dataset.belleQuestion;
      openPanel(event);
    };
  }
  if (new URLSearchParams(location.search).has("belle")) openPanel();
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
  for (const prompt of [prompts[page], "Como funciona a restauração protegida?"]) {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = prompt;
    button.onclick = () => { input.value = button.textContent; input.focus(); };
    $(".suggestions").append(button);
  }
  $(".belle-form").onsubmit = async event => {
    event.preventDefault();
    const question = input.value.trim();
    if (!question || busy || !installed) return;
    history.push({role:"user",content:question});
    input.value = "";
    busy = true;
    draw(); controls();
    status.textContent = "Belle está escrevendo. A primeira resposta pode demorar…";
    try {
      const ai = $("#belle-mode").value === "ai";
      const navigation = question.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase();
      const asksForCsvPage = /\b(onde|qual (pagina|tela)|em que (pagina|tela))\b/.test(navigation) && /\b(csv|lote)\b/.test(navigation) && /\b(conferir|conferenc[a-z]*|comparar|verificar)\b/.test(navigation);
      const answer = asksForCsvPage ? "Abra Conferir CSV no menu superior. Escolha o lote e a lista de exclusões, indique a coluna de ID de cada arquivo e clique em Conferir lote." : ai
        ? await cloudAnswer()
        : await guideAnswer(question);
      history.push({role:"assistant", content:answer});
      status.textContent = modeText();
    } catch (error) {
      history.pop();
      input.value = question;
      status.textContent = error.message || "Provedor indisponível. Use a consulta ao guia.";
    } finally { busy = false; history = history.slice(-16); draw(); controls(); }
  };
  input.onkeydown = event => {
    if (event.key === "Enter" && !event.shiftKey && !event.isComposing) {
      event.preventDefault();
      $(".belle-form").requestSubmit();
    }
  };
})();
