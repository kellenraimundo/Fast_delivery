# Fast Delivery API

API REST para gerenciamento de pedidos e pagamentos. O projeto permite cadastrar usuários, autenticar chamadas com JWT, criar pedidos, solicitar pagamentos pela Pagsmile e atualizar o estado dos pagamentos por webhook.

## Objetivo

Demonstrar um fluxo de pedidos e pagamentos com persistência em PostgreSQL, autenticação, validação de entrada, histórico de eventos e documentação interativa para consulta e teste da API.

## Tecnologias e arquitetura

- **Node.js e TypeScript** com **NestJS** para a API modular.
- **PostgreSQL** e **TypeORM** para persistência e migrations.
- **JWT/Passport** para autenticação Bearer; **bcrypt** para hash de senhas.
- **class-validator** e **class-transformer** para validação dos DTOs.
- **Swagger/OpenAPI** para documentar e testar os endpoints.
- **Axios** para chamadas HTTP à Pagsmile.
- **Jest e Supertest** para testes unitários e end-to-end.

O código é organizado por módulos de autenticação, usuários, pedidos, pagamentos e histórico. Controllers recebem requisições, services concentram regras de negócio e repositories TypeORM acessam o banco. Pagamentos usam o contrato `PaymentGateway`, com adapters separados para Pagsmile e mock selecionados pela configuração, seguindo Strategy e separação de responsabilidades.

## Requisitos

- Node.js compatível com a versão de TypeScript do projeto.
- npm.
- PostgreSQL.

## Instalação e execução local

```bash
npm install
cp .env.example .env
```

Configure as variáveis no `.env`. Crie o banco definido em `DB_DATABASE`; por exemplo, no `psql`:

```sql
CREATE DATABASE fast_delivery;
```

Aplique o schema antes de iniciar a API:

```bash
npm run migration:run
npm run start:dev
```

Por padrão, a API fica em `http://localhost:3000`. `PORT` pode alterar essa porta. Mantenha `DB_SYNCHRONIZE=false`; o schema é controlado pelas migrations.

### Migrations

- `npm run migration:show` lista migrations aplicadas e pendentes.
- `npm run migration:run` aplica migrations pendentes.
- `npm run migration:revert` reverte a última migration.
- `npm run migration:generate -- src/database/migrations/NomeDaMigration` gera uma migration a partir da diferença entre entidades e schema.

A migration inicial cria o schema completo. Revertê-la remove as tabelas e os dados associados; use `migration:revert` somente em banco descartável ou após backup.

## Variáveis de ambiente

O arquivo `.env.example` lista as variáveis disponíveis. Copie-o para `.env`, preencha a conexão do PostgreSQL e configure o JWT. Não coloque credenciais reais no Git.

| Variável                                      | Uso                                                                                                                                                                                                   |
| --------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `PORT`                                        | Porta HTTP; padrão `3000`.                                                                                                                                                                            |
| `DB_HOST`, `DB_PORT`                          | Host e porta do PostgreSQL; porta padrão `5432`.                                                                                                                                                      |
| `DB_USERNAME`, `DB_PASSWORD`, `DB_DATABASE`   | Credenciais e nome do banco; banco padrão `fast_delivery`.                                                                                                                                            |
| `DATABASE_URL`                                | String completa de conexão PostgreSQL. Quando preenchida, substitui `DB_HOST`, `DB_PORT`, `DB_USERNAME`, `DB_PASSWORD` e `DB_DATABASE`. Para Neon, use a conexão direta do painel com `sslmode=verify-full`. |
| `DB_SYNCHRONIZE`                              | Mantenha `false`; use migrations para alterar o schema.                                                                                                                                               |
| `JWT_SECRET`                                  | Segredo usado para assinar tokens. Configure um valor forte fora de desenvolvimento local.                                                                                                            |
| `JWT_EXPIRES_IN`                              | Validade do token, por exemplo `1h`.                                                                                                                                                                  |
| `PAGSMILE_MOCK`                               | `true` seleciona o mock local; `false` seleciona o adapter real.                                                                                                                                      |
| `PAGSMILE_BASE_URL`                           | Base da Pagsmile; sandbox: `https://gateway-test.pagsmile.com`.                                                                                                                                       |
| `PAGSMILE_APP_ID`, `PAGSMILE_SECURITY_KEY`    | Identificação e chave de segurança Pagsmile. No mock, use apenas valores fictícios locais; no adapter real, use credenciais de sandbox emitidas para o lojista.                                       |
| `PAGSMILE_MERCHANT_ID`, `PAGSMILE_SECRET_KEY` | Nomes alternativos aceitos pelo código para compatibilidade.                                                                                                                                          |
| `PAGSMILE_REGION`                             | Região Pagsmile, como `BRA`.                                                                                                                                                                          |
| `PAGSMILE_NOTIFY_URL`                         | URL de callback enviada à Pagsmile. No mock local não precisa ser pública; no modo real configure uma URL pública acessível terminada em `/webhooks/pagsmile`.                                        |

Para executar localmente sem conta de lojista, configure no `.env`:

```ini
PAGSMILE_MOCK=true
PAGSMILE_APP_ID=mock_app_id_123456
PAGSMILE_SECURITY_KEY=mock_secret_key_for_local_testing_only
PAGSMILE_NOTIFY_URL=http://localhost:3000/webhooks/pagsmile
```

Esses valores são fictícios e não devem ser usados com `PAGSMILE_MOCK=false`.
O `.env.example` é apenas para execução local; antes de publicar a aplicação, substitua o segredo JWT e configure `PAGSMILE_MOCK=false` com credenciais próprias. Não publique uma instância que esteja processando pagamentos com o mock.

## Integração e fluxo de pagamento

A integração escolhida é **Pagsmile Payin com checkout hospedado**. O adapter real envia um `POST /trade/create` com autenticação Basic, salva os identificadores e a resposta do gateway, e devolve a URL/instruções de pagamento.

1. O usuário cria uma conta e recebe um token Bearer.
2. O usuário autenticado cria um pedido em `POST /orders`; o total é calculado pela API a partir dos itens enviados.
3. O usuário cria um pagamento em `POST /payments`, informando o `orderId` retornado, uma `returnUrl`, o CPF e, opcionalmente, o método.
4. O pagamento fica `PENDING` e o pedido `PAYMENT_PENDING` enquanto aguarda confirmação.
5. A Pagsmile envia `POST /webhooks/pagsmile` com `Pagsmile-Signature`. A API valida HMAC-SHA256 sobre o corpo HTTP original, atualiza o pagamento e o pedido e registra o evento no histórico. O processamento repetido do mesmo estado é idempotente.

Com `PAGSMILE_MOCK=true`, não há chamadas externas. A resposta de `POST /payments` contém um `mockWebhook` com corpo e assinatura de teste. Envie o corpo exatamente como retornado e a assinatura no header para simular a confirmação.

Com `PAGSMILE_MOCK=false`, são necessárias credenciais reais de sandbox da Pagsmile. O adapter segue o contrato do checkout, mas a transação real não foi validada neste projeto por falta de credenciais de lojista. Para produção, use as credenciais e a URL de produção fornecidas pela Pagsmile.

O projeto não possui catálogo de produtos; por isso, o preço unitário chega na criação do pedido. Em produção, os preços devem vir de um catálogo confiável no servidor.

## Swagger e teste manual

O Swagger UI está em [`http://localhost:3000/api/docs`](http://localhost:3000/api/docs). Para testar:

1. Execute a API e abra o Swagger UI.
2. Use `POST /auth/sign-up` para criar um usuário ou `POST /auth/sign-in` para autenticar. Copie `accessToken` da resposta.
3. Clique em **Authorize** e informe o token Bearer.
4. Crie um pedido em `POST /orders` e use o `orderId` retornado em `POST /payments`.
5. No modo mock, copie `mockWebhook.body` e o valor de `mockWebhook.headers.Pagsmile-Signature` da resposta de pagamento.
6. Em `POST /webhooks/pagsmile`, cole o corpo sem reformatá-lo e informe `Pagsmile-Signature` no campo de header documentado no Swagger. O webhook é público e não exige token.
7. Consulte `GET /payments/:id`, `GET /orders/:id` e `GET /history` para verificar o estado final e o evento registrado.

Rotas principais:

| Método | Rota                 | Acesso                          | Descrição                             |
| ------ | -------------------- | ------------------------------- | ------------------------------------- |
| `POST` | `/auth/sign-up`      | Público                         | Cadastro e emissão de token.          |
| `POST` | `/auth/sign-in`      | Público                         | Login e emissão de token.             |
| `GET`  | `/users/me`          | Bearer                          | Perfil do usuário autenticado.        |
| `POST` | `/orders`            | Bearer                          | Cria um pedido.                       |
| `GET`  | `/orders`            | Bearer                          | Lista os pedidos do usuário.          |
| `GET`  | `/orders/:id`        | Bearer                          | Consulta um pedido.                   |
| `POST` | `/payments`          | Bearer                          | Cria um pagamento para um pedido.     |
| `GET`  | `/payments`          | Bearer                          | Lista os pagamentos do usuário.       |
| `GET`  | `/payments/:id`      | Bearer                          | Consulta um pagamento.                |
| `POST` | `/webhooks/pagsmile` | Público, assinatura obrigatória | Callback de atualização do pagamento. |
| `GET`  | `/history`           | Bearer                          | Lista o histórico de pagamentos.      |
| `GET`  | `/history/:id`       | Bearer                          | Consulta um evento do histórico.      |

Os endpoints documentam schemas, exemplos e respostas HTTP no OpenAPI, incluindo respostas de sucesso e erros como `400`, `401`, `404`, `409`, `502` e `503`, conforme cada rota.

## Testes

Execute os testes unitários:

```bash
npm test -- --runInBand
```

Execute os testes end-to-end:

```bash
npm run test:e2e -- --runInBand
```

O teste e2e cobre a criação do pedido, criação do pagamento mock, callback assinado, atualização para `PAID` e idempotência do webhook. Para manter o teste isolado, os repositories são simulados em memória; ele não testa SQL/PostgreSQL nem substitui uma validação real com credenciais sandbox.

Para verificar a compilação:

```bash
npm run build
```

## Uso de inteligência artificial

OpenAI Codex foi usado como ferramenta de apoio para implementar e revisar partes do código, documentação e testes, além de auxiliar na análise de erros. A IA não é executada como parte da aplicação. Os testes mock/e2e foram executados; a integração real com a Pagsmile não foi comprovada sem credenciais de lojista.

## Deploy

A API não está hospedada no momento. Para desenvolvimento e avaliação local, use `http://localhost:3000` e o Swagger UI em `/api/docs`.
