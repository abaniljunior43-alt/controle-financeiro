import { FormEvent, useState } from 'react'
import { brl, iso, supabase } from '../lib/supabase'
import { monthKey, real, total, useFinance } from '../lib/data'

export default function Planning() {
  const { cats, txs, goals, budgets, reload } = useFinance()
  const month = iso(new Date()).slice(0, 8) + '01'
  const [g, setG] = useState({ name: '', target_amount: '', deadline: '' }); const [b, setB] = useState({ category_id: '', limit_amount: '' })
  const addGoal = async (e: FormEvent) => { e.preventDefault(); await supabase.from('fc_goals').insert({ name: g.name, target_amount: Number(g.target_amount), deadline: g.deadline || null }); setG({ name: '', target_amount: '', deadline: '' }); reload() }
  const addBudget = async (e: FormEvent) => { e.preventDefault(); await supabase.from('fc_budgets').upsert({ category_id: b.category_id, month, limit_amount: Number(b.limit_amount) }, { onConflict: 'user_id,category_id,month' }); setB({ category_id: '', limit_amount: '' }); reload() }
  const deposit = async (id: string, cur: number) => { const v = Number((prompt('Quanto você guardou? (R$)') ?? '').replace(',', '.')); if (v > 0) { await supabase.from('fc_goals').update({ current_amount: cur + v }).eq('id', id); reload() } }
  const spent = (cid: string) => total(real(txs).filter(t => t.status === 'paid' && t.category_id === cid && monthKey(t.date) === month.slice(0, 7)), 'expense')
  const Bar = ({ pc, over }: { pc: number; over?: boolean }) => <div className="h-2 rounded bg-slate-200 dark:bg-slate-700"><div className={`h-2 rounded ${over ? 'bg-rust' : 'bg-mint'}`} style={{ width: Math.min(100, pc) + '%' }} /></div>
  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <section className="space-y-3"><h1 className="text-2xl font-bold">Metas</h1>
        <form onSubmit={addGoal} className="card grid grid-cols-2 gap-3"><input className="input col-span-2" required placeholder="Nome da meta (ex.: reserva de emergência)" value={g.name} onChange={e => setG({ ...g, name: e.target.value })} />
          <input className="input" required inputMode="decimal" placeholder="Valor alvo" value={g.target_amount} onChange={e => setG({ ...g, target_amount: e.target.value })} /><input type="date" className="input" value={g.deadline} onChange={e => setG({ ...g, deadline: e.target.value })} /><button className="btn col-span-2">Criar meta</button></form>
        {goals.map(x => <div key={x.id} className="card space-y-2"><div className="flex justify-between"><b>{x.name}</b><span className="text-sm">{brl(x.current_amount)} de {brl(x.target_amount)}</span></div><Bar pc={(x.current_amount / x.target_amount) * 100} />
          <div className="flex justify-between text-xs text-slate-500"><span>{x.deadline ? 'Até ' + x.deadline.split('-').reverse().join('/') : 'Sem prazo'}</span><span className="space-x-3"><button className="underline" onClick={() => deposit(x.id, x.current_amount)}>Adicionar valor</button><button className="underline" onClick={async () => { await supabase.from('fc_goals').delete().eq('id', x.id); reload() }}>Excluir</button></span></div></div>)}
        {!goals.length && <p className="text-sm text-slate-500">Nenhuma meta ainda.</p>}</section>
      <section className="space-y-3"><h2 className="text-2xl font-bold">Orçamento do mês</h2>
        <form onSubmit={addBudget} className="card grid grid-cols-2 gap-3"><select className="input" required value={b.category_id} onChange={e => setB({ ...b, category_id: e.target.value })}><option value="">Categoria</option>{cats.filter(c => c.kind === 'expense').map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
          <input className="input" required inputMode="decimal" placeholder="Limite mensal" value={b.limit_amount} onChange={e => setB({ ...b, limit_amount: e.target.value })} /><button className="btn col-span-2">Definir limite</button></form>
        {budgets.filter(x => x.month === month).map(x => { const s = spent(x.category_id), pc = (s / x.limit_amount) * 100; return <div key={x.id} className="card space-y-2"><div className="flex justify-between"><b>{cats.find(c => c.id === x.category_id)?.name}</b><span className={`text-sm ${pc > 100 ? 'text-rust' : ''}`}>{brl(s)} de {brl(x.limit_amount)}</span></div><Bar pc={pc} over={pc > 100} />{pc > 100 && <p className="text-xs text-rust">Limite ultrapassado em {brl(s - x.limit_amount)}.</p>}<button className="text-xs text-slate-500 underline" onClick={async () => { await supabase.from('fc_budgets').delete().eq('id', x.id); reload() }}>Remover</button></div> })}
        {!budgets.some(x => x.month === month) && <p className="text-sm text-slate-500">Defina um limite por categoria para este mês.</p>}</section>
    </div>
  )
}
