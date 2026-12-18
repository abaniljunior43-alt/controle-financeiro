import { FormEvent, useState } from 'react'
import { Trash2 } from 'lucide-react'
import { brl, fmtDate, iso, supabase } from '../lib/supabase'
import { useFinance } from '../lib/data'

export default function Transactions() {
  const { cats, txs, loading, reload } = useFinance()
  const [q, setQ] = useState(''); const [err, setErr] = useState('')
  const [f, setF] = useState({ description: '', amount: '', type: 'expense', date: iso(new Date()), status: 'paid', category_id: '' })
  async function add(e: FormEvent) {
    e.preventDefault(); setErr('')
    const { error } = await supabase.from('fc_transactions').insert({ ...f, amount: Number(f.amount.replace(',', '.')), category_id: f.category_id || null })
    if (error) return setErr(error.message)
    setF({ ...f, description: '', amount: '' }); reload()
  }
  const setCat = async (id: string, category_id: string) => { await supabase.from('fc_transactions').update({ category_id: category_id || null }).eq('id', id); reload() }
  const del = async (id: string) => { if (confirm('Excluir este lançamento?')) { await supabase.from('fc_transactions').delete().eq('id', id); reload() } }
  const list = txs.filter(t => t.description.toLowerCase().includes(q.toLowerCase()))
  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-bold">Extrato</h1>
      <form onSubmit={add} className="card grid gap-3 md:grid-cols-6">
        <div className="md:col-span-2"><label className="label">Descrição</label><input className="input" required value={f.description} onChange={e => setF({ ...f, description: e.target.value })} /></div>
        <div><label className="label">Valor</label><input className="input" required inputMode="decimal" value={f.amount} onChange={e => setF({ ...f, amount: e.target.value })} /></div>
        <div><label className="label">Tipo</label><select className="input" value={f.type} onChange={e => setF({ ...f, type: e.target.value })}><option value="expense">Despesa</option><option value="income">Receita</option></select></div>
        <div><label className="label">Data</label><input type="date" className="input" value={f.date} onChange={e => setF({ ...f, date: e.target.value })} /></div>
        <div><label className="label">Status</label><select className="input" value={f.status} onChange={e => setF({ ...f, status: e.target.value })}><option value="paid">Pago</option><option value="pending">Pendente</option></select></div>
        <div className="md:col-span-2"><label className="label">Categoria</label><select className="input" value={f.category_id} onChange={e => setF({ ...f, category_id: e.target.value })}><option value="">Sem categoria</option>{cats.filter(c => c.kind === f.type).map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select></div>
        <div className="flex items-end md:col-span-4 md:justify-end"><button className="btn">Adicionar lançamento</button></div>
        {err && <p className="text-sm text-rust md:col-span-6">{err}</p>}
      </form>
      <input className="input" placeholder="Buscar por descrição" value={q} onChange={e => setQ(e.target.value)} />
      <div className="card divide-y divide-slate-100 p-0 dark:divide-slate-800">
        {loading ? <p className="p-5 text-sm text-slate-500">Carregando…</p> : !list.length ? <p className="p-5 text-sm text-slate-500">Nenhum lançamento ainda. Adicione um acima ou conecte seu banco.</p> :
          list.slice(0, 300).map(t => (
            <div key={t.id} className="flex flex-wrap items-center gap-3 px-4 py-3 text-sm">
              <span className="w-20 text-slate-500">{fmtDate(t.date)}</span>
              <span className="min-w-40 flex-1">{t.description}{t.is_transfer && <em className="ml-2 text-xs text-brass">transferência própria</em>}{t.status === 'pending' && <em className="ml-2 text-xs text-brass">pendente</em>}{t.source !== 'manual' && <em className="ml-2 text-xs text-slate-400">{t.source === 'bank' ? 'banco' : 'assistente'}</em>}</span>
              <select aria-label="Categoria" className="input max-w-40 py-1" value={t.category_id ?? ''} onChange={e => setCat(t.id, e.target.value)}><option value="">Sem categoria</option>{cats.filter(c => c.kind === t.type).map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
              <b className={`w-28 text-right ${t.type === 'income' ? 'text-mint' : ''}`}>{t.type === 'income' ? '+' : '−'}{brl(t.amount)}</b>
              <button aria-label="Excluir" onClick={() => del(t.id)} className="text-slate-400 hover:text-rust"><Trash2 size={16} /></button>
            </div>))}
      </div>
    </div>
  )
}
