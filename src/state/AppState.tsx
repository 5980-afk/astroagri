import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from 'react'
import type { PlanCode } from '../data/types'

interface AppState {
  activePlan: PlanCode
  setActivePlan: (c: PlanCode) => void
  notifOpen: boolean
  setNotifOpen: (v: boolean) => void
  toast: string | null
  showToast: (msg: string) => void
}

const Ctx = createContext<AppState | null>(null)

function readPlan(): PlanCode {
  try {
    const v = localStorage.getItem('activePlan')
    if (v === 'A' || v === 'B' || v === 'C') return v
  } catch { /* storage unavailable */ }
  return 'A'
}

export function AppStateProvider({ children }: { children: ReactNode }) {
  const [activePlan, setPlan] = useState<PlanCode>(readPlan)
  const [notifOpen, setNotifOpen] = useState(false)
  const [toast, setToast] = useState<string | null>(null)
  const timer = useRef<number | undefined>(undefined)

  const setActivePlan = useCallback((c: PlanCode) => {
    setPlan(c)
    try { localStorage.setItem('activePlan', c) } catch { /* ignore */ }
  }, [])

  const showToast = useCallback((msg: string) => {
    setToast(msg)
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => setToast(null), 2400)
  }, [])

  const value = useMemo(
    () => ({ activePlan, setActivePlan, notifOpen, setNotifOpen, toast, showToast }),
    [activePlan, setActivePlan, notifOpen, toast, showToast],
  )
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function useApp() {
  const v = useContext(Ctx)
  if (!v) throw new Error('useApp outside provider')
  return v
}
