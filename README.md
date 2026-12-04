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

Exemplo de cadastro:

```json
{
  "email": "ana@example.com",
  "fullName": "Ana Silva",
  "password": "senha-forte-123"
}
```

O hash da senha é armazenado no banco; a senha em texto puro nunca é retornada pela API.
