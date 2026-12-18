import { FormEvent, useState } from 'react'
import { supabase } from '../lib/supabase'

export default function Auth() {
  const [mode, setMode] = useState<'login' | 'signup' | 'forgot'>('login')
  const [email, setEmail] = useState(''); const [password, setPassword] = useState('')
  const [msg, setMsg] = useState(''); const [busy, setBusy] = useState(false)
  async function submit(e: FormEvent) {
    e.preventDefault(); setBusy(true); setMsg('')
    const redirectTo = location.origin + '/redefinir'
    const res = mode === 'login' ? await supabase.auth.signInWithPassword({ email, password })
      : mode === 'signup' ? await supabase.auth.signUp({ email, password, options: { emailRedirectTo: location.origin } })
      : await supabase.auth.resetPasswordForEmail(email, { redirectTo })
    setBusy(false)
    if (res.error) setMsg(res.error.message)
    else if (mode === 'signup') setMsg('Conta criada. Confirme o e-mail que enviamos para entrar.')
    else if (mode === 'forgot') setMsg('Enviamos um link para redefinir sua senha.')
  }
  return (
    <main className="grid min-h-screen md:grid-cols-2">
      <section className="hidden flex-col justify-between bg-petrol p-12 text-white md:flex">
        <h1 className="text-2xl font-bold">Controle Financeiro</h1>
        <p className="max-w-sm text-3xl font-semibold leading-snug">Seu dinheiro, em ordem, sem planilha.</p>
        <p className="text-sm text-white/70">Conecte seu banco, fale um gasto em voz alta e acompanhe tudo em um lugar.</p>
      </section>
      <section className="flex items-center justify-center p-6">
        <form onSubmit={submit} className="w-full max-w-sm space-y-4">
          <h2 className="text-xl font-semibold">{mode === 'login' ? 'Entrar' : mode === 'signup' ? 'Criar conta' : 'Recuperar senha'}</h2>
          <div><label className="label" htmlFor="e">E-mail</label><input id="e" className="input" type="email" required value={email} onChange={e => setEmail(e.target.value)} /></div>
          {mode !== 'forgot' && <div><label className="label" htmlFor="p">Senha</label><input id="p" className="input" type="password" minLength={8} required value={password} onChange={e => setPassword(e.target.value)} /></div>}
          {msg && <p role="status" className="text-sm text-brass">{msg}</p>}
          <button className="btn w-full" disabled={busy}>{mode === 'login' ? 'Entrar' : mode === 'signup' ? 'Criar conta' : 'Enviar link'}</button>
          <div className="flex justify-between text-sm text-slate-500">
            <button type="button" onClick={() => setMode(mode === 'login' ? 'signup' : 'login')} className="underline">{mode === 'login' ? 'Criar conta' : 'Já tenho conta'}</button>
            {mode === 'login' && <button type="button" onClick={() => setMode('forgot')} className="underline">Esqueci a senha</button>}
          </div>
        </form>
      </section>
    </main>
  )
}

export function ResetPassword() {
  const [password, setPassword] = useState(''); const [msg, setMsg] = useState('')
  async function submit(e: FormEvent) {
    e.preventDefault()
    const { error } = await supabase.auth.updateUser({ password })
    if (error) setMsg(error.message); else { setMsg('Senha atualizada.'); setTimeout(() => (location.href = '/'), 1200) }
  }
  return (
    <main className="flex min-h-screen items-center justify-center p-6">
      <form onSubmit={submit} className="w-full max-w-sm space-y-4">
        <h2 className="text-xl font-semibold">Nova senha</h2>
        <input className="input" type="password" minLength={8} required placeholder="Mínimo de 8 caracteres" value={password} onChange={e => setPassword(e.target.value)} />
        {msg && <p role="status" className="text-sm text-brass">{msg}</p>}
        <button className="btn w-full">Salvar senha</button>
      </form>
    </main>
  )
}
