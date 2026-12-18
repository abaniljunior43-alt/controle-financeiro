import { useEffect, useState } from 'react'
import { NavLink, Navigate, Route, Routes } from 'react-router-dom'
import type { Session } from '@supabase/supabase-js'
import { BarChart3, Landmark, LayoutDashboard, LogOut, Moon, Receipt, Sparkles, Sun, Target } from 'lucide-react'
import { supabase } from './lib/supabase'
import Auth, { ResetPassword } from './pages/Auth'
import Dashboard from './pages/Dashboard'
import Transactions from './pages/Transactions'
import Banking from './pages/Banking'
import Assistant from './pages/Assistant'
import Planning from './pages/Planning'
import Reports from './pages/Reports'

const nav = [
  { to: '/', label: 'Painel', icon: LayoutDashboard }, { to: '/extrato', label: 'Extrato', icon: Receipt },
  { to: '/banco', label: 'Banco', icon: Landmark }, { to: '/assistente', label: 'Assistente', icon: Sparkles },
  { to: '/planejamento', label: 'Metas', icon: Target }, { to: '/relatorios', label: 'Relatórios', icon: BarChart3 },
]

export default function App() {
  const [session, setSession] = useState<Session | null | undefined>(undefined)
  const [dark, setDark] = useState(document.documentElement.classList.contains('dark'))
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session))
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setSession(s))
    return () => data.subscription.unsubscribe()
  }, [])
  const toggle = () => { document.documentElement.classList.toggle('dark'); const d = document.documentElement.classList.contains('dark'); localStorage.setItem('theme', d ? 'dark' : 'light'); setDark(d) }

  if (session === undefined) return <div className="p-8 text-sm text-slate-500">Carregando…</div>
  return (
    <Routes>
      <Route path="/redefinir" element={<ResetPassword />} />
      <Route path="*" element={!session ? <Auth /> : (
        <div className="min-h-screen md:grid md:grid-cols-[220px_1fr]">
          <aside className="fixed inset-x-0 bottom-0 z-10 flex justify-around border-t border-slate-200 bg-white p-1 dark:border-slate-800 dark:bg-slab md:static md:flex-col md:justify-start md:gap-1 md:border-r md:border-t-0 md:p-4">
            <p className="mb-6 hidden px-3 text-lg font-bold text-petrol dark:text-mint md:block">Controle Financeiro</p>
            {nav.map(n => (
              <NavLink key={n.to} to={n.to} end={n.to === '/'} className={({ isActive }) => `flex flex-col items-center gap-0.5 rounded-lg px-2 py-1.5 text-[11px] md:flex-row md:gap-3 md:px-3 md:py-2 md:text-sm ${isActive ? 'bg-petrol/10 font-semibold text-petrol dark:bg-mint/15 dark:text-mint' : 'text-slate-500'}`}>
                <n.icon size={18} />{n.label}
              </NavLink>
            ))}
            <div className="mt-auto hidden gap-2 md:flex">
              <button className="btn-ghost" onClick={toggle} aria-label="Alternar tema">{dark ? <Sun size={16} /> : <Moon size={16} />}</button>
              <button className="btn-ghost" onClick={() => supabase.auth.signOut()}><LogOut size={16} />Sair</button>
            </div>
          </aside>
          <main className="mx-auto w-full max-w-6xl p-4 pb-24 md:p-8">
            <div className="mb-4 flex justify-end gap-2 md:hidden">
              <button className="btn-ghost" onClick={toggle} aria-label="Alternar tema">{dark ? <Sun size={16} /> : <Moon size={16} />}</button>
              <button className="btn-ghost" onClick={() => supabase.auth.signOut()}><LogOut size={16} />Sair</button>
            </div>
            <Routes>
              <Route index element={<Dashboard />} /><Route path="extrato" element={<Transactions />} />
              <Route path="banco" element={<Banking />} /><Route path="assistente" element={<Assistant />} />
              <Route path="planejamento" element={<Planning />} /><Route path="relatorios" element={<Reports />} />
              <Route path="*" element={<Navigate to="/" />} />
            </Routes>
          </main>
        </div>
      )} />
    </Routes>
  )
}
