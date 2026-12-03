# Rascunho para LinkedIn

Excluí Ana do banco. O cache ainda sabia quem ela era.

Construí o “Apagou Mesmo?”, um laboratório local em Python para investigar como uma exclusão se comporta quando existem cópias dos dados. Usei três pessoas fictícias, uma base SQLite, uma exportação CSV e um cache JSON.

A imagem registra seis operações reais do laboratório. Na segunda linha, só a última coluna ainda acusa a presença de Ana. Duas linhas abaixo, o backup traz Ana de volta ao SQLite, ao CSV e ao JSON. Na interface, dá para clicar em qualquer uma dessas células e conferir o registro antes e depois.

Na restauração protegida, o pedido de exclusão sobrevive ao backup. O sistema filtra uma cópia isolada e confere o conteúdo de cada fonte antes de publicá-la. Ao reimportar o CSV antigo, o resultado foi um registro bloqueado, dois processados e zero rejeitados. Bruno e Carla conservaram os campos originais.

Também levei a ideia para uma tarefa recorrente. Na página Conferir CSV, quem prepara uma importação escolhe o lote e uma referência atual de IDs excluídos. O sistema identifica as linhas conflitantes e gera um CSV filtrado. Se houver IDs em branco ou repetidos entre os registros restantes, ele pede revisão antes de liberar o arquivo.

O teste que mais explica o projeto força uma falha ao preparar o segundo arquivo. Dá para ver por que terminar a escrita de um banco é apenas uma parte da operação quando o resultado também depende de um CSV e de um cache.

Experimente a plataforma e converse com a Belle: https://apagou-mesmo-belle.workspace-de-5199.chatgpt.site/?belle=1

#Python #SQLite #EngenhariaDeDados

---

**Mídia para anexar ao post** — [captura do rastro de Ana](rastro-de-ana.png).

**Texto alternativo sugerido** — Tabela com seis operações e três fontes. Após a exclusão incompleta, Ana só aparece no cache JSON. A exclusão completa remove Ana das três fontes. A restauração ingênua a traz de volta às três. A restauração protegida e a reimportação mantêm Ana ausente.

