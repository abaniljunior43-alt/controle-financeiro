import { useMemo, useState } from 'react'
import { Bar, BarChart, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis } from 'recharts'
import { brl, fmtDate, iso } from '../lib/supabase'
import { monthKey, real, total, useFinance } from '../lib/data'

const periods = ['Hoje', 'Esta semana', 'Este mês', '3 meses', '6 meses', 'Este ano', 'Personalizado'] as const
function range(p: string, a: string, b: string): [string, string] {
  const now = new Date(), end = iso(now)
  const back = (d: number) => iso(new Date(Date.now() - d * 864e5))
  switch (p) {
    case 'Hoje': return [end, end]
    case 'Esta semana': return [back(now.getDay()), end]
    case 'Este mês': return [end.slice(0, 8) + '01', end]
    case '3 meses': return [iso(new Date(now.getFullYear(), now.getMonth() - 2, 1)), end]
    case '6 meses': return [iso(new Date(now.getFullYear(), now.getMonth() - 5, 1)), end]
    case 'Este ano': return [`${now.getFullYear()}-01-01`, end]
    default: return [a || end, b || end]
  }
}

export default function Dashboard() {
  const { cats, txs, goals, loading } = useFinance()
  const [p, setP] = useState<string>('Este mês'); const [a, setA] = useState(''); const [b, setB] = useState('')
  const d = useMemo(() => {
    const all = real(txs), paid = all.filter(t => t.status === 'paid')
    const [from, to] = range(p, a, b)
    const inP = paid.filter(t => t.date >= from && t.date <= to)
    const today = iso(new Date()), wk = iso(new Date(Date.now() - new Date().getDay() * 864e5))
    const cm = today.slice(0, 7), pm = iso(new Date(new Date().getFullYear(), new Date().getMonth() - 1, 1)).slice(0, 7)
    const exp = (f: (t: typeof paid[0]) => boolean) => total(paid.filter(f), 'expense')
    const byCat = cats.filter(c => c.kind === 'expense').map(c => ({ name: c.name, color: c.color, value: total(inP.filter(t => t.category_id === c.id), 'expense') })).filter(x => x.value > 0)
    const months = Array.from({ length: 6 }, (_, i) => iso(new Date(new Date().getFullYear(), new Date().getMonth() - 5 + i, 1)).slice(0, 7))
    return {
      balance: total(paid, 'income') - total(paid, 'expense'), inc: total(inP, 'income'), exp: total(inP, 'expense'),
      day: exp(t => t.date === today), week: exp(t => t.date >= wk && t.date <= today),
      cur: exp(t => monthKey(t.date) === cm), prev: exp(t => monthKey(t.date) === pm),
      toPay: all.filter(t => t.status === 'pending' && t.type === 'expense'), toReceive: all.filter(t => t.status === 'pending' && t.type === 'income'),
      byCat, evo: months.map(m => ({ m: m.slice(5) + '/' + m.slice(2, 4), Receitas: total(paid.filter(t => monthKey(t.date) === m), 'income'), Despesas: total(paid.filter(t => monthKey(t.date) === m), 'expense') })),
    }
  }, [txs, cats, p, a, b])
  if (loading) return <p className="text-sm text-slate-500">Carregando…</p>
  const diff = d.prev ? ((d.cur - d.prev) / d.prev) * 100 : null
  const Stat = ({ l, v, tone }: { l: string; v: string; tone?: string }) => <div className="card"><p className="label">{l}</p><p className={`text-2xl font-bold ${tone ?? ''}`}>{v}</p></div>
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div><p className="label">Saldo atual</p><h1 className="text-4xl font-bold">{brl(d.balance)}</h1></div>
        <div className="flex flex-wrap gap-1.5">
          {periods.map(x => <button key={x} onClick={() => setP(x)} className={`rounded-lg px-3 py-1.5 text-xs ${p === x ? 'bg-petrol text-white dark:bg-mint dark:text-night' : 'btn-ghost'}`}>{x}</button>)}
        </div>
      </div>
      {p === 'Personalizado' && <div className="flex gap-2"><input type="date" className="input max-w-44" value={a} onChange={e => setA(e.target.value)} /><input type="date" className="input max-w-44" value={b} onChange={e => setB(e.target.value)} /></div>}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat l="Receitas no período" v={brl(d.inc)} tone="text-mint" /><Stat l="Despesas no período" v={brl(d.exp)} tone="text-rust" />
        <Stat l="Resultado do período" v={brl(d.inc - d.exp)} tone={d.inc - d.exp >= 0 ? 'text-mint' : 'text-rust'} /><Stat l="Gasto hoje" v={brl(d.day)} />
        <Stat l="Gasto na semana" v={brl(d.week)} /><Stat l="Gasto no mês" v={brl(d.cur)} />
        <div className="card col-span-2"><p className="label">Comparação com o mês anterior</p><p className="text-lg font-semibold">{diff === null ? 'Sem dados do mês anterior' : `${diff > 0 ? '+' : ''}${diff.toFixed(0)}% em despesas (${brl(d.prev)} no mês passado)`}</p></div>
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="card"><h2 className="mb-3 font-semibold">Gastos por categoria</h2>
          {d.byCat.length ? <div className="flex items-center gap-4"><ResponsiveContainer width="50%" height={200}><PieChart><Pie data={d.byCat} dataKey="value" innerRadius={50} outerRadius={85}>{d.byCat.map(c => <Cell key={c.name} fill={c.color} />)}</Pie><Tooltip formatter={(v: number) => brl(v)} /></PieChart></ResponsiveContainer>
            <ul className="flex-1 space-y-1 text-sm">{d.byCat.sort((x, y) => y.value - x.value).map(c => <li key={c.name} className="flex justify-between"><span><i className="mr-2 inline-block h-2 w-2 rounded-full" style={{ background: c.color }} />{c.name}</span><b>{brl(c.value)}</b></li>)}</ul></div>
            : <p className="text-sm text-slate-500">Sem despesas no período. Registre um gasto ou conecte seu banco.</p>}</div>
        <div className="card"><h2 className="mb-3 font-semibold">Evolução mensal</h2>
          <ResponsiveContainer width="100%" height={200}><BarChart data={d.evo}><XAxis dataKey="m" fontSize={12} tickLine={false} axisLine={false} /><Tooltip formatter={(v: number) => brl(v)} /><Bar dataKey="Receitas" fill="#2F9E83" radius={3} /><Bar dataKey="Despesas" fill="#B4452F" radius={3} /></BarChart></ResponsiveContainer></div>
      </div>
      <div className="grid gap-4 lg:grid-cols-3">
        {[['Contas a pagar', d.toPay], ['Próximas entradas', d.toReceive]].map(([t, list]: any) => (
          <div key={t} className="card"><h2 className="mb-2 font-semibold">{t}</h2>
            {list.length ? <ul className="space-y-1 text-sm">{list.slice(0, 5).map((x: any) => <li key={x.id} className="flex justify-between"><span>{x.description} <span className="text-slate-400">{fmtDate(x.date)}</span></span><b>{brl(x.amount)}</b></li>)}</ul> : <p className="text-sm text-slate-500">Nada pendente. Lance com status "pendente" no extrato.</p>}</div>))}
        <div className="card"><h2 className="mb-2 font-semibold">Metas</h2>
          {goals.length ? goals.slice(0, 4).map(g => { const pc = Math.min(100, (g.current_amount / g.target_amount) * 100); return <div key={g.id} className="mb-2 text-sm"><div className="flex justify-between"><span>{g.name}</span><span>{pc.toFixed(0)}%</span></div><div className="h-1.5 rounded bg-slate-200 dark:bg-slate-700"><div className="h-1.5 rounded bg-mint" style={{ width: pc + '%' }} /></div></div> }) : <p className="text-sm text-slate-500">Crie sua primeira meta em Metas.</p>}</div>
      </div>
    </div>
  )
}
