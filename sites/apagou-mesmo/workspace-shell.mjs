const groups = [
  ["Área de trabalho", [["painel","Visão geral","M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z"]]],
  ["Ferramentas", [
    ["conferir","Conferir CSV","M3 4h18v16H3z M3 9h18 M8 13l3 3 5-5"],
    ["oficina","Perfil de dados","M4 20V9 M11 20V3 M18 20v-8"],
    ["investigar","Investigar","M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0z M15 15l6 6"],
    ["evidencias","Evidências","M5 3h10l4 4v14H5z M8 11h8 M8 15h8"]
  ]],
  ["Biblioteca", [
    ["guia","Guia","M3 5q5-3 9 1 5-4 9-1v14q-4-2-9 1-5-3-9-1z M12 6v14"],
    ["noticias","Notícias","M3 5h18v14H3z M6 9h5v5H6z M14 9h4 M14 13h4"]
  ]],
  ["Conta", [
    ["conta","Meu perfil","M15 8a3 3 0 1 1-6 0 3 3 0 1 1 6 0z M4 20q1-9 8-9t8 9"],
    ["assinar","Minha assinatura","M3 5h18v14H3z M3 10h18 M6 15h4"]
  ]]
];

export function workspaceShell(screen) {
  const navigation = groups.map(([group, links]) => {
    const items = links.map(([slug, label, icon]) => {
      const current = slug === screen ? ' aria-current="page"' : '';
      return `<a href="/${slug}/"${current}><svg aria-hidden="true" viewBox="0 0 24 24"><path d="${icon}"/></svg>${label}</a>`;
    });
    return `<small>${group}</small>${items.join("")}`;
  });
  return `<header><div class="wrap bar"><a class="brand" href="/"><img class="brand-icon" src="/brand.svg" width="39" height="39" alt=""> Apagou Mesmo?</a><button type="button" id="shell-menu" aria-controls="workspace-navigation" aria-expanded="false">Menu</button><a class="shell-link" href="/">Ver site ↗</a></div></header>
<nav class="sidenav" id="workspace-navigation" aria-label="Navegação da plataforma">${navigation.join("\n")}</nav>`;
}
