// Identity verifies the signed session before the CDN serves any application file.
const publicFiles = new Set([
  "/precos", "/precos/", "/precos/index.html", "/system.css","/system.js","/editorial.css","/workbench-v6.css","/404.html",
  "/", "/index.html", "/platform.css", "/platform.js", "/platform-en.js", "/public-check.js", "/fonts/inter.woff2", "/lab/preflight.py",
  "/vendor/py/pyodide.js", "/vendor/py/pyodide.asm.js", "/vendor/py/pyodide.asm.wasm", "/vendor/py/pyodide-lock.json", "/vendor/py/python_stdlib.zip",
  "/conhecer/backup-pt.mp4", "/conhecer/backup-en.mp4", "/conhecer/backup-pt.jpg", "/conhecer/backup-en.jpg",
  "/media/google-mark.png", "/api/workspace", "/experience.css", "/experience.js", "/media/spot-pt.mp4", "/media/spot-en.mp4", "/media/spot-pt.jpg", "/media/spot-en.jpg", "/conhecer", "/conhecer/", "/conhecer/index.html", "/conhecer/tour.js", "/conhecer/tour.css",
  "/conta/", "/conta", "/conta/index.html", "/conta/account.js", "/conta/settings.js","/conta/client.js", "/conta/signout.js", "/conta/settings.css", "/conta/identity-sdk.js", "/conta/flow.js",
  "/glass.css", "/media/current.webp", "/brand.svg", "/theme.js", "/theme.css", "/brand.css", "/style.css", "/studio.css",
  "/pages.css", "/fonts/geist.ttf", "/language.js", "/favicon.ico"
]);
const privateHeaders = {"Cache-Control":"private, no-store", "Netlify-CDN-Cache-Control":"no-store", "Vary":"Cookie"};

export default async function session(request, context) {
  const url = new URL(request.url);
  if (publicFiles.has(url.pathname) || url.pathname.startsWith("/.netlify/identity/")) return;
  const token = context.cookies.get(context.cookieName || "nf_jwt");
  let access;
  if(token){
    try{
      const answer=context.access ? await context.access() : await fetch(new URL("/api/workspace?action=access",context.accountOrigin || url.origin),{headers:{Accept:"application/json",Cookie:request.headers.get("cookie") || ""},redirect:"manual",cache:"no-store"});
      if(answer.ok){if(!answer.headers.get("content-type")?.includes("application/json"))return new Response("Resposta de sessão inválida.",{status:503,headers:privateHeaders});access=await answer.json();}
      else if(answer.status!==401)return new Response("Serviço temporariamente indisponível.",{status:503,headers:privateHeaders});
    }catch{return new Response("Falha ao consultar a sessão.",{status:503,headers:privateHeaders});}
  }
  if(access && !access.locked){
    if(/^\/administrador(?:\/|$)/.test(url.pathname)){
      if(!access.owner)return new Response(null,{status:403,headers:privateHeaders});
      if(/^\/administrador(?:\/(?:index\.html)?)?$/.test(url.pathname))return new Response(null,{status:302,headers:{...privateHeaders,Location:"/conta/#administrador"}});
    }
    const response = await context.next();
    const protectedResponse = new Response(response.body, response);
    for (const [key,value] of Object.entries(privateHeaders)) protectedResponse.headers.set(key,value);
    return protectedResponse;
  }
  const page = /^\/(?:index\.html)?$|^\/(?:painel|oficina|guia|assinar|noticias|investigar|conferir|evidencias|administrador)(?:\/(?:index\.html)?)?$/.test(url.pathname);
  if (page) {
    const login = new URL("/conta/", url.origin);
    login.searchParams.set("next", url.pathname + url.search);
    return new Response(null, {status:302, headers:{...privateHeaders,Location:login.href}});
  }
  return new Response("Login necessário.", {status:401, headers:privateHeaders});
}

export const config = {path:"/*"};
