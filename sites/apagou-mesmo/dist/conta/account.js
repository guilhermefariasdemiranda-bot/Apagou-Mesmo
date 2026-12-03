import {openSettings, closeSettings} from "./settings.js";
import * as auth from "./client.js?v=4";
const $ = id => document.getElementById(id);
const t = (pt,en) => document.documentElement.lang === "en" ? en : pt;
const params = new URLSearchParams(location.search);
let next = "/painel/";
try {
  const target = new URL(params.get("next") || "/painel/", location.origin);
  if (target.origin === location.origin && /^\/(?:index\.html)?$|^\/(?:painel|oficina|conferir|assinar|noticias|investigar|evidencias|guia|administrador)(?:\/(?:index\.html)?)?$/.test(target.pathname)) next = target.pathname + target.search;
} catch {}
const requestedAccountTab=["#perfil","#arquivos","#cupons","#seguranca","#administrador"].includes(location.hash) && !params.has("next");
const stayInAccount=!params.has("next");
const afterLogin=stayInAccount?"/conta/"+(requestedAccountTab?location.hash:""):next;
$("continue").href = next;
let mode = "login", invite, busy = false, openSignup = false, googleEnabled = false, nativeGoogle = false;
function show(view) {
  document.body.classList.remove("checking-session");
  mode = view;
  const member = view === "member", reset = view === "reset", recover = view === "recover";
  const create = view === "signup";
  $("form-title").textContent = member ? t("Sua conta","Your account") : reset ? t("Definir nova senha","Set a new password") : recover ? t("Recuperar senha","Reset password") : create ? t("Crie sua conta","Create your account") : t("Entrar na plataforma","Sign in to the platform");
  $("modes").hidden = member || reset;
  $("credentials").hidden = member;
  $("google-signin").hidden = !googleEnabled || !(view === "login" || create);
  $("email-row").hidden = $("email").disabled = reset;
  $("password-row").hidden = $("password").disabled = recover || create;
  $("password").autocomplete = create || reset ? "new-password" : "current-password";
  $("password").minLength = create || reset ? 8 : 1;
  $("reveal").setAttribute("aria-pressed","false");
  $("reveal").textContent = t("Mostrar","Show");
  $("password").type = "password";
  $("password").value = "";
  $("signup").hidden = !openSignup;
  $("signup").setAttribute("aria-pressed",String(create));
  $("login").setAttribute("aria-pressed",String(view === "login"));
  $("submit").textContent = reset ? t("Salvar senha →","Save password →") : recover ? t("Enviar link →","Send link →") : create ? t("Criar conta →","Create account →") : t("Entrar →","Sign in →");
  $("recover").hidden = view !== "login";
  $("continue").hidden = $("logout").hidden = !member;
  if(!member)closeSettings();
  $("account-status").textContent = "";
}
$("google-signin").onclick=()=>{
  if(nativeGoogle){location.assign("/api/account/google?next="+encodeURIComponent(stayInAccount?"/conta/":next));return;}
  const callback=new URL("/conta/",location.origin);
  if(!stayInAccount)callback.searchParams.set("next",next);
  const authorize=new URL("/.netlify/identity/authorize",location.origin);
  authorize.searchParams.set("provider","google");authorize.searchParams.set("redirect_to",callback.href);
  location.assign(authorize.href);
};
$("login").onclick = () => {if (!busy) show("login");};
$("signup").onclick = () => {if (!busy) show("signup");};
$("recover").onclick = () => {if (!busy) {show("recover"); $("email").focus();}};
$("reveal").onclick = () => {
  const visible = $("password").type === "password";
  $("password").type = visible ? "text" : "password";
  $("reveal").textContent = visible ? t("Ocultar","Hide") : t("Mostrar","Show");
  $("reveal").setAttribute("aria-pressed",String(visible));
};
$("credentials").onsubmit = async event => {
  event.preventDefault();
  if (busy) return;
  busy = $("fields").disabled = true;
  const email = $("email").value.trim(), password = $("password").value;
  $("account-status").textContent = t("Aguarde…","Please wait…");
  try {
    if (mode === "recover") {
      await auth.requestPasswordRecovery(email);
      show("login");
      $("account-status").textContent = t("Se houver uma conta, você receberá um link por e-mail.","If you have an account, a reset link will arrive by email.");
    } else if (mode === "signup") {
      await auth.signup(email,password);
      const user=await auth.getUser();
      if (user) await enterAccount(user,afterLogin,!stayInAccount);
      else {show("login"); $("account-status").textContent = t("Confira seu e-mail para confirmar o cadastro.","Check your email to confirm your account.");}
    } else {
      if (mode === "reset") {
        if (invite) await auth.acceptInvite(invite,password);
        else await auth.updateUser({password});
      } else await auth.login(email,password);
      const user=await auth.getUser();
      if (!user) throw Error("session");
      await enterAccount(user,mode==="reset" && !requestedAccountTab?next:afterLogin,!stayInAccount || mode==="reset");
    }
  } catch (error) {
    $("account-status").textContent = mode === "login" ? t("Confira seu e-mail e senha e tente novamente.","Check your email and password and try again.") : t("Não foi possível concluir. Confira os dados e tente novamente.","Could not complete the request. Check the details and try again.");
  } finally {busy = $("fields").disabled = false;}
};
async function showLogin(){
  show("login");
  $("fields").disabled=false;
  try {
    const settings=await auth.getSettings();
    openSignup=!settings.disableSignup;
    googleEnabled=settings.providers?.google===true;
    nativeGoogle=settings.nativeGoogle===true;
    $("signup").hidden=!openSignup;
    $("google-signin").hidden=!googleEnabled || !["login","signup"].includes(mode);
  } catch { /* Email sign-in remains available. */ }
}
async function enterAccount(user,destination,forward,access){
  if(!document.body.dataset.accountSession){location.replace(forward?destination:"/conta/"+location.hash);return;}
  show("member");
  $("continue").hidden=true;
  $("account-status").textContent=user.email;
  try {
    await openSettings(user,destination,forward,access);
  } catch(error){
    if(error.status===401){
      await showLogin();
      $("account-status").textContent=t("Sua sessão expirou. Entre novamente.","Your session expired. Sign in again.");
      return;
    }
    $("account-status").textContent=t("Não foi possível verificar a sessão. Recarregue para tentar novamente.","Session verification failed. Reload to retry.");
  }
}
async function initialize(){
  try{
    let callback;
    try{callback=await auth.handleAuthCallback();}catch(error){
      const user=await auth.getUser();
      if(user){await enterAccount(user,next,params.has("next"));return;}
      if(error.status && error.status!==401 && error.status!==400)throw error;
      await showLogin();
      $("account-status").textContent=t("O link expirou. Solicite outro para continuar.","This link expired. Request a new link.");
      return;
    }
    if(callback?.type==="recovery" || callback?.type==="invite"){
      invite=callback.token;show("reset");$("fields").disabled=false;return;
    }
    const session=document.body.dataset.accountSession;
    if(session && !callback){
      let snapshot;
      try{snapshot=JSON.parse(session);}catch{}
      if(snapshot?.user?.id){
        await enterAccount(snapshot.user,next,params.has("next"),snapshot.access);
        return;
      }
    }
    let user=await auth.getUser();
    if(!user && await auth.refreshSession())user=await auth.getUser();
    if(user){await enterAccount(user,next,params.has("next"));return;}
    await showLogin();
    if(next.startsWith("/administrador"))$("account-status").textContent=t("Entre com a conta do proprietário para abrir o painel.","Sign in with the owner account to open the dashboard.");
  }catch{
    $("account-status").textContent=t("Não foi possível carregar sua conta. ","Could not load your account. ");
    const retry=document.createElement("button");
    retry.type="button";retry.textContent=t("Tentar novamente","Try again");
    retry.onclick=()=>location.reload();$("account-status").append(retry);
  }
}
initialize();
