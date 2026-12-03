# Apagou Mesmo?

**[Abrir a plataforma online](https://apagou-mesmo-belle.workspace-de-5199.chatgpt.site/) · [Conversar com Belle](https://apagou-mesmo-belle.workspace-de-5199.chatgpt.site/?belle=1)**

Belle oferece consulta ao guia e IA na nuvem via Puter. O modo na nuvem exige uma conta do visitante e segue as condições do provedor. Os pesos do modelo não são baixados. O rodapé alterna entre português e inglês.

Antes de reimportar um CSV antigo, confira se ele traz de volta cadastros excluídos. Selecione o lote e uma referência atual de IDs excluídos, indique a coluna de identificação de cada arquivo e baixe uma cópia com as linhas preservadas.

A página **Conferir CSV** compara os arquivos escolhidos em memória no servidor local. Para experimentar com dados fictícios, clique em **Usar exemplo de Ana** e em **Conferir lote**. O lote tem três pessoas. O CSV resultante conserva Bruno e Carla. IDs vazios ou repetidos entre os registros restantes pedem revisão antes do download. A comparação exata preserva zeros à esquerda e distingue maiúsculas de minúsculas.

**Apagou Mesmo?** também inclui um laboratório local de engenharia de dados em Python, SQLite e FastAPI. Você reproduz esse incidente com dados fictícios, restaura uma geração protegida e confere campo por campo o que aconteceu com Bruno e Carla.

![Seis operações reais. Na exclusão incompleta, Ana permanece no JSON. Na restauração ingênua, ela volta às três fontes. Após a restauração protegida e a reimportação, permanece ausente.](docs/rastro-de-ana.png)

## Belle

Abra ✦ Belle para consultar o guia ou selecione IA na nuvem para conectar sua conta Puter. O serviço recebe as mensagens recentes ao enviar uma pergunta nesse modo.

## Navegue pelo caso

Veja a [captura do replay durante a restauração ingênua](docs/replay-do-caso.png).

| Página | O que você pode fazer |
| --- | --- |
| Início | Percorrer o replay de Ana, operação por operação, usando as leituras históricas do cenário ativo. |
| Conferir CSV | Cruzar um lote com uma referência de exclusões. Os dois arquivos podem usar nomes de coluna e separadores diferentes. |
| Investigar | Preparar os dados, executar exclusões, restaurar o backup, reimportar o CSV e auditar as fontes. |
| Evidências | Selecionar uma pessoa, abrir o antes/depois de uma célula e consultar eventos de cenários anteriores. O JSON baixado contém a referência, as exclusões, o histórico e as últimas leituras exibidas do cenário ativo. |
| Guia | Seguir a primeira investigação, consultar a função de cada ação, interpretar os estados do auditor e testar uma hipótese sobre uma fonte indisponível. |

**English summary.** A local CSV pre-import check flags excluded IDs and produces a filtered batch. Its companion data engineering lab tracks one fictional person across SQLite, CSV and JSON. It demonstrates incomplete deletion and unsafe recovery, then verifies protected recovery and filtered reimport against the expected records.

## Executar no Windows

Use Python 3.12 de 64 bits. Abra a pasta no VS Code e execute no terminal PowerShell. A primeira instalação precisa de acesso ao PyPI. Os comandos usam o executável do ambiente virtual diretamente.

```powershell
py -3.12 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe -m uvicorn lab.web:app --host 127.0.0.1 --port 8000
```

Se o Python 3.12 estiver disponível pelo comando `python`, use `python -m venv .venv` na primeira linha. Abra [o laboratório local](http://127.0.0.1:8000), entre em **Investigar** e clique em **Preparar cenário**. O [guia de campo local](http://127.0.0.1:8000/guia/) acompanha a primeira execução. Para encerrar o servidor, pressione Ctrl+C. Em outro terminal, rode a suíte.

```powershell
.\.venv\Scripts\python.exe -m pytest -q
```

Os testes criam diretórios temporários independentes. Você pode executá-los com a demonstração aberta.

## Roteiro de demonstração · 60 segundos

| Tempo | Ação | Evidência para mostrar |
| --- | --- | --- |
| 0–8 s | Preparar cenário ou reiniciar demonstração | Ana, Bruno e Carla começam nas três fontes. |
| 8–18 s | Exclusão incompleta | Abra **Ver evidência** no cache. O registro P-001 ainda contém Ana, Recife e Essencial. |
| 18–25 s | Exclusão completa | Ana aparece ausente nas três fontes. |
| 25–34 s | Restaurar sem proteção | Ana reaparece em todas. A linha do tempo registra a divergência na restauração. |
| 34–43 s | Restaurar com proteção | Ana volta a ficar ausente. Selecione Bruno ou Carla e abra a evidência de conteúdo. |
| 43–53 s | Reimportar CSV antigo | Abra o evento. O arquivo original produz dois processados, um bloqueado e zero rejeitados. |
| 53–60 s | Auditar fontes | Compare antes e depois. Cada fonte contém Bruno, Manaus, Equipe e Carla, Santos, Individual. |

**Reiniciar demonstração** cria outro cenário com novo identificador e conserva o histórico. **Restaurar** trabalha dentro do cenário atual. O histórico mostra a hora local do navegador e o identificador abreviado do cenário.

## Como funciona

- `lab/storage.py` define o conjunto de referência, os leitores, os escritores e a cópia SQLite pela API de backup. Cada pessoa tem ID estável, nome, cidade e plano.
- `lab/audit.py` abre cada fonte e compara todos os campos por ID. Detecta pessoas extras, ausentes, duplicadas ou alteradas. Um arquivo inexistente, ilegível ou com estrutura inválida recebe **Não verificada** e contagem desconhecida.
- `lab/engine.py` executa as operações. Em `.lab/controle.sqlite`, a tabela `active` aponta para um cenário e uma geração, `exclusions` guarda o par cenário/pessoa e `events` armazena os relatórios de antes e depois, o resultado e as contagens da importação.
- Cada pasta de cenário contém `backup.sqlite`, `antigo.csv` e subpastas de geração. Cada geração reúne `pessoas.sqlite`, `exportacao.csv` e `cache.json`. A interface resolve as três fontes pelo mesmo ponteiro.
- `lab/web.py` expõe a leitura em `GET /api/state` e as operações em `POST /api/run/{action}`. Um único processo com um lock serializa as ações. A interface em `static/` oferece seleção de pessoa, evidências por fonte e histórico expansível.

### Por que registrar a exclusão primeiro?

O pedido de exclusão de P-001 e o evento em andamento são gravados juntos no banco de controle. Se a escrita do CSV falhar depois da preparação do SQLite, o pedido continua registrado. A geração ativa anterior permanece disponível, o erro entra no histórico e o auditor mostra a situação real. Repetir **Exclusão completa** usa o mesmo ID. Após interrupção do processo, a inicialização marca os eventos pendentes como interrompidos.

### Como a restauração evita publicar três arquivos desencontrados?

A aplicação restaura o banco em uma pasta nova, consulta as exclusões atuais, filtra o SQLite e reconstrói CSV e JSON. O auditor abre os três arquivos e compara os registros com a referência. Somente depois da aprovação uma transação curta no banco de controle troca o ponteiro e finaliza o evento. Uma preparação reprovada conserva o ponteiro anterior. As duas falhas intencionais permitem publicar um conjunto divergente para inspeção.

O backup e o CSV antigo continuam contendo Ana. Na reimportação, linhas válidas com ID excluído são bloqueadas. Para os demais IDs, o importador atualiza por chave e valida o conjunto antes da publicação. Linhas com campos faltantes ou vazios são rejeitadas individualmente. Um cabeçalho inválido ou erro que impede a leitura do arquivo interrompe a operação.

## Verificação e limites

A suíte em `tests/test_lab.py` cobre o cenário inicial, as duas falhas intencionais, exclusão completa, restauração protegida, reimportação repetida, rejeição de linha inválida, isolamento após reinício, conteúdo dos sobreviventes, arquivos inválidos ou ausentes, persistência após reabrir o laboratório e falha no segundo arquivo de uma preparação.

A cobertura se restringe às três fontes ativas cadastradas e aos dados fictícios definidos no código. Backups, gerações antigas e evidências históricas podem conservar dados anteriores. O modelo assume um único servidor com um worker e armazenamento local íntegro. A versão não oferece garantias de apagamento físico, conformidade jurídica, durabilidade diante de perda do disco ou coordenação distribuída.

**Evolução possível.** Uma política de retenção poderia limitar o tamanho do histórico. Um novo adaptador de fonte exigiria uma referência esperada, leitura verificável e testes para indisponibilidade.

## Trabalhos relacionados

- A API de backup online do SQLite produz uma cópia consistente de uma base. O laboratório a usa para criar e restaurar o snapshot do banco de pessoas. [SQLite Online Backup API](https://sqlite.org/backup.html)
- A compactação de log do Kafka usa marcadores de exclusão associados a chaves. O conceito relacionado aqui é representar explicitamente a exclusão por ID. O laboratório implementa seu registro em SQLite. [Apache Kafka · Log Compaction](https://kafka.apache.org/41/design/design/#log_compaction)

O rascunho para publicação está em [docs/LINKEDIN.md](docs/LINKEDIN.md). O registro das etapas está em [PLANO.md](PLANO.md).

O [workflow de testes](.github/workflows/testes.yml) está configurado para executar o pytest em Windows com Python 3.12 em pushes, pull requests ou disparos manuais. A validação registrada neste repositório foi feita localmente.

