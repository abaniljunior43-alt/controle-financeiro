import { useCallback, useEffect, useState } from 'react'
import { PluggyConnect } from 'react-pluggy-connect'
import { Landmark, RefreshCw, Unplug } from 'lucide-react'
import { api, supabase } from '../lib/supabase'

const label: Record<string, string> = { connected: 'Conectado', expired: 'Expirada: reconecte', error: 'Com erro' }

export default function Banking() {
  const [conns, setConns] = useState<any[]>([]); const [logs, setLogs] = useState<any[]>([])
  const [token, setToken] = useState<string | null>(null); const [itemId, setItemId] = useState<string | undefined>()
  const [busy, setBusy] = useState(false); const [msg, setMsg] = useState('')
  const load = useCallback(async () => {
    setConns((await supabase.from('fc_bank_connections').select('*')).data ?? [])
    setLogs((await supabase.from('fc_sync_logs').select('*').order('started_at', { ascending: false }).limit(10)).data ?? [])
  }, [])
  useEffect(() => { load() }, [load])
  const run = async (fn: () => Promise<void>) => { setBusy(true); setMsg(''); try { await fn() } catch (e: any) { setMsg(e.message) } setBusy(false); load() }
  const connect = (existing?: string) => run(async () => { setItemId(existing); setToken((await api('pluggy/connect-token', { itemId: existing })).accessToken) })
  const sync = (refresh: boolean) => run(async () => { const r = await api('pluggy/sync', { refresh }); setMsg(`${r.count} movimentações processadas.`) })
  const disconnect = (id: string) => { if (confirm('Desconectar? Os lançamentos já importados são mantidos.')) run(async () => { await api('pluggy/disconnect', { id }) }) }
  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-bold">Conexão bancária</h1>
      <p className="max-w-xl text-sm text-slate-500">A conexão usa o Open Finance pelo Pluggy. Você autoriza no ambiente do seu banco; o Controle Financeiro nunca vê nem guarda sua senha.</p>
      {msg && <p role="status" className="text-sm text-brass">{msg}</p>}
      {!conns.length && <button className="btn" disabled={busy} onClick={() => connect()}><Landmark size={16} />Conectar conta bancária</button>}
      {conns.map(c => (
        <div key={c.id} className="card flex flex-wrap items-center justify-between gap-3">
          <div><p className="font-semibold">{c.institution ?? 'Instituição'}</p>
            <p className={`text-sm ${c.status === 'connected' ? 'text-mint' : 'text-rust'}`}>{label[c.status] ?? c.status}{c.last_sync_at && <span className="text-slate-500"> · última sincronização {new Date(c.last_sync_at).toLocaleString('pt-BR')}</span>}</p></div>
          <div className="flex gap-2">
            {c.status !== 'connected' && <button className="btn" onClick={() => connect(c.item_id)}>Reconectar</button>}
            <button className="btn-ghost" disabled={busy} onClick={() => sync(true)}><RefreshCw size={14} />Atualizar agora</button>
            <button className="btn-ghost" onClick={() => disconnect(c.id)}><Unplug size={14} />Desconectar</button>
          </div>
        </div>))}
      <div className="card"><h2 className="mb-2 font-semibold">Histórico de sincronizações</h2>
        {logs.length ? <ul className="space-y-1 text-sm">{logs.map(l => <li key={l.id} className="flex justify-between gap-3"><span className="text-slate-500">{new Date(l.started_at).toLocaleString('pt-BR')}</span><span className={l.status === 'error' ? 'text-rust' : ''}>{l.status === 'ok' ? `${l.imported} movimentações` : l.status === 'error' ? l.message : 'em andamento'}</span></li>)}</ul> : <p className="text-sm text-slate-500">Nenhuma sincronização ainda.</p>}</div>
      {token && <PluggyConnect connectToken={token} updateItem={itemId} includeSandbox={false}
        onSuccess={({ item }: any) => { setToken(null); run(async () => { const r = await api('pluggy/register', { itemId: item.id }); setMsg(`Conectado. ${r.count} movimentações importadas.`) }) }}
        onError={(e: any) => { setToken(null); setMsg(e?.message ?? 'Não foi possível conectar.') }} onClose={() => setToken(null)} />}
    </div>
  )
}
