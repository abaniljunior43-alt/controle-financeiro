import { Env, admin, json } from '../../_lib'
import { syncConnection } from '../../_sync'

// Chamado pelo Worker agendado em workers/cron. Protegido por CRON_SECRET.
export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  if (!env.CRON_SECRET || request.headers.get('x-cron-secret') !== env.CRON_SECRET) return json({ error: 'Proibido' }, 403)
  const db = admin(env)
  const { data: conns } = await db.from('fc_bank_connections').select('*').neq('status', 'expired')
  let ok = 0, failed = 0
  for (const c of conns ?? []) { try { await syncConnection(env, db, c); ok++ } catch { failed++ } }
  return json({ ok, failed })
}
