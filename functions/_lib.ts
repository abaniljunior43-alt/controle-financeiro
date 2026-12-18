import { createClient, SupabaseClient } from '@supabase/supabase-js'

export interface Env {
  SUPABASE_URL: string; SUPABASE_SERVICE_ROLE_KEY: string
  PLUGGY_CLIENT_ID: string; PLUGGY_CLIENT_SECRET: string
  ANTHROPIC_API_KEY: string; ANTHROPIC_MODEL?: string; CRON_SECRET?: string
}
export const json = (d: unknown, s = 200) =>
  new Response(JSON.stringify(d), { status: s, headers: { 'Content-Type': 'application/json' } })

export const admin = (env: Env): SupabaseClient =>
  createClient(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } })

export async function authenticate(req: Request, env: Env) {
  const token = (req.headers.get('Authorization') || '').replace('Bearer ', '')
  if (!token) return null
  const db = admin(env)
  const { data, error } = await db.auth.getUser(token)
  return error || !data.user ? null : { user: data.user, db }
}

export async function pluggyKey(env: Env): Promise<string> {
  const r = await fetch('https://api.pluggy.ai/auth', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ clientId: env.PLUGGY_CLIENT_ID, clientSecret: env.PLUGGY_CLIENT_SECRET }),
  })
  const j: any = await r.json()
  if (!j.apiKey) throw new Error('Falha ao autenticar no Pluggy. Confira PLUGGY_CLIENT_ID e PLUGGY_CLIENT_SECRET.')
  return j.apiKey
}
export const pluggy = (key: string, path: string, init: RequestInit = {}): Promise<any> =>
  fetch('https://api.pluggy.ai' + path, { ...init, headers: { 'X-API-KEY': key, 'Content-Type': 'application/json' } })
    .then(r => (r.status === 204 ? {} : r.json()))
