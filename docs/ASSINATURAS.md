# Assinaturas e sandbox do Mercado Pago

## Estado publicado
O checkout permanece indisponível sem as credenciais do vendedor. O botão e o retorno do checkout nunca concedem acesso por si mesmos. Os registros de cortesia, cupom e Pix antigos continuam válidos até o vencimento registrado. A mensalidade recorrente custa R$ 19,90 em BRL.

## Configuração de teste
1. Criar ou selecionar a aplicação do vendedor no painel brasileiro do Mercado Pago Developers. Obter o Access Token válido para o cenário de teste de Assinaturas e o identificador numérico do vendedor correspondente. Usar comprador de teste diferente do vendedor e o meio de pagamento de teste indicado pelo provedor.
2. No Worker Cloudflare que atende o Pages, instalar como secrets **MP_ACCESS_TOKEN** e **MP_WEBHOOK_SECRET**. A segunda chave é a assinatura secreta do webhook da aplicação. Nunca gravar as chaves no Git nem enviá-las por chat.
3. Configurar **MP_MODE=sandbox**, **MP_COLLECTOR_ID** com o ID do vendedor, **MP_TEST_MEMBER_ID** com o ID da conta de QA do site e **MP_TEST_BUYER_EMAIL** com o comprador de teste do Mercado Pago. Somente essa conta do site pode iniciar o checkout durante o teste. Manter **MP_LIVE_VERIFIED** ausente.
4. No Mercado Pago cadastrar o endpoint HTTPS do ambiente. No domínio atual ele é https://apagoumesmo.pages.dev/api/billing/webhook. Habilitar os tópicos payment, subscription_preapproval e subscription_authorized_payment. O identificador chega em data.id. O Worker valida x-signature, x-request-id e timestamp com HMAC SHA-256 e consulta os recursos diretamente em api.mercadopago.com. A credencial, moeda, valor, referência do cliente e associação entre autorização e pagamento devem corresponder ao registro.
5. Abrir /assinar/ com a conta de QA, iniciar checkout e concluir no ambiente autorizado para testes do provedor. Verificar se um novo clique recupera a mesma assinatura, se o retorno continua sem acesso enquanto o pagamento está pendente e se o primeiro débito aprovado libera o plano. A área de assinatura apresenta status, próxima cobrança quando disponível, período pago e histórico.
6. Verificar reenvio de evento, falha no débito, atualização de pagamento, cancelamento e estorno pelos fluxos de teste suportados pelo Mercado Pago. Confirmar que o cancelamento desabilita a renovação e que o vencimento encerra o acesso. Registrar apenas IDs técnicos e resultados no relatório de teste. Investigar qualquer divergência antes de habilitar produção.
7. Somente após aprovação do sandbox: configurar a aplicação e assinatura de webhook de produção, o vendedor correspondente, MP_MODE=live e MP_LIVE_VERIFIED=yes. A base distingue transações sandbox e live. Não reutilizar credenciais nem aprovações de teste.

## Dados e limites
CSV e JSON da área autenticada são processados temporariamente no Worker. O cliente recebe o resultado. D1 armazena contagens, horário e conta. O envio voluntário de arquivo ao administrador é um fluxo separado. A demonstração pública e o laboratório fictício permanecem locais. A quantidade mensal usa UTC. O servidor verifica os arquivos, conta registros e reserva o uso com escrita condicional no D1. Limites comerciais gratuitos podem ser ajustados pela administração. Os tetos técnicos publicados são 8 MiB por arquivo e 100.000 registros. Os downloads de um resultado já analisado não fazem nova cobrança de uso.

## Testes reproduzíveis
A partir de sites/apagou-mesmo executar node --test cloudflare/billing.test.mjs. As respostas do Mercado Pago nesses testes são simuladas. Aplicar as migrações billing.sql, project_checks.sql e billing_events.sql em um banco de teste independente para desenvolvimento. O laboratório legado tem a suíte pytest na raiz.

Documentação oficial: https://www.mercadopago.com.br/developers/pt/reference/subscriptions/_preapproval/post e https://www.mercadopago.com.br/developers/pt/reference/subscriptions/_authorized_payments_id/get.
