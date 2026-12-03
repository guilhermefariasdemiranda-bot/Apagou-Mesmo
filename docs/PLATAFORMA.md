# Plataforma de integridade de dados

## Base verificada antes do redesign
A suíte Python passou nos 23 testes de laboratório, pré-importação e Belle. A aplicação publicada tem autenticação por sessão no Worker, contas no D1 e pagamento Pix com liberação manual. A oficina analisa JSON/JSONL. Conferir compara CSVs no navegador, trata IDs vazios e duplicados e exporta o lote filtrado. Investigar e Evidências usam o laboratório SQLite/CSV/JSON. Os relatórios descrevem apenas as fontes realmente lidas.

## Primeira entrega da home pública
Home pública e demonstração de três registros fictícios usando o comparador Python existente. Nenhum upload ou identificador de uma pessoa real é necessário. A prévia operacional mostra apenas resultados desta demonstração na memória da página. Área autenticada, regras por cliente e resultados individuais continuam em rotas protegidas. O compartilhamento explícito de arquivos continua separado da comparação local.

## Situação atual
Os planos publicados são Gratuito e Premium. CSV e JSON autenticados são processados transitoriamente no Worker com limites de uso. A demonstração pública continua local. A integração recorrente aguarda sandbox com credenciais do vendedor. Consulte ASSINATURAS.md e REVISAO-SAAS.md.

## Evolução B2B proposta
1. Introduzir organizações, associações usuário-organização e papéis proprietário, operador e leitura. Migrar cada conta para uma organização pessoal. Exigir organização autorizada em todas as consultas, gravações, caches e exportações. Antes de habilitar equipes, testar acesso cruzado em cada rota. Hoje os projetos pertencem à conta individual.
2. Versionar políticas de exclusão e regras de aprovação por projeto. Guardar contagens, data, versão das regras e decisão. Evitar persistir linhas originais. Definir prazo de retenção por organização, exclusão automática e teste de expurgo também para cópias.
3. Publicar API com chaves revogáveis, escopos e limites de uso por plano e organização. Registrar ator, operação e resultado no log de auditoria, sem payloads, senhas ou chaves.
4. Adicionar monitoramento agendado apenas para fontes explicitamente autorizadas. Separar credenciais do histórico. Deduplicar trabalhos e alertas, com destinos e gravidades configuráveis. Validar nova leitura antes de encerrar um alerta.
5. Validar os fluxos de assinatura do Mercado Pago no sandbox e habilitar produção somente após aprovação dos testes. Acessos históricos por Pix, cortesia e cupom mantêm a respectiva vigência.
