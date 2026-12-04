import {member,limit} from "./auth.mjs";

const pages = {
  "/": "Início, ferramentas e demonstração do backup",
  "/oficina/": "Perfil de dados, JSON e JSONL: tipos mistos, nulos e chaves ausentes",
  "/conferir/": "Conferir CSV: compare as colunas de ID do lote e da lista de exclusão, depois exporte as linhas liberadas",
  "/investigar/": "Investigar: simular exclusão e restauração em SQLite, CSV e JSON",
  "/evidencias/": "Evidências: comparar leituras antes e depois de uma operação",
  "/noticias/": "Notícias: edição diária, filtros, tradução de manchetes e aba Finanças",
  "/conta/": "Conta: perfil, arquivos, senha, plano, cupons e sair",
  "/assinar/": "Minha assinatura e renovação mensal por Mercado Pago quando habilitada, R$ 19,90; mesmas ferramentas do Gratuito com diferenças de cota",
  "/guia/": "Guia de campo"
};
export async function chat(request, env) {
  const reply=(value,status=200)=>Response.json(value,{status,headers:{"Cache-Control":"private, no-store"}});
  if(request.method!=="POST")return reply({},405);
  if(request.headers.get("origin")!==new URL(request.url).origin)return reply({},403);
  const user=await member(request,env.ACCOUNTS);
  if(!user)return reply({},401);
  const data=await request.json().catch(()=>null);
  const messages=data?.messages;
  if(!Array.isArray(messages)||!messages.length||messages.length>5||messages.at(-1)?.role!=="user"||
    messages.some(m=>!m||!["assistant","user"].includes(m.role)||typeof m.content!=="string"||!m.content.trim()||m.content.length>1500))return reply({},400);
  if(!await limit(env.ACCOUNTS,"belle:"+user.id,8,60))return reply({error:"minute"},429);
  const system="Você é Belle, assistente do Apagou Mesmo?. Responda perguntas gerais e da plataforma com clareza. Use "+(data.en?"inglês":"português brasileiro")+" salvo pedido em contrário. Você vê apenas as mensagens e o nome da página. Não tem acesso a arquivos, contas ou notícias em tempo real. Ferramentas: "+Object.values(pages).join("; ")+". No exemplo fictício do vídeo P-001 reaparece na linha 18 do CSV restaurado. Página atual: "+(Object.hasOwn(pages,data.page)?pages[data.page]:"Apagou Mesmo?");
  try{
    const result=await env.AI.run("@cf/meta/llama-3.1-8b-instruct-fp8-fast",{messages:[{role:"system",content:system},...messages.map(({role,content})=>({role,content}))],max_tokens:450});
    const value = result?.response;
    const answer = typeof value === "string" ? value.trim() : value == null ? "" : JSON.stringify(value);
    if(!answer)return reply({},503);
    return reply({answer});
  }catch{return reply({error:"unavailable"},503);}
}
