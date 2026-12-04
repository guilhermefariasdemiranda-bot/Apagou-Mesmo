# Apagou Mesmo? · revisão V5

A base da revisão é a main privada a07e1c6. A aplicação pública usa HTML e JavaScript de sites/apagou-mesmo/dist, um Worker e D1. O laboratório Python permanece separado. A versão anterior já entregava a navegação interna no HTML inicial. Esta revisão preserva essa propriedade e inclui editorial.css como recurso bloqueante antes da apresentação. As páginas continuam operáveis com movimento reduzido. Nenhuma biblioteca de interface foi acrescentada.

## Inventário de rotas e evidências

| Rota | Função, estados e revisão | Verificação |
|---|---|---|
| / | Apresentação, demonstração local e entrada. Texto inicial delimita o risco de reimportação | Primeira pintura e captura |
| /conhecer/ | Tour público, orientações e entrada | Primeira pintura e captura |
| /precos/ | Comparação das cotas e mensalidade | Primeira pintura e captura |
| /conta/ | Entrada, cadastro, recuperação e perfil autenticado, apresentação escolhida pelo Worker | Capturas como visitante e membro |
| /painel/ | Navegação e atividade da conta | Menu e primeira pintura |
| /conferir/ | Entrada avulsa ou por projeto, CSV, resultados e exportação | Navegação, caso de referência salva em navegador e testes de integração |
| /oficina/ | Perfil JSON/JSONL e campos encontrados | Navegação e captura; teste de processamento no servidor |
| /investigar/ | Investigação guiada | Navegação e captura |
| /evidencias/ | Leitura de evidências | Navegação e captura |
| /guia/ | Tópicos e instruções. guide-en.html é um fragmento da mesma página | Navegação e captura |
| /noticias/ | Notícias e mercado | Navegação e captura; fontes externas fora do teste isolado |
| /assinar/ | Estado da conta, checkout e cancelamento | Navegação e testes locais de cobrança |
| /administrador/ e /conta/#administrador | Redirecionamento autorizado e painel interno. panel.html é um fragmento | Redirecionamento e captura autenticada |
| URLs de documento inexistentes | Página de recuperação com retorno à home | Resposta HTTP 404 |

## Matriz funcional

| Recurso | Antes | Alteração | Evidência e limites |
|---|---|---|---|
| Navegação inicial | Renderizada no HTML | Estilos editoriais comuns às 13 páginas, foco de teclado e movimento reduzido | O navegador retarda o JavaScript e compara tema, cabeçalho e barra lateral |
| Projetos | Nome, regras e resumo de execuções | Seletor antes do lote, título editável, arquivamento, restauração e exclusão | O nome interno permanece estável para manter o vínculo com registros existentes |
| Referência opt-in | Reenvio do arquivo em cada análise | project_references e /api/analysis/reference com prévia, versão e confirmação | Testes de duplicidade, escopo de conta, conflito de versões, remoção e chave substituída |
| Conferência | Comparação transitória | Mesmo comparador aceita conjunto de assinaturas HMAC por conta e projeto | IDs sensíveis a caixa e zeros iniciais; tentativas inválidas precedem a contabilização |
| Evidência | TXT e HTML gerados no navegador | Recibo JSON emitido pelo servidor para análises por referência salva, versão de regra e da referência, contagens, data, escopo e projeto | A leitura exige sessão, conta proprietária e janela de histórico do plano |
| Histórico | Registros e associação manual ao projeto | Conferência com referência salva associa os totais automaticamente | Transação D1 com a gravação da análise |
| Pagamento | Assinatura preparada no Worker | Mantida política comercial de R$ 19,90/mês | Testes simulados; credenciais e teste externo pendentes, conforme ASSINATURAS.md |

## Operação dos dados

Aplicar cloudflare/migration/project_references.sql antes de disponibilizar esta versão. A migração cria duas tabelas e preserva a estrutura anterior. Fazer backup privado e validar a restauração antes de aplicar em produção. Configurar REFERENCE_SECRET com pelo menos 32 caracteres aleatórios como segredo do Worker. Ausência da chave desabilita as referências. O fluxo avulso continua independente. Rollback da aplicação pode usar a versão anterior do Worker, sem apagar tabelas.

