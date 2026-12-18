import { Env, authenticate, json, pluggy, pluggyKey } from '../../_lib'
import { syncConnection } from '../../_sync'

const MAX_CONNECTIONS = 1 // uma conexão por usuário por enquanto; o modelo de dados já aceita várias

export const onRequestPost: PagesFunction<Env> = async ({ request, env, params }) => {
  const auth = await authenticate(request, env)
  if (!auth) return json({ error: 'Não autenticado' }, 401)
  const { user, db } = auth
  const body: any = await request.json().catch(() => ({}))
  try {
    const key = await pluggyKey(env)
    switch (params.action) {
      case 'connect-token': {
        const r = await pluggy(key, '/connect_token', { method: 'POST',
          body: JSON.stringify({ clientUserId: user.id, ...(body.itemId ? { itemId: body.itemId } : {}) }) })
        return json({ accessToken: r.accessToken })
      }
      case 'register': {
        const { data: existing } = await db.from('fc_bank_connections').select('item_id').eq('user_id', user.id)
        if ((existing?.length ?? 0) >= MAX_CONNECTIONS && !existing!.some(c => c.item_id === body.itemId))
          return json({ error: 'Por enquanto é possível conectar uma instituição por usuário.' }, 400)
        const item = await pluggy(key, `/items/${body.itemId}`)
        const { data: conn } = await db.from('fc_bank_connections').upsert(
          { user_id: user.id, item_id: body.itemId, institution: item.connector?.name, status: 'connected' },
          { onConflict: 'user_id,item_id' }).select().single()
        return json(await syncConnection(env, db, conn))
      }
      case 'sync': {
        const { data: conns } = await db.from('fc_bank_connections').select('*').eq('user_id', user.id)
        let total = 0
        for (const c of conns ?? []) total += (await syncConnection(env, db, c, !!body.refresh)).count
        return json({ count: total })
      }
      case 'disconnect': {
        const { data: c } = await db.from('fc_bank_connections').select('*').eq('user_id', user.id).eq('id', body.id).single()
        if (!c) return json({ error: 'Conexão não encontrada' }, 404)
        await pluggy(key, `/items/${c.item_id}`, { method: 'DELETE' }).catch(() => {})
        await db.from('fc_bank_connections').delete().eq('id', c.id) // lançamentos importados são mantidos
        return json({ ok: true })
      }
    }
    return json({ error: 'Ação inválida' }, 404)
  } catch (e: any) {
    return json({ error: e.message }, 500)
  }
}
