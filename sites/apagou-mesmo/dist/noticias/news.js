const $=id=>document.getElementById(id);
const t=(pt,en)=>document.documentElement.lang==="en"?en:pt;
const labels={all:t("Destaques","Highlights"),tech:"Tech",data:t("Dados","Data"),software:"Software"};
const date=value=>new Intl.DateTimeFormat(document.documentElement.lang,{dateStyle:"medium"}).format(value);
let edition=[],filter="all";
let portuguese=false;
try{portuguese=localStorage.getItem("news.portuguese")==="yes";}catch{}
const translation=document.querySelector("#translate-edition");
translation.checked=portuguese;
translation.onchange=()=>{
  portuguese=translation.checked;
  try{localStorage.setItem("news.portuguese",portuguese?"yes":"no");}catch{}
  render();
};
function illustration(item){
  const title=item.title.toLowerCase();
  if(/space|orbit|moon|nasa|planet|satellite/.test(title))return "space";
  if(/model|\bai\b|neural|gemini|learning|agent/.test(title))return "ai";
  return item.category;
}
function render(){
  const feeds=edition.filter(f=>filter==="all"||f.category===filter);
  // Show one headline per desk before filling the rest by publication time.
  const groups=feeds.map(f=>f.items.map(item=>({...item,source:f.name,category:f.category})).sort((a,b)=>b.at-a.at));
  const newest=(a,b)=>b.at-a.at;
  const articles=[...groups.map(g=>g[0]).filter(Boolean).sort(newest),...groups.flatMap(g=>g.slice(1)).sort(newest)];
  const seen=new Set(),cards=[];
  for(const item of articles){
    if(seen.has(item.link))continue;seen.add(item.link);
    const card=document.createElement("article"),meta=document.createElement("p"),h=document.createElement("h2"),a=document.createElement("a"),by=document.createElement("small");
    meta.textContent=labels[item.category]+" / "+date(item.at);
    const picture=document.createElement("img"),copy=document.createElement("div");
    picture.className="news-image";picture.alt="";picture.width=800;picture.height=400;
    picture.loading=cards.length?"lazy":"eager";picture.referrerPolicy="no-referrer";
    const fallback="/noticias/images/"+illustration(item)+".webp";
    picture.onerror=()=>{picture.onerror=null;picture.src=fallback;};
    picture.src=item.image||fallback;
    a.href=item.link;a.target="_blank";a.rel="noopener noreferrer";a.textContent=portuguese&&item.pt?item.pt:item.title;a.lang=portuguese&&item.pt?"pt-BR":"en";
    h.append(a);by.textContent=item.source+" ↗";copy.append(meta,h,by);
    if(portuguese){
      const translated=new URL("https://translate.google.com/translate");
      translated.search=new URLSearchParams({sl:"auto",tl:"pt",u:item.link});
      const full=document.createElement("a");full.className="news-translate";full.href=translated.href;full.target="_blank";full.rel="noopener noreferrer";
      full.textContent=t("Ler em português ↗","Read in Portuguese ↗");copy.append(full);
    }
    card.append(picture,copy);cards.push(card);
  }
  $("stories").replaceChildren(...cards);
  if(!cards.length)$("stories").textContent=t("Nenhuma manchete disponível nesta seção.","No headlines available in this section.");
  for(const b of $("filters").children)b.setAttribute("aria-pressed",String(b.dataset.filter===filter));
}
for(const [key,label] of Object.entries(labels)){
  const button=document.createElement("button");button.type="button";button.dataset.filter=key;button.textContent=label;
  button.onclick=()=>{filter=key;render();};$("filters").append(button);
}
async function load(){
  try{
    const r=await fetch("/api/workspace?action=news",{cache:"no-store"});
    if(!r.ok)throw Error();
    edition=(await r.json()).feeds;
    if(!edition.length)throw Error();
    const oldest=Math.min(...edition.map(f=>f.checked));
    $("edition-date").textContent=t("Edição diária · Última consulta por fonte: ","Daily edition · Last source checks: ")+
      [...new Set(edition.map(f=>date(f.checked)))].join(" / ")+(Date.now()-oldest>36*3600000?t(" · Algumas fontes estão desatualizadas."," · Some sources are out of date."):"");
    render();
  }catch{
    $("edition-date").textContent=t("Edição indisponível no momento. ","Edition temporarily unavailable. ");
    const b=document.createElement("button");b.textContent=t("Tentar novamente","Retry");b.onclick=load;$("edition-date").append(b);
  }
}
const exchanges=[
  {name:"Brasil · B3",symbols:[{name:"BMFBOVESPA:TOTS3",displayName:"TOTVS"},{name:"BMFBOVESPA:LWSA3",displayName:"LWSA"}]},
  {name:t("Exterior","Global"),symbols:[{name:"NASDAQ:MSFT",displayName:"Microsoft"},{name:"NASDAQ:NVDA",displayName:"NVIDIA"},{name:"NASDAQ:ASML",displayName:"ASML"}]}
];
function market(){
  const theme=document.documentElement.dataset.theme||"light";
  if($("quotes").dataset.theme===theme)return;
  const frame=document.createElement("iframe");
  frame.title=t("Cotações de empresas de tecnologia","Technology stock quotes");
  const options={symbolsGroups:exchanges.map(g=>({name:g.name,symbols:g.symbols})),colorTheme:theme,width:"100%",height:350,showSymbolLogo:true};
  frame.src="https://www.tradingview-widget.com/embed-widget/market-quotes/?locale="+(document.documentElement.lang==="en"?"en":"br")+"#"+encodeURIComponent(JSON.stringify(options));
  $("quotes").replaceChildren(frame);$("quotes").dataset.theme=theme;
  $("market-links").replaceChildren(document.createTextNode(t("Consultar na TradingView: ","View on TradingView: ")));
  for(const symbol of exchanges.flatMap(g=>g.symbols)){
    const a=document.createElement("a");a.textContent=symbol.displayName;a.target="_blank";a.rel="noopener noreferrer";a.href="https://www.tradingview.com/symbols/"+symbol.name.replace(":","-")+"/";$("market-links").append(a," ");
  }
}
function section(){
  const finance=location.hash==="#financas";
  $("markets").hidden=!finance;$("feed").hidden=finance;
  for(const a of document.querySelectorAll(".edition-nav a"))a.setAttribute("aria-current",a.hash===(finance?"#financas":"#noticias")?"page":"false");
  if(finance)market();
}
new MutationObserver(()=>{if(!$("markets").hidden)market();}).observe(document.documentElement,{attributes:true,attributeFilter:["data-theme"]});
window.addEventListener("hashchange",section);section();load();
