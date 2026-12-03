import {readFileSync, writeFileSync} from "node:fs";
import {workspaceShell} from "../workspace-shell.mjs";

const marker = /<!-- workspace:start -->[\s\S]*?<!-- workspace:end -->/;
for (const screen of ["painel","oficina","conferir","investigar","evidencias","guia","noticias","assinar","administrador"]) {
  const path = new URL("../dist/"+screen+"/index.html", import.meta.url);
  const html = readFileSync(path,"utf8");
  if (!marker.test(html)) throw Error("Missing shell marker: "+screen);
  const result = html.replace(marker, "<!-- workspace:start -->"+workspaceShell(screen)+"<!-- workspace:end -->");
  if (result.replaceAll("\r\n","\n") === html.replaceAll("\r\n","\n")) continue;
  if (process.argv.includes("--check")) throw Error("Outdated shell: "+screen);
  writeFileSync(path,result);
}
