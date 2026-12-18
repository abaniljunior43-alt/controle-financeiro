import { useState } from 'react'
import { Download } from 'lucide-react'
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { brl, iso } from '../lib/supabase'
import { monthKey, real, total, useFinance } from '../lib/data'

export default function Reports() {
  const { cats, txs } = useFinance()
  const [m, setM] = useState(iso(new Date()).slice(0, 7))
  const paid = real(txs).filter(t => t.status === 'paid')
  const series = Array.from({ length: 12 }, (_, i) => iso(new Date(new Date().getFullYear(), new Date().getMonth() - 11 + i, 1)).slice(0, 7))
    .map(k => ({ m: k.slice(5) + '/' + k.slice(2, 4), Receitas: total(paid.filter(t => monthKey(t.date) === k), 'income'), Despesas: total(paid.filter(t => monthKey(t.date) === k), 'expense') }))
  const inM = paid.filter(t => monthKey(t.date) === m)
  const rows = cats.map(c => ({ c, v: total(inM.filter(t => t.category_id === c.id), c.kind) })).filter(r => r.v > 0).sort((a, b) => b.v - a.v)
  const csv = () => {
    const body = ['data;descricao;tipo;valor;categoria', ...inM.map(t => [t.date, `"${t.description.replace(/"/g, '""')}"`, t.type, t.amount.toFixed(2).replace('.', ','), cats.find(c => c.id === t.category_id)?.name ?? ''].join(';'))].join('\n')
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['\ufeff' + body], { type: 'text/csv' })); a.download = `extrato-${m}.csv`; a.click()
  }
  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between"><h1 className="text-2xl font-bold">Relatórios</h1><button className="btn-ghost" onClick={csv}><Download size={16} />Exportar CSV</button></div>
      <div className="card"><h2 className="mb-3 font-semibold">Receitas e despesas nos últimos 12 meses</h2>
        <ResponsiveContainer width="100%" height={260}><LineChart data={series}><CartesianGrid strokeDasharray="3 3" strokeOpacity={0.2} /><XAxis dataKey="m" fontSize={12} /><YAxis fontSize={12} width={60} tickFormatter={v => `${v / 1000}k`} /><Tooltip formatter={(v: number) => brl(v)} /><Line dataKey="Receitas" stroke="#2F9E83" strokeWidth={2} dot={false} /><Line dataKey="Despesas" stroke="#B4452F" strokeWidth={2} dot={false} /></LineChart></ResponsiveContainer></div>
      <div className="card"><div className="mb-3 flex items-center justify-between"><h2 className="font-semibold">Por categoria</h2><input type="month" className="input max-w-40" value={m} onChange={e => setM(e.target.value)} /></div>
        {rows.length ? <ul className="divide-y divide-slate-100 text-sm dark:divide-slate-800">{rows.map(r => <li key={r.c.id} className="flex justify-between py-2"><span>{r.c.name} <span className="text-slate-400">({r.c.kind === 'income' ? 'receita' : 'despesa'})</span></span><b>{brl(r.v)}</b></li>)}</ul> : <p className="text-sm text-slate-500">Sem movimentações neste mês.</p>}</div>
    </div>
  )
}