O usuário escolhe a origem e confirma a prévia. O servidor armazena assinaturas HMAC-SHA-256 específicas por conta e projeto e nunca devolve essa coleção ao cliente. A comparação precisa de igualdade exata após remoção dos espaços externos. A tabela ativa guarda apenas a versão atual e admite até 10.000 linhas de entrada por referência, também sujeitas aos tetos do plano. A origem é texto fornecido pelo usuário e deve ser um nome de sistema, sem dados pessoais. Desativar impede a reutilização. Excluir remove a referência da base ativa; relatórios anteriores conservam metadados até a política de histórico ou exclusão do projeto. Os backups seguem a retenção configurada na hospedagem. Troca da chave exige reimportação e confirmação; a aplicação recusa correspondências com material da chave anterior.

## Limites da validação

As capturas e os fluxos autenticados usam navegador real, conta sintética e D1 local. Não medem indicadores no percentil 75 de visitantes reais. A validação completa de acessibilidade, recuperação de senha com caixa postal real, fontes de notícias externas, homologação do Mercado Pago e revisão de retenção de backups são etapas distintas. O site não oferece monitoramento agendado. Essa integração depende da validação de demanda, segurança e custo prevista na fase P3.

No resultado da conferência, a ação de consultar a Belle envia somente os quatro totais exibidos e uma pergunta sobre a próxima ação. O usuário inicia esse envio. A identificação de conflitos permanece determinística. A comparação longitudinal de fontes equivalentes e alertas por e-mail após conferências continuam pendentes.

Testes funcionais locais cobriram cadastro, definição e recuperação de senha com transporte de e-mail simulado e rejeição da segunda utilização do link. No navegador, foram exercitados login por senha, perfil, recarga, voltar/avançar e encerramento da sessão. Isso não comprova entrega de e-mail à caixa de entrada.

## Publicação de 4 de dezembro · painel, ferramentas e Guia

| Recurso e estado anterior | Alteração publicada | Verificação | Estado e pendência |
|---|---|---|---|
| Início e demonstração existentes | A demonstração com CSV passou para a primeira seção depois da abertura | HTML público, navegação, capturas | Publicado |
| Painel e consumo existentes | Ação principal ao lado do consumo real; ferramentas organizadas por tarefa | Conta sintética, temas claro e escuro, navegação | Publicado |
| Conferir, Oficina, Investigar e Evidências existentes | Cabeçalho com ação da ferramenta e ajuda expansível; acesso direto à área de trabalho | Rotas protegidas, primeira pintura, conferência no domínio público | Publicado |
| Guia existente | Índice, busca e tópicos em áreas separadas | Abertura por navegador, capturas desktop e celular | Publicado |
| Conta e administrador existentes | Acesso priorizado no celular, navegação do perfil separada, sete grupos expansíveis na administração | Login, perfil, sessão e rota de proprietário em ambiente isolado | Publicado |
| Conhecer, Notícias, Preços, Assinar e 404 existentes | Navegação do tour, filtros laterais no desktop, comparação de planos, resumo de assinatura e identidade compartilhada | Teste das rotas públicas e protegidas | Publicado; conteúdo de notícias depende das fontes externas |
| Recibo avulso anteriormente limitado a relatório local | JSON do servidor também para conferências com duas entradas avulsas. O D1 existente armazena as contagens e o escopo. O vínculo ao projeto exige contagens correspondentes ao recibo | Teste SQLite, autorização de consulta e limites de histórico | Funcional nas novas conferências; execuções antigas sem recibo persistido não ganham um retroativamente |
| Projeto e referência protegida existentes | Teste em produção com recarga, dois lotes e o mesmo identificador de versão da referência | Em 390 px, dois registros produziram um bloqueio; três produziram dois. Ambos tiveram um registro liberado. A requisição enviou apenas o novo lote e a versão | Funcional; projeto de teste removido |
| Assinatura parcialmente integrada | Aplicação de Assinaturas cadastrada. Gratuito e Premium usam as mesmas ferramentas. Premium custa R$ 19,90 por mês | Testes simulados de notificação, limites, cancelamento e estorno | Homologação no Mercado Pago pendente de acesso às contas de teste e pagamento aprovado no provedor |

O teste de navegador conferiu a primeira renderização e a navegação em 320, 375, 390, 768, 1024, 1280, 1440 e 1920 px. Passaram 23 testes Python e quatro testes de integração em Node. As metas de desempenho em visitantes reais e a conformidade integral com WCAG ainda precisam de medição independente.
