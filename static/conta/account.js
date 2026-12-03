import {openSettings, closeSettings} from "./settings.js";
import * as auth from "./identity-sdk.js";
const $ = id => document.getElementById(id);
const t = (pt,en) => document.documentElement.lang === "en" ? en : pt;
const params = new URLSearchParams(location.search);
let next = "/";
try {
  const target = new URL(params.get("next") || "/", location.origin);
  if (target.origin === location.origin && /^\/(?:index\.html)?$|^\/(?:oficina|conferir|investigar|evidencias|guia|administrador)(?:\/(?:index\.html)?)?$/.test(target.pathname)) next = target.pathname + target.search;
} catch {}
const requestedAccountTab=["#perfil","#arquivos","#seguranca","#administrador"].includes(location.hash) && !params.has("next");
const afterLogin=requestedAccountTab?"/conta/"+location.hash:next;
$("continue").href = next;
let mode = "login", invite, busy = false, openSignup = false, googleEnabled = false;
function show(view) {
  mode = view;
  const member = view === "member", reset = view === "reset", recover = view === "recover";
  const create = view === "signup";
  $("form-title").textContent = member ? t("Sua conta","Your account") : reset ? t("Definir nova senha","Set a new password") : recover ? t("Recuperar senha","Reset password") : create ? t("Crie sua conta","Create your account") : t("Entrar na plataforma","Sign in to the platform");
  $("modes").hidden = member || reset;
  $("credentials").hidden = member;
  $("google-signin").hidden = !googleEnabled || !(view === "login" || create);
  $("email-row").hidden = $("email").disabled = reset;
  $("password-row").hidden = $("password").disabled = recover;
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
  const callback=new URL("/conta/",location.origin);
  callback.searchParams.set("next",next);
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
      if (await auth.getUser()) location.replace(afterLogin);
      else {show("login"); $("account-status").textContent = t("Confira seu e-mail para confirmar o cadastro.","Check your email to confirm your account.");}
    } else {
      if (mode === "reset") {
        if (invite) await auth.acceptInvite(invite,password);
        else await auth.updateUser({password});
      } else await auth.login(email,password);
      location.replace(afterLogin);
    }
  } catch (error) {
    $("account-status").textContent = mode === "login" ? t("Confira seu e-mail e senha e tente novamente.","Check your email and password and try again.") : t("Não foi possível concluir. Confira os dados e tente novamente.","Could not complete the request. Check the details and try again.");
  } finally {busy = $("fields").disabled = false;}
};
async function initialize() {
  try {
    const settings = await auth.getSettings();
    openSignup = !settings.disableSignup;
    googleEnabled = settings.providers?.google===true;
    document.querySelector("#google-signin span").textContent=t("Continuar com Google","Continue with Google");
    let callback;
    try {callback = await auth.handleAuthCallback();} catch {
      show("login"); $("fields").disabled=false;
      $("account-status").textContent=t("O link expirou. Solicite outro para continuar.","This link expired. Request a new one to continue."); return;
    }
    if (callback?.type === "recovery" || callback?.type === "invite") {
      invite = callback.token; show("reset");
    } else {
      let user=await auth.getUser();
      if(!user){await auth.refreshSession();user=await auth.getUser();}
      show(user ? "member" : "login");
      if(!user && next.startsWith("/administrador"))$("account-status").textContent=t("Entre com a conta do proprietário para abrir o painel.","Sign in with the owner account to open the dashboard.");
      if(user){
        $("account-status").textContent=user.email;
        await openSettings(user,next,params.has("next") || Boolean(callback));
      }
    }
    $("fields").disabled = false;
  } catch {
    $("account-status").textContent = t("Serviço de contas indisponível. Recarregue para tentar novamente.","Account service unavailable. Reload to try again.");
  }
}
initialize();