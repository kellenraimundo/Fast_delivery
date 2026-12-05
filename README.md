# Fast Delivery API

API REST para usuários, pedidos e pagamentos, construída com NestJS e PostgreSQL.

## Configuração local

1. Instale as dependências com `npm install`.
2. Copie `.env.example` para `.env` e ajuste as credenciais do PostgreSQL e o `JWT_SECRET`.
3. Crie o banco indicado em `DB_DATABASE` no PostgreSQL. Para o valor do `.env.example`, execute `CREATE DATABASE fast_delivery;` no `psql` ou no pgAdmin.
4. Inicie em desenvolvimento com `npm run start:dev`.

`DB_SYNCHRONIZE=true` serve apenas para desenvolvimento local. Em produção, use migrations.

Sem `JWT_SECRET`, a aplicação usa um segredo local apenas fora de `NODE_ENV=production`; configure um segredo forte em qualquer ambiente publicado.

## Documentação

Swagger UI: `http://localhost:3000/api/docs`.

## Autenticação

- `POST /auth/sign-up` — cria usuário e retorna um Bearer token (`201 Created`).
- `POST /auth/sign-in` — autentica e retorna um Bearer token (`200 OK`).
- `GET /users/me` — retorna os dados da sessão; requer `Authorization: Bearer <token>`.

## Pagamentos Pagsmile

- `POST /orders` — cria um pedido com itens; o total é calculado no servidor.
- `GET /orders` e `GET /orders/:id` — consulta pedidos do usuário autenticado.
- `POST /payments` — cria pagamento pendente e retorna `checkoutUrl`; exige Bearer token.
- `GET /payments` — lista os pagamentos do usuário autenticado.
- `GET /payments/:id` — consulta um pagamento do próprio usuário.
- `POST /webhooks/pagsmile` — callback público validado pelo header `Pagsmile-Signature` sobre o corpo original.
- `GET /history` e `GET /history/:id` — consulta notificações/histórico do próprio usuário; exigem Bearer token.

Exemplo de `POST /orders` (com `Authorization: Bearer <token>`):

```json
{
  "currency": "BRL",
  "items": [{ "name": "Combo almoço", "unitPrice": "24.90", "quantity": 2 }]
}
```

Para pagar, envie o `orderId` retornado pelo pedido em `POST /payments`, junto com `returnUrl` e opcionalmente `method` (por exemplo, `PIX`):

```json
{
  "orderId": "29611942-8e90-49f9-a4a6-79a2a6a9434a",
  "returnUrl": "https://loja.example.com/pagamento/retorno",
  "method": "PIX",
  "customer": { "identifyNumber": "529.982.247-25" }
}
```

Preço unitário é recebido na criação do pedido porque o projeto ainda não tem um catálogo de produtos; em produção, o valor deve vir de um catálogo confiável no servidor.

Configure `PAGSMILE_APP_ID`, `PAGSMILE_SECURITY_KEY` (security key) e `PAGSMILE_NOTIFY_URL` no `.env`. Com `PAGSMILE_MOCK=true`, a API escolhe o gateway mock, que não faz chamadas externas e retorna dados de teste e `mockWebhook`. Para testar a confirmação, envie `mockWebhook.body` exatamente como recebido para `POST /webhooks/pagsmile`, com o header de `mockWebhook.headers`; o header é assinado e continua passando pela validação HMAC. Com `PAGSMILE_MOCK=false`, o adapter real usa Axios e autenticação Basic. A URL de callback real precisa ser pública. Use `https://gateway-test.pagsmile.com` no sandbox e `https://gateway.pagsmile.com` em produção.

Exemplo de cadastro:

```json
{
  "email": "ana@example.com",
  "fullName": "Ana Silva",
  "password": "senha-forte-123"
}
```

O hash da senha é armazenado no banco; a senha em texto puro nunca é retornada pela API.
