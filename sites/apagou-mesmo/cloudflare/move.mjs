const oldSite = "https://apagoumesmo.netlify.app";
const headers = {"Cache-Control":"private, no-store","Referrer-Policy":"no-referrer","X-Content-Type-Options":"nosniff"};
const escape = value => value.replaceAll("&","&amp;").replaceAll('"',"&quot;").replaceAll("<","&lt;").replaceAll(">","&gt;");

export async function move(request, env, auth, member) {
  const url = new URL(request.url);
  const start = url.pathname === "/api/account/move";
  if (request.method !== "POST" || request.headers.get("Origin") !== (start ? oldSite : url.origin) ||
      !request.headers.get("Content-Type")?.startsWith("application/x-www-form-urlencoded")) {
    return new Response(null,{status:403,headers});
  }
  const raw = await request.text();
  if (raw.length > 12000) return new Response(null,{status:413,headers});
  const fields = new URLSearchParams(raw);
  const token = fields.get("token") || "";
  const dest = fields.get("destination") || "/conta/";
  const target = new URL("/conta/",url);
  // Accept local application routes only, including account sections and gated tool links.
  if (/^\/(?:index\.html|(?:conta|conhecer|oficina|investigar|conferir|evidencias|guia|administrador)(?:\/(?:index\.html)?)?)?(?:[?#][^\\\r\n]*)?$/.test(dest)) {
    target.href = new URL(dest,url).href;
  }
  const redirect = cookie => new Response(null,{status:303,headers:{...headers,Location:target.href,...(cookie ? {"Set-Cookie":cookie} : {})}});
  if (!/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(token)) return redirect();
  if (start) {
    // Commit a document on the new origin first so the final request includes its Lax session cookie.
    const nonce = crypto.randomUUID();
    const html = `<!doctype html><html lang="pt-BR"><meta charset="utf-8"><title>Abrindo sua conta</title><form method="post" action="/api/account/finish-move"><input type="hidden" name="token" value="${token}"><input type="hidden" name="destination" value="${escape(target.pathname+target.search+target.hash)}"><button>Continuar para o site</button></form><script nonce="${nonce}">document.forms[0].submit()</script></html>`;
    return new Response(html,{headers:{...headers,"Referrer-Policy":"same-origin","Content-Type":"text/html; charset=utf-8","Content-Security-Policy":`default-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'; script-src 'nonce-${nonce}'`}});
  }
  if (await member(request,env.ACCOUNTS)) return redirect();
  const result = await auth(new Request(new URL("/api/account/exchange",url),{
    method:"POST",headers:{Origin:url.origin,"Content-Type":"application/json","CF-Connecting-IP":request.headers.get("CF-Connecting-IP") || "unknown"},
    body:JSON.stringify({token})
  }),env);
  if (result.ok || result.status === 401) return redirect(result.headers.get("Set-Cookie"));
  return new Response("Não foi possível verificar sua sessão. Atualize para tentar novamente.",{status:result.status,headers});
}
