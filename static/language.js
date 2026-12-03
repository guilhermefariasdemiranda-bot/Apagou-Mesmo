(() => {
  const select = document.getElementById("language");
  if (!select) return;
  let language = "pt";
  try { language = localStorage.getItem("lab.locale") || "pt"; } catch {}
  select.value = language;
  select.onchange = () => {
    try { localStorage.setItem("lab.locale", select.value); } catch {}
    location.reload();
  };
  if (language !== "en") return;
  document.documentElement.lang = "en";
  const guide = document.querySelector("article.guide");
  if (guide) guide.replaceWith(document.querySelector("#english-guide").content.cloneNode(true));
  const labels = {"Sair da conta":"Sign out","E se o backup trouxer tudo de volta?": "What if the backup brings it all back?", "Veja o caminho de um registro excluído em 13 segundos.": "Trace a deleted record in 13 seconds.", "Ver o filme ↓": "Watch the film ↓", "Veja o filme antes de entrar.": "Watch the film before signing in.", "Painel do administrador": "Admin dashboard", "Abrir painel do administrador →": "Open admin dashboard →","Veja as ferramentas em ação": "See the tools in action", "Em 1 min e 49 s, acompanhe um evento JSON com tipos mistos, filtre um lote CSV e descubra como um cadastro excluído pode voltar pelo backup.": "In 1 min 49 sec, inspect a mixed-type JSON event, filter a CSV batch and see how a backup can bring a deleted record back.", "Narração": "Narration", "Compartilhar arquivo com o administrador": "Share a file with the administrator", "O último envio desta ferramenta fica disponível ao proprietário. Um novo envio substitui o anterior.": "Your latest submission from this tool is available to the owner. Sending another file replaces it.", "Arquivo de texto UTF-8 · até 64 KiB": "UTF-8 text file · up to 64 KiB", "Enviar arquivo": "Send file", "Assista à demonstração antes de entrar.": "Watch the demo before signing in.", "Escolha uma ferramenta pelo resultado que deseja obter.": "Choose a tool by the result you need.", "Compare os tipos de um mesmo campo.": "Compare the types found in one field.", "Confira os IDs bloqueados antes de exportar.": "Review blocked IDs before exporting.", "Compare a mesma pessoa nas três fontes.": "Compare the same person across the three sources.", "Abra uma célula para comparar as leituras.": "Open a cell to compare readings.", "Administrador": "Administrator", "Acompanhe as visitas às ferramentas e abra os arquivos compartilhados pelos usuários.": "Track tool visits and open files shared by users.", "Online nos últimos 2 minutos": "Online in the last 2 minutes", "Ativos nas últimas 24 horas": "Active in the last 24 hours", "Atividade por usuário": "Activity by user", "Atualizar": "Refresh", "Última presença": "Last seen", "Última página": "Last page", "Visitas por página": "Visits by page", "Nenhum registro por enquanto.": "No records yet.", "Arquivos compartilhados": "Shared files", "Ferramenta": "Tool", "Enviado em": "Sent at", "Arquivo": "File", "Fechar": "Close", "Dica de Lume": "Tip from Lume", "Assistir à demonstração ↓": "Watch the demo ↓", "Ao usar as ferramentas, seu e-mail, suas visitas por página e sua última atividade ficam visíveis ao administrador.": "When you use the tools, the administrator can see your email, visits per page and last activity.","Conhecer a plataforma": "Explore the platform", "Como usar": "How to use it", "Cole seus eventos JSON ou JSONL e clique em Analisar. Para começar com dados prontos, use Carregar exemplo.": "Paste JSON or JSONL events and select Analyze. Choose Load example to start with sample data.", "Tipos mistos indicam que um consumidor pode receber formatos diferentes no mesmo campo. Nulos e ausentes são contados separadamente.": "Mixed types mean a consumer can receive different formats in the same field. Null and missing values are counted separately.", "O que significam tipos mistos no JSONL?": "What do mixed types mean in JSONL?", "Perguntar à Belle": "Ask Belle", "Um evento mudou de tipo": "An event changed type", "Alternar exemplo": "Switch example", "Lote original": "Original batch", "Tipo corrigido": "Corrected type", "ms aparece como número e texto.": "ms appears as both a number and a string.", "Agora os dois eventos usam números.": "Both events now use numbers.", "Use o exemplo de Ana ou selecione os dois CSVs. Indique a coluna de ID e o separador de cada arquivo e clique em Conferir lote.": "Use Ana’s example or select both CSV files. Choose each file’s ID column and delimiter, then select Check batch.", "Bloqueado significa que o ID está na lista de exclusão. Revise IDs vazios ou duplicados antes de exportar.": "Blocked means the ID is on the exclusion list. Review empty or duplicate IDs before exporting.", "Como conferir meu primeiro CSV?": "How do I check my first CSV?", "Um ID na lista de exclusão": "An ID on the exclusion list", "Lote recebido": "Incoming batch", "Após o filtro": "After filtering", "Neste exemplo, a lista de exclusão contém P-001.": "The exclusion list in this example contains P-001.", "Uma linha liberada. A linha de Ana ficou fora da cópia filtrada.": "One row cleared. Ana’s row was left out of the filtered copy.", "Em um cenário novo, clique em Preparar cenário e depois em Exclusão incompleta. Selecione Ana e abra Ver evidência em cada fonte.": "In a new scenario, choose Prepare scenario and then Incomplete deletion. Select Ana and open the evidence for each source.", "Compare as três leituras. Se uma fonte ainda contém o ID excluído, a exclusão ficou incompleta.": "Compare the three readings. If a source still contains the deleted ID, deletion was incomplete.", "Como reproduzir a exclusão incompleta?": "How do I reproduce an incomplete deletion?", "Ana reaparece no backup?": "Does the backup bring Ana back?", "Sem proteção": "Unprotected", "Com proteção": "Protected", "O backup antigo restaura P-001, mesmo depois de Ana pedir a exclusão.": "The old backup restores P-001 even after Ana requested deletion.", "A restauração consulta a lista de exclusões e deixa P-001 de fora.": "The restore checks the exclusion list and leaves out P-001.", "Escolha uma pessoa e selecione uma célula do histórico para comparar Antes e Depois. Se o histórico estiver vazio, execute uma operação em Investigar.": "Choose a person and select a history cell to compare Before and After. If there is no history yet, run an operation in Investigate.", "Ausente indica que a fonte foi lida e o ID não apareceu. Sem leitura indica que faltam dados para concluir.": "Absent means the source was read and the ID was missing. No reading means the evidence is insufficient.", "O que significa uma fonte não verificada?": "What does an unverified source mean?", "O que a leitura comprova?": "What does the reading prove?", "Fonte lida": "Source read", "Falha de leitura": "Read failure", "Ausente. Neste exemplo, a leitura terminou e o cache estava vazio.": "Absent. In this example the read finished and the cache was empty.", "Sem leitura. A falha impede concluir se o cadastro estava presente.": "No reading. The failure means we cannot tell whether the record was present.", "Explore quatro ferramentas com exemplos fictícios. Entre na sua conta para analisar seus arquivos, executar o laboratório e conversar com a Belle.": "Explore four tools with sample data. Sign in to analyze your files, run the lab and chat with Belle.", "Ferramentas do passeio": "Tour tools", "Perfil de dados": "Data profile", "Conferir CSV": "Check CSV", "Investigar": "Investigate", "Evidências": "Evidence", "Abrir ferramenta →": "Open tool →", "Conhecer a plataforma ↗": "Explore the platform ↗","Investigue o que": "Explore what", "os dados contam.": "your data reveals.", "Inspecione eventos, filtre lotes e descubra onde um registro excluído reaparece.": "Inspect events, filter batches and trace where a deleted record reappears.", "Guia de campo": "Field guide", "Amostra interativa": "Interactive sample", "Formato da amostra": "Sample format", "O campo ms alterna entre número e texto.": "The ms field changes from a number to a string.", "Inspecionar eventos →": "Inspect events →", "P-001 também aparece na lista de exclusão.": "P-001 is also on the exclusion list.", "Conferir um lote →": "Check a batch →", "Ferramentas": "Tools", "Filtrar por tarefa": "Filter by task", "Todas": "All", "Qualidade de dados": "Data quality", "Falhas e restauração": "Failures and recovery", "Inspecionar eventos": "Inspect events", "Encontre chaves ausentes, valores nulos e mudanças de tipo em um payload ou log.": "Find missing keys, null values and mixed types in a payload or log.", "Conferir importação": "Check an import", "Compare IDs com a lista de exclusões e baixe o lote filtrado.": "Compare IDs against an exclusion list and download the filtered batch.", "Simular restauração": "Simulate a restore", "Execute uma exclusão e compare o que acontece ao restaurar um backup com e sem proteção.": "Delete a record and compare protected and unprotected backup restores.", "Examinar evidências": "Examine evidence", "Depois de simular, compare as leituras de cada fonte e abra o registro que explica a divergência.": "After a simulation, compare readings across sources and open the record behind a discrepancy.", "HISTÓRICO": "HISTORY","Siga o rastro": "Follow the trail", "dos dados.": "of your data.", "Investigue eventos, confira importações e converse com a Belle.": "Inspect events, check imports and chat with Belle.", "Entrar na plataforma": "Sign in to the platform", "E-mail": "Email", "Senha": "Password", "Mostrar": "Show", "Esqueci minha senha": "Forgot password", "Entrar →": "Sign in →","Continuar para o site →":"Continue to site →","Entre para acessar as ferramentas e conversar com a Belle.":"Sign in to access the tools and chat with Belle.","Tema": "Theme", "Sistema": "System", "Claro": "Light", "Escuro": "Dark", "Conta": "Account", "Sua conta": "Your account", "Acesso à conta": "Account access", "Entrar": "Sign in", "Criar conta": "Create account", "Sair": "Sign out", "Administração do site": "Site administration", "Consulte cadastros, datas de criação e confirmações de e-mail no painel da hospedagem. O acesso exige uma conta da equipe com permissão de administração.": "View registered accounts, creation dates and email confirmations in the hosting dashboard. Access requires an authorized team account.", "Abrir painel de usuários ↗": "Open user dashboard ↗", "Verificando o serviço de contas…": "Checking account services…", "As ferramentas e a Belle continuam disponíveis para visitantes.": "The tools and Belle are also available to visitors.","Explore o perfil dos seus dados": "Explore your data profile", "Perfil de dados": "Data profile", "Inspecione payloads JSON e logs JSONL antes de alimentar um pipeline.": "Inspect JSON payloads and JSONL logs before they reach a pipeline.", "Cole seus dados ou abra um arquivo UTF-8 de até 1 MiB. A análise acontece no navegador.": "Paste data or open a UTF-8 file up to 1 MiB. Analysis runs in your browser.", "Formato": "Format", "Abrir arquivo": "Open file", "Analisar": "Analyze", "Carregar exemplo": "Load example", "Campo": "Field", "Tipos observados": "Observed types", "Ausentes": "Missing", "Nulos": "Nulls", "Como interpretar o perfil →": "How to read the profile →", "Antes de rodar": "Before you run", "o pipeline.": "the pipeline.", "Inspecione eventos JSON, encontre mudanças de tipo e confira lotes CSV antes de reimportar dados excluídos.": "Inspect JSON events, spot type changes and check CSV batches before reimporting deleted data.", "Abrir perfil de dados →": "Open data profile →", "Conferir lote CSV ↗": "Check CSV batch ↗", "Compare um lote com a lista de exclusões e exporte as linhas liberadas.": "Compare a batch with the exclusion list and export the cleared rows.", "O que significam tipos mistos no JSONL?": "What do mixed types mean in JSONL?",
  "Pular para o conteúdo": "Skip to content",
  "Início": "Home",
  "Conferir CSV": "Check CSV",
  "Investigar": "Investigate",
  "Evidências": "Evidence",
  "Guia": "Guide",
  "Idioma": "Language",
  "CONFERÊNCIA DE CADASTROS": "RECORD CHECK",
  "Quem este CSV": "Who does this CSV",
  "traz de volta?": "bring back?",
  "Antes de reimportar um lote antigo, compare seus IDs com a lista atual de exclusões. Veja quais linhas precisam sair e baixe uma cópia filtrada.": "Before importing an old batch, compare its IDs with the current exclusion list. See which rows to remove and download a filtered copy.",
  "Conferir um CSV →": "Check a CSV",
  "Conversar com Belle": "Chat with Belle",
  "EXECUÇÃO": "OPERATIONS",
  "INSPEÇÃO": "INSPECTION",
  "APRENDIZADO": "LEARN",
  "Investigar ↗": "Investigate",
  "Evidências ↗": "Evidence",
  "Guia de campo ↗": "Field guide",
  "Provoque a falha e tente a restauração protegida.": "Trigger a failure and try a protected restore.",
  "Abra uma célula para conferir o registro original.": "Open a cell to inspect its original record.",
  "Entenda as operações, os sinais e os limites do teste.": "Learn the controls, signals and limits of the experiment.",
  "ANTES DA IMPORTAÇÃO": "BEFORE IMPORT",
  "Conferir um CSV": "Check a CSV",
  "Compare o lote que pretende importar com os IDs que devem continuar excluídos. Use a lista de exclusão atual do mesmo cadastro.": "Compare the incoming batch with IDs that must stay excluded. Use the current exclusion list from the same system.",
  "Usar exemplo de Ana": "Try Ana’s example",
  "Escolher meus arquivos": "Choose my files",
  "Lote de entrada": "Incoming batch",
  "O arquivo antigo que você pretende importar.": "The old file you plan to import.",
  "Arquivo CSV": "CSV file",
  "Coluna que identifica a pessoa": "Person ID column",
  "Separador do arquivo": "File delimiter",
  "Vírgula": "Comma",
  "Ponto e vírgula": "Semicolon",
  "Lista de exclusão": "Exclusion list",
  "A referência atual dos IDs que devem ficar de fora.": "The current list of IDs to keep out.",
  "CSV em UTF-8, até 1 MiB por arquivo. A comparação acontece no seu navegador. Os arquivos de origem permanecem intactos.": "UTF-8 CSV, up to 1 MiB per file. Comparison runs in your browser. Original files remain intact.",
  "Conferir lote": "Check batch",
  "Baixar lote conferido · CSV": "Download checked CSV",
  "Como interpretar a conferência →": "How to interpret the results",
  "Corrija o lote antes de importar": "Correct the batch before import",
  "Todos os registros estão na lista de exclusão": "All records are on the exclusion list",
  "Use o lote filtrado": "Use the filtered batch",
  "Nenhum ID coincide com a lista de exclusão": "No ID matches the exclusion list",
  "Conferindo os registros…": "Checking records…",
  "LABORATÓRIO DE ENGENHARIA DE DADOS": "DATA ENGINEERING LAB",
  "Rastro de exclusão": "Deletion trace",
  "Execute uma operação e confira o cadastro de cada pessoa nas três fontes.": "Run an operation and inspect each person across the three sources.",
  "◇   Dados fictícios": "◇   Fictional data",
  "Operações": "Operations",
  "INSPEÇÃO DAS FONTES": "SOURCE INSPECTION",
  "Estado atual": "Current state",
  "Pessoa investigada": "Person to inspect",
  "Carregando o cenário…": "Loading scenario…",
  "Comparar operações e baixar evidências →": "Compare operations and download evidence",
  "Cenário": "Scenario",
  "Preparar cenário": "Prepare scenario",
  "Reiniciar demonstração": "Restart demo",
  "Auditar fontes": "Audit sources",
  "Exclusão de Ana": "Delete Ana",
  "Exclusão incompleta": "Incomplete deletion",
  "Exclusão completa": "Complete deletion",
  "Backup e reimportação": "Backup and reimport",
  "Restaurar sem proteção": "Restore without protection",
  "Restaurar com proteção": "Protected restore",
  "Reimportar CSV antigo": "Reimport old CSV",
  "Prepare o cenário para iniciar a investigação.": "Prepare a scenario to begin.",
  "As evidências aparecem após a primeira leitura das fontes.": "Evidence appears after the first source reading.",
  "Ver evidência": "View evidence",
  "ARQUIVO DO EXPERIMENTO": "EXPERIMENT ARCHIVE",
  "Compare os registros de duas etapas e acompanhe o que mudou em cada fonte.": "Compare records across two steps and inspect changes in each source.",
  "Lendo o cenário…": "Reading scenario…",
  "APAGOU MESMO? / DADOS FICTÍCIOS": "APAGOU MESMO? / FICTIONAL DATA",
  "Rastro por operação": "Trace by operation",
  "Selecione uma leitura para comparar o registro antes e depois.": "Select a reading to compare the record before and after.",
  "Baixar evidências · JSON": "Download evidence · JSON",
  "Fechar": "Close",
  "EVIDÊNCIA DA OPERAÇÃO": "OPERATION EVIDENCE",
  "Linha do tempo": "Timeline",
  "Exibir eventos": "Show events",
  "Cenário ativo": "Active scenario",
  "Todos os cenários": "All scenarios",
  "Voltar à investigação →": "Return to investigation",
  "MANUAL DO EXPERIMENTO": "EXPERIMENT MANUAL",
  "Guia de campo": "Field guide",
  "Da primeira exclusão à leitura do relatório, acompanhe o caso de Ana passo a passo.": "Follow Ana’s case from the first deletion to reading the report.",
  "Abrir investigação →": "Open investigation",
  "Neste guia": "In this guide",
  "Perguntar à Belle": "Ask Belle",
  "Conferir um lote": "Check a batch",
  "O que se testa": "What the lab tests",
  "Primeira investigação": "Your first investigation",
  "Cada operação": "Operations explained",
  "Interpretar resultados": "Read the evidence",
  "Teste sua hipótese": "Test your hypothesis",
  "Escopo e limites": "Scope and limits",
  "Assistente do laboratório": "Lab assistant",
  "Modo": "Mode",
  "Consulta ao guia": "Guide search",
  "IA na nuvem · Puter": "Cloud AI · Puter",
  "Conectar conta Puter": "Connect Puter account",
  "Em que posso ajudar?": "How can I help?",
  "Sua pergunta": "Your question",
  "Limpar conversa": "Clear chat",
  "Enviar ↑": "Send",
  "Consultar o guia desta página ↗": "Read the guide for this page",
  "Pergunte à Belle…": "Ask Belle…",
  "Consulta ao guia da plataforma.": "Search the platform guide.",
  "Puter recebe suas mensagens recentes. O uso segue as cotas e preços da sua conta.": "Puter receives your recent messages. Your account’s limits and pricing apply.",
  "Provedor indisponível. Use a consulta ao guia.": "Provider unavailable. Try guide search.",
  "Belle está escrevendo. A primeira resposta pode demorar…": "Belle is writing…",
  "Como conferir meu primeiro CSV?": "How do I check a CSV?",
  "Como reproduzir a exclusão incompleta?": "How do I reproduce incomplete deletion?",
  "O que significa uma fonte não verificada?": "What is an unverified source?",
  "Qual é a diferença entre restaurar e reiniciar?": "What is the difference between restore and restart?",
  "Por onde começo no laboratório?": "Where should I start?",
  "Como funciona a restauração protegida?": "How does protected restore work?",
  "Você": "You",
  "Fechar conversa": "Close chat",
  "Conversa com Belle": "Chat with Belle",
  "Não encontrei esse assunto no guia. Selecione IA na nuvem acima para fazer uma pergunta livre.": "No matching guide entry. Select Cloud AI above to ask an open-ended question.",
  "Operação": "Operation",
  "Antes": "Before",
  "Depois": "After",
  "Nenhuma operação registrada.": "No operations recorded.",
  "Sem leitura anterior.": "No previous reading.",
  "Prepare o cenário em Investigar para gerar evidências.": "Prepare a scenario under Investigate to generate evidence.",
  "Correto. Duas leituras confirmam a ausência. A situação do cache permanece desconhecida até uma leitura válida.": "Correct. Two readings confirm absence. The cache remains unknown until a valid reading is available.",
  "Para confirmar a exclusão integral, o auditor precisa ler também o cache. A terceira medição falhou.": "The auditor needs to read the cache to confirm complete deletion. The third reading failed.",
  "Uma falha de leitura deixa a presença de Ana indeterminada. É preciso conseguir ler o cache para localizar o cadastro.": "A failed reading leaves Ana’s presence unknown. Read the cache successfully to locate her record.",
  "Páginas": "Pages",
  "Índice do guia": "Guide contents",
  "Presença por operação e fonte": "Presence by operation and source"
};
  const phrases = [["Exclusão incompleta","Incomplete deletion"],["Exclusão completa","Complete deletion"],["Reimportação de CSV","CSV reimport"],["Auditoria das fontes","Source audit"],["Restauração protegida","Protected restore"],["Restauração ingênua","Unprotected restore"],["Preparar cenário","Prepare scenario"],["Cenário inicial com as três pessoas.","Initial scenario with three people."],["Exclusão de Ana registrada.","Ana’s exclusion is registered."],["fontes conformes","sources match"],[" de "," of "],[" registros lidos"," records read"],[" no lote"," in batch"],[" bloqueados"," blocked"],[" bloqueado"," blocked"],[" para revisão"," for review"],[" sem conflito"," clear"],["ID na lista de exclusão","ID on exclusion list"],["ID duplicado no lote","Duplicate ID in batch"],["ID vazio","Empty ID"],["Linha ","Line "],[" presente"," present"],[" ausente"," absent"],["Presente","Present"],["Ausente","Absent"],["Conforme","Matches"],["Divergência","Discrepancy"],["Verificada","Verified"],["Falha encontrada","Failure found"],["Não verificada","Unverified"],["Sem leitura","No reading"],["Cenário ativo","Active scenario"],["Cenário ","Scenario "],["processados","processed"],["rejeitados","rejected"],["Antes","Before"],["Depois","After"],["Falha na operação","Operation failed"],["não encontrada","not found"],["Confira o nome e o separador.","Check the name and delimiter."],["Exclusões:","Exclusions:"],["Lote:","Batch:"],["coluna '","column '"],["ID vazio na linha","Empty ID on line"],[" · cenário "," · scenario "]];
  function translate(s, dynamic) {
    const key = s.trim();
    if (!key) return s;
    if (labels[key]) return s.replace(key,labels[key]);
    if (!dynamic) return s;
    return phrases.reduce((text,[a,b]) => text.split(a).join(b), s);
  }
  const attrNames = ["title","aria-label","placeholder"];
  function visit(node) {
    if (node.nodeType === Node.TEXT_NODE) {
      const parent=node.parentElement;
      if (!parent || parent.closest("script,style,pre,code,.bubble.user p,#person option,textarea,template")) return;
      const value=translate(node.data, !!parent.closest("#notice,#sources,#trace,#history,#reading,#totals,#findings,#feedback,#actions"));
      if (node.data!==value) node.data=value;
    } else if (node.nodeType===Node.ELEMENT_NODE) {
      for (const attr of attrNames) if (node.hasAttribute(attr)) {
        const old=node.getAttribute(attr), value=translate(old,false);
        if (old!==value) node.setAttribute(attr,value);
      }
      for (const child of node.childNodes) visit(child);
    }
  }
  document.title=translate(document.title.split(" · ")[0],false)+" · Apagou Mesmo?";
  visit(document.body);
  new MutationObserver(records => {
    for (const record of records) {
      if (record.type==="characterData") visit(record.target);
      else for (const child of record.addedNodes) visit(child);
    }
  }).observe(document.body,{subtree:true,childList:true,characterData:true});
})();