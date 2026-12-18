import { FormEvent, useRef, useState } from 'react'
import { Mic, Send, Volume2 } from 'lucide-react'
import { api, brl } from '../lib/supabase'

type Msg = { role: 'user' | 'assistant'; content: string }
const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition

export default function Assistant() {
  const [msgs, setMsgs] = useState<Msg[]>([{ role: 'assistant', content: 'Oi! Diga um gasto ("gastei 45 no mercado hoje") ou pergunte ("quanto gastei com transporte este mês?").' }])
  const [text, setText] = useState(''); const [busy, setBusy] = useState(false)
  const [listening, setListening] = useState(false); const [speak, setSpeak] = useState(false)
  const end = useRef<HTMLDivElement>(null)

  async function send(e?: FormEvent, override?: string) {
    e?.preventDefault(); const content = (override ?? text).trim(); if (!content || busy) return
    const next: Msg[] = [...msgs, { role: 'user', content }]; setMsgs(next); setText(''); setBusy(true)
    try {
      const r = await api('assistant', { message: content, history: msgs.slice(1).map(m => ({ role: m.role, content: m.content })) })
      const extra = r.created ? ` Registrado: ${r.created.type === 'income' ? 'receita' : 'despesa'} de ${brl(Number(r.created.amount))}.` : ''
      setMsgs([...next, { role: 'assistant', content: r.reply + extra }])
      if (speak) speechSynthesis.speak(Object.assign(new SpeechSynthesisUtterance(r.reply), { lang: 'pt-BR' }))
    } catch (err: any) { setMsgs([...next, { role: 'assistant', content: err.message }]) }
    setBusy(false); setTimeout(() => end.current?.scrollIntoView({ behavior: 'smooth' }), 50)
  }
  function listen() {
    if (!SR) return alert('Seu navegador não suporta ditado por voz. Digite a mensagem.')
    const r = new SR(); r.lang = 'pt-BR'; r.onstart = () => setListening(true); r.onend = () => setListening(false)
    r.onresult = (e: any) => send(undefined, e.results[0][0].transcript); r.start()
  }
  return (
    <div className="flex h-[calc(100vh-9rem)] flex-col md:h-[calc(100vh-4rem)]">
      <div className="mb-3 flex items-center justify-between"><h1 className="text-2xl font-bold">Assistente</h1>
        <button className={`btn-ghost ${speak ? 'border-mint text-mint' : ''}`} onClick={() => setSpeak(!speak)}><Volume2 size={16} />Resposta em voz</button></div>
      <div className="card flex-1 space-y-3 overflow-y-auto">
        {msgs.map((m, i) => <p key={i} className={`max-w-[85%] whitespace-pre-wrap rounded-xl px-3 py-2 text-sm ${m.role === 'user' ? 'ml-auto bg-petrol text-white dark:bg-mint dark:text-night' : 'bg-slate-100 dark:bg-slate-800'}`}>{m.content}</p>)}
        {busy && <p className="text-sm text-slate-500">Pensando…</p>}<div ref={end} />
      </div>
      <form onSubmit={send} className="mt-3 flex gap-2">
        <button type="button" onClick={listen} aria-label="Falar" className={`btn-ghost ${listening ? 'border-rust text-rust' : ''}`}><Mic size={18} /></button>
        <input className="input" placeholder={listening ? 'Ouvindo…' : 'Escreva ou fale um gasto ou pergunta'} value={text} onChange={e => setText(e.target.value)} />
        <button className="btn" disabled={busy} aria-label="Enviar"><Send size={16} /></button>
      </form>
    </div>
  )
}
