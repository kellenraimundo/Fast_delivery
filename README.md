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

- `POST /payments` — cria pagamento pendente e retorna `checkoutUrl`; exige Bearer token.
- `GET /payments` — lista os pagamentos do usuário autenticado.
- `GET /payments/:id` — consulta um pagamento do próprio usuário.
- `POST /payments/webhook` — callback público da Pagsmile, validado pelo header `Pagsmile-Signature` sobre o corpo original.
- `GET /history` e `GET /history/:id` — consulta notificações/histórico do próprio usuário; exigem Bearer token.

Exemplo de `POST /payments` (com `Authorization: Bearer <token>`):

```json
{
  "amount": "49.90",
  "currency": "BRL",
  "subject": "Pedido de almoço",
  "returnUrl": "https://loja.example.com/pagamento/retorno",
  "method": "PIX"
}
```

Configure `PAGSMILE_APP_ID`, `PAGSMILE_SECRET_KEY` (security key) e `PAGSMILE_NOTIFY_URL` no `.env`. O adapter envia a credencial Basic exigida pela Pagsmile; a URL de callback precisa ser pública para receber notificações. O exemplo usa o gateway de teste; troque `PAGSMILE_BASE_URL` para `https://gateway.pagsmile.com` em produção, junto das credenciais de produção.

Exemplo de cadastro:

```json
{
  "email": "ana@example.com",
  "fullName": "Ana Silva",
  "password": "senha-forte-123"
}
```

O hash da senha é armazenado no banco; a senha em texto puro nunca é retornada pela API.
