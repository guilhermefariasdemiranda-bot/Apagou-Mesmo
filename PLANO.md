# Plano de entrega

1. [x] Inspecionar o ambiente e criar um cenário reproduzível.
2. [x] Implementar persistência, auditoria e testes dos fluxos.
3. [x] Conectar a interface e validar as operações no navegador.
4. [x] Registrar comandos, decisões, resultados e roteiro no README.

A pasta começou com um Git sem commits. A implementação usa Python 3.12 e mantém o registro de exclusões fora dos dados restauráveis.

## Resultado da revisão local

- Windows build 26200, CPython 3.12.14 x64 e ambiente virtual na pasta do projeto. O interpretador inicial veio do runtime local do Codex. As versões instaladas estão fixadas em requirements.txt.
- Dez testes passaram no pytest. A verificação de dependências com pip check passou.
- Microsoft Edge 158 em modo headless. O roteiro acionou todos os tipos de operação, selecionou Bruno e Carla e abriu evidências de fonte e de histórico. A revisão incluiu capturas em 1320 × 890 e 375 × 812, abertura de evento por teclado e checagem de transbordamento horizontal no layout estreito.
- Um erro 404 no carregamento do ícone foi corrigido. A segunda execução do fluxo terminou sem erros de console ou de JavaScript.
- Entrega para revisão local. Publicação externa e validação em outros sistemas ficam para uma etapa futura.

## Revisão de portfólio

- Painel por pessoa com as leituras históricas do cenário atual, consulta de antes/depois por célula e exportação em JSON.
- Auditor com diagnóstico por campo. O teste adicional combina mudança de cidade, duplicação de ID e ausência de pessoa na mesma fonte. Onze testes passaram localmente.
- Roteiro executado em um cenário temporário no Edge. Foram conferidos seis eventos, a presença das três pessoas, os totais do JSON baixado, a navegação por teclado, o layout a 375 px e o isolamento após reiniciar. O console terminou sem erros.
- Captura da execução incluída no README e no rascunho para LinkedIn. Workflow do GitHub Actions preparado para a primeira execução remota após publicação.

## Navegação e guia de campo

- Início apresenta o replay do cenário ativo. Investigar executa as operações. Evidências reúne a matriz, o download e o histórico com filtro por cenário. O guia explica o fluxo e oferece um exercício com feedback.
- Onze testes do núcleo passaram. No Edge, um cenário temporário percorreu sete operações, leitura por célula, download, seleção de pessoa, replay por teclado, três respostas do exercício e histórico após reiniciar.
- As quatro páginas abriram diretamente em URLs próprias e passaram pela checagem de largura a 375 px. A execução do navegador terminou sem erros de console.


## Conferência antes da importação

- Público escolhido: quem prepara lotes de cadastros e dispõe de uma lista atual de exclusões. Hipótese de uso recorrente ainda sem validação com usuários externos.
- Conferência local de dois CSVs selecionados, diagnóstico por linha e exportação filtrada. O processamento fica fora do histórico de demonstração.
- Validação no Windows: 20 testes aprovados. No Edge, exemplo fictício, dois arquivos selecionados, conteúdo baixado, duplicidades, descarte de resultados antigos, guia e largura de 375 px.

## Identidade visual e Belle

- Cinco páginas com navegação, tipografia Geist local e painel de conversa compartilhado.
- IA generativa instalada e validada em CPU no Windows x64, com pesos e motor verificados por SHA-256. A instalação fica fora do Git.
- 23 testes do projeto passaram. No Edge, houve resposta do modelo real, navegação com histórico, limpeza da conversa, teclado, teste a 375 px e conferência de CSV com download.
- Distribuição local documentada; hospedagem pública e capacidade simultânea em produção permanecem fora desta entrega.
