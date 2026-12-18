import { useCallback, useEffect, useState } from 'react'
import { supabase } from './supabase'

export type Cat = { id: string; name: string; kind: 'income' | 'expense'; color: string }
export type Tx = { id: string; description: string; amount: number; type: 'income' | 'expense'; date: string; status: 'paid' | 'pending'; category_id: string | null; is_transfer: boolean; source: string }
export type Goal = { id: string; name: string; target_amount: number; current_amount: number; deadline: string | null }
export type Budget = { id: string; category_id: string; month: string; limit_amount: number }

export function useFinance() {
  const [cats, setCats] = useState<Cat[]>([]); const [txs, setTxs] = useState<Tx[]>([])
  const [goals, setGoals] = useState<Goal[]>([]); const [budgets, setBudgets] = useState<Budget[]>([])
  const [loading, setLoading] = useState(true)
  const reload = useCallback(async () => {
    let c = (await supabase.from('fc_categories').select('*').order('name')).data ?? []
    if (!c.length) { await supabase.rpc('fc_seed_defaults'); c = (await supabase.from('fc_categories').select('*').order('name')).data ?? [] }
    const [t, g, b] = await Promise.all([
      supabase.from('fc_transactions').select('*').order('date', { ascending: false }).limit(5000),
      supabase.from('fc_goals').select('*').order('created_at'),
      supabase.from('fc_budgets').select('*'),
    ])
    setCats(c as Cat[]); setTxs((t.data ?? []).map(x => ({ ...x, amount: Number(x.amount) })) as Tx[])
    setGoals((g.data ?? []).map(x => ({ ...x, target_amount: Number(x.target_amount), current_amount: Number(x.current_amount) })) as Goal[])
    setBudgets((b.data ?? []).map(x => ({ ...x, limit_amount: Number(x.limit_amount) })) as Budget[])
    setLoading(false)
  }, [])
  useEffect(() => { reload() }, [reload])
  return { cats, txs, goals, budgets, loading, reload }
}

// Lançamentos efetivos: ignora transferências entre contas próprias.
export const real = (txs: Tx[]) => txs.filter(t => !t.is_transfer)
export const total = (txs: Tx[], type: 'income' | 'expense') => txs.filter(t => t.type === type).reduce((s, t) => s + t.amount, 0)
export const monthKey = (d: string) => d.slice(0, 7)
