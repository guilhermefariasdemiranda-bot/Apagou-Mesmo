const el=id=>document.getElementById(id);
const t=(pt,en)=>document.documentElement.lang==="en"?en:pt;
async function loadPayment(){
  el("payment").hidden=true;el("retry").hidden=true;
  el("notice").textContent=t("Carregando pagamento…","Loading payment…");
  try{
    const response=await fetch("/api/workspace?action=monthly-pix",{cache:"no-store"});
    if(response.status===401){
      location.replace("/conta/?next=%2Fassinar%2F");return;
    }
    if(response.status===404){
      el("notice").textContent=t("O recebimento por Pix está desativado.","Pix payments are currently disabled.");return;
    }
    if(!response.ok)throw Error();
    const {code,image}=await response.json();
    el("qr").src=image;el("code").value=code;
    el("notice").textContent="";el("payment").hidden=false;
  }catch{
    el("notice").textContent=t("Não foi possível carregar o Pix.","Could not load the Pix payment.");
    el("retry").hidden=false;
  }
}
el("copy").onclick=async()=>{
  try{
    await navigator.clipboard.writeText(el("code").value);
    el("notice").textContent=t("Código Pix copiado.","Pix code copied.");
  }catch{
    el("code").focus();el("code").select();
    el("notice").textContent=t("Código selecionado. Use a opção Copiar do navegador.","Code selected. Use your browser’s Copy option.");
  }
};
el("retry").onclick=loadPayment;
window.addEventListener("pageshow",e=>{if(e.persisted)loadPayment();});
loadPayment();
