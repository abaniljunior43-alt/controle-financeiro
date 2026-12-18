import { Env, authenticate, json } from '../_lib'

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  const auth = await authenticate(request, env)
  if (!auth) return json({ error: 'Não autenticado' }, 401)
  const { user, db } = auth
  const { message, history = [] } = (await request.json()) as { message: string; history?: { role: string; content: string }[] }
  if (!message?.trim()) return json({ error: 'Mensagem vazia' }, 400)

  const today = new Date().toISOString().slice(0, 10)
  const since = new Date(Date.now() - 180 * 864e5).toISOString().slice(0, 10)
  const [{ data: cats }, { data: txs }] = await Promise.all([
    db.from('fc_categories').select('id,name,kind').eq('user_id', user.id),
    db.from('fc_transactions').select('description,amount,type,date,status,category_id,is_transfer')
      .eq('user_id', user.id).gte('date', since).order('date', { ascending: false }).limit(400),
  ])
  const name = (id: string | null) => cats?.find(c => c.id === id)?.name ?? 'Sem categoria'
  const context = (txs ?? []).filter(t => !t.is_transfer)
    .map(t => `${t.date}|${t.type === 'income' ? '+' : '-'}${t.amount}|${name(t.category_id)}|${t.description}|${t.status}`).join('\n')

  const system = `Você é o assistente do app Controle Financeiro. Responda em português do Brasil, de forma curta e clara.
Hoje é ${today}. Moeda: BRL. Categorias: ${(cats ?? []).map(c => `${c.name} (${c.kind === 'income' ? 'receita' : 'despesa'})`).join(', ')}.
Se a pessoa pedir para registrar uma receita ou despesa, preencha "transaction". Se faltar o valor, não registre e pergunte. Para "hoje"/"ontem" calcule a data. Use apenas categorias da lista.
Para perguntas sobre finanças, use SOMENTE os lançamentos abaixo (data|valor|categoria|descrição|status, últimos 180 dias). Se faltarem dados, diga isso; não invente números.
Responda SOMENTE com JSON: {"reply": string, "transaction": null | {"description": string, "amount": number, "type": "income"|"expense", "date": "YYYY-MM-DD", "category": string, "status": "paid"|"pending"}}
Lançamentos:\n${context || '(nenhum)'}`

  const r = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: { 'x-api-key': env.ANTHROPIC_API_KEY, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
    body: JSON.stringify({
      model: env.ANTHROPIC_MODEL || 'claude-sonnet-5-5', max_tokens: 800, system,
      messages: [...history.slice(-6), { role: 'user', content: message }],
    }),
  })
  const out: any = await r.json()
  if (!r.ok) return json({ error: out.error?.message ?? 'Falha ao consultar a IA' }, 502)
  const text: string = out.content?.find((b: any) => b.type === 'text')?.text ?? ''
  let parsed: any
  try { parsed = JSON.parse(text.replace(/```json|```/g, '').trim()) } catch { parsed = { reply: text, transaction: null } }

  let created = null
  const t = parsed.transaction
  if (t && Number(t.amount) > 0 && ['income', 'expense'].includes(t.type)) {
    const { data } = await db.from('fc_transactions').insert({
      user_id: user.id, description: String(t.description || 'Lançamento'), amount: Number(t.amount), type: t.type,
      date: /^\d{4}-\d{2}-\d{2}$/.test(t.date) ? t.date : today, status: t.status === 'pending' ? 'pending' : 'paid',
      category_id: cats?.find(c => c.name === t.category)?.id ?? null, source: 'assistant',
    }).select().single()
    created = data
  }
  return json({ reply: parsed.reply ?? 'Não consegui responder agora.', created })
}
