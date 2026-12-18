import type { SupabaseClient } from '@supabase/supabase-js'
import { Env, pluggy, pluggyKey } from './_lib'

const MAP: [RegExp, string][] = [
  [/food|restaurant|grocer|supermarket|delivery|bakery/i, 'Alimentação'],
  [/transport|taxi|ride|fuel|gas station|parking|toll/i, 'Transporte'],
  [/health|pharma|doctor|hospital/i, 'Saúde'],
  [/house|rent|utilit|electric|water|internet|telecom|mortgage/i, 'Moradia'],
  [/leisure|entertain|streaming|travel|gaming/i, 'Lazer'],
  [/educat|school|course/i, 'Educação'],
  [/shopping|clothing|electronics/i, 'Compras'],
]
function guess(cat: string, expense: boolean) {
  if (!expense) return /salary|wage|payroll/i.test(cat) ? 'Salário' : 'Outras receitas'
  return MAP.find(([re]) => re.test(cat))?.[1] ?? 'Outros'
}

export async function syncConnection(env: Env, db: SupabaseClient, conn: any, refresh = false) {
  const { data: log } = await db.from('fc_sync_logs')
    .insert({ user_id: conn.user_id, connection_id: conn.id }).select().single()
  try {
    const key = await pluggyKey(env)
    if (refresh) await pluggy(key, `/items/${conn.item_id}`, { method: 'PATCH', body: '{}' })
    const item = await pluggy(key, `/items/${conn.item_id}`)
    if (['LOGIN_ERROR', 'OUTDATED', 'ERROR'].includes(item.status))
      throw Object.assign(new Error(`Conexão expirada ou com erro (${item.status}). Reconecte a instituição.`), { expired: true })

    const { data: cats } = await db.from('fc_categories').select('id,name').eq('user_id', conn.user_id)
    const cid = (n: string) => cats?.find(c => c.name === n)?.id ?? null
    const from = new Date(Date.now() - (conn.last_sync_at ? 7 : 90) * 864e5).toISOString().slice(0, 10)
    const accounts = (await pluggy(key, `/accounts?itemId=${conn.item_id}`)).results ?? []

    let count = 0
    for (const acc of accounts) {
      let page = 1, total = 1
      do {
        const r = await pluggy(key, `/transactions?accountId=${acc.id}&from=${from}&pageSize=500&page=${page}`)
        total = r.totalPages ?? 1
        const rows = (r.results ?? []).map((t: any) => {
          const expense = t.type === 'DEBIT'
          const cat = String(t.category ?? '')
          return {
            user_id: conn.user_id, connection_id: conn.id, external_id: t.id,
            description: t.description || 'Sem descrição', amount: Math.abs(t.amount),
            type: expense ? 'expense' : 'income', date: String(t.date).slice(0, 10),
            status: 'paid', source: 'bank', is_transfer: /same person/i.test(cat),
            category_id: cid(guess(cat, expense)),
          }
        })
        // ignoreDuplicates: evita duplicar e preserva correções manuais de categoria
        if (rows.length) await db.from('fc_transactions')
          .upsert(rows, { onConflict: 'user_id,external_id', ignoreDuplicates: true })
        count += rows.length
      } while (++page <= total)
    }
    await db.from('fc_bank_connections').update({
      last_sync_at: new Date().toISOString(), status: 'connected',
      institution: item.connector?.name ?? conn.institution,
    }).eq('id', conn.id)
    await db.from('fc_sync_logs').update({ status: 'ok', imported: count }).eq('id', log!.id)
    return { count }
  } catch (e: any) {
    await db.from('fc_bank_connections').update({ status: e.expired ? 'expired' : 'error' }).eq('id', conn.id)
    await db.from('fc_sync_logs').update({ status: 'error', message: e.message }).eq('id', log!.id)
    throw e
  }
}
