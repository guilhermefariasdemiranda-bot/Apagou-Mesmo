# Verificação da plataforma por rota

O site publicado usa as páginas de sites/apagou-mesmo/dist. Todas carregam system.css. O workspace autenticado usa system.js para navegação lateral no desktop e menu recolhido no celular. A área administrativa é um fragmento protegido carregado dentro de Conta. O laboratório Python e a pasta static da raiz são a versão independente local e não são uma segunda implantação do SaaS.

| Página | Rota | Arquivos da interface (relativos a dist) | Redesign e verificação | Pendência |
|---|---|---|---|---|
| Inicial | / | index.html, platform.css, platform-en.js | Oferta de dois planos. Revisão visual 390/1366 px | — |
| Preços | /precos/ | precos/index.html, system.js, system.css | Comparação pública e limites do banco. Desktop e celular | — |
| Conhecer | /conhecer/ | conhecer/index.html, system.css | Passeio público, cartões e exemplos. Desktop e celular | — |
| Login e cadastro | /conta/ | conta/index.html, system.css | Entrada com conta QA em produção e visualização do formulário de cadastro | Novo cadastro e entrega de e-mail não repetidos nesta rodada |
| Painel | /painel/ | painel/index.html, billing-ui.js | Sidebar, menu móvel, uso 5/5 e histórico da conta | — |
| Conferir CSV | /conferir/ | conferir/index.html, conferir/check.js, system.js | Área de arquivo, comparação, conflito, download CSV e projeto em produção | — |
| Perfil JSON | /oficina/ | oficina/index.html, oficina/workbench.js, oficina/profile.js | Análise, tipos mistos e bloqueio acima de 1.000 registros | — |
| Investigar | /investigar/ | investigar/index.html, system.css | Operações e carregamento do laboratório. Regras de restauração na suíte Python | — |
| Evidências | /evidencias/ | evidencias/index.html, system.css | Tabela, histórico e seletor de escopo | — |
| Guia | /guia/ | guia/index.html, guide-en.html, system.js | Busca por assunto com resultados visíveis. Desktop e celular | — |
| Notícias e Finanças | /noticias/ e /noticias/#financas | noticias/index.html, system.css | Notícias carregadas, navegação e área de finanças | Preços de mercado dependem do provedor externo |
| Conta | /conta/ | conta/index.html, conta/settings.js | Perfil de QA, configurações, entrada para assinatura e tema | — |
| Administração | /conta/#administrador e /administrador/ | administrador/index.html, administrador/panel.html, administrador/dashboard.js | Formulário de limites renderizado com dados de teste; conta comum recebe 403 em produção | Alteração de limites com conta proprietária não executada em produção |
| Minha assinatura | /assinar/ | assinar/index.html, billing-ui.js | Status, consumo, histórico e bloqueio da cobrança sem chaves. Fluxos do provedor testados com respostas simuladas | Sandbox oficial e, somente depois, produção |

## Testes de servidor
23 testes Python passaram. Os dois testes de integração em cloudflare/billing.test.mjs usam SQLite em memória e respostas simuladas do Mercado Pago. Cobrem assinatura de webhook, recusa de assinatura inválida ou antiga, checkout reutilizado, primeira parcela pendente, valor divergente, aprovação e notificação repetida, cancelamento com período pago restante, expiração, estorno, ciclo mensal, limites de arquivo/registros e retenção. A conta comum de QA em produção atingiu o limite gratuito e recebeu HTTP 429 na sexta análise. Nenhuma cobrança externa foi feita.

A demonstração pública continua local. As análises CSV e JSON autenticadas enviam o conteúdo ao servidor para processamento transitório. Só os totais, a data e o identificador da conta ficam no histórico. Relatórios e downloads utilizam o resultado já entregue.
