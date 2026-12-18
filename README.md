# Controle Financeiro

React + TypeScript + Tailwind, Supabase (Auth, Postgres, RLS) e Cloudflare Pages (+ Functions).

## 1. Banco (Supabase existente)
Rode `supabase/migrations/001_controle_financeiro.sql` no SQL Editor. É aditivo: só cria tabelas `fc_*`.

## 2. Variáveis
- Build/Pages (públicas): `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`
- Secrets das Functions: `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `PLUGGY_CLIENT_ID`, `PLUGGY_CLIENT_SECRET`, `ANTHROPIC_API_KEY`, `CRON_SECRET` (opcional `ANTHROPIC_MODEL`)

## 3. Supabase Auth
Em Authentication > URL Configuration, adicione a URL do Pages (e `/redefinir`) como Redirect URL.

## 4. Deploy
`npm install && npm run deploy` (ou conecte o repositório ao Pages: build `npm run build`, saída `dist`).
Sincronização periódica: `cd workers/cron`, ajuste `APP_URL`, `npx wrangler secret put CRON_SECRET` e `npx wrangler deploy`.
