import { createClient } from '@supabase/supabase-js'
export const supabase = createClient(import.meta.env.VITE_SUPABASE_URL, import.meta.env.VITE_SUPABASE_ANON_KEY)
export const brl = (n: number) => n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
export const iso = (d: Date) => d.toISOString().slice(0, 10)
export const fmtDate = (s: string) => s.split('-').reverse().join('/')

export async function api<T = any>(path: string, body: unknown = {}): Promise<T> {
  const { data } = await supabase.auth.getSession()
  const r = await fetch('/api/' + path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + data.session?.access_token },
    body: JSON.stringify(body),
  })
  const j = await r.json().catch(() => ({}))
  if (!r.ok) throw new Error(j.error || 'Algo deu errado. Tente de novo.')
  return j
}
