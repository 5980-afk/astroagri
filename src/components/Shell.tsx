import { AnimatePresence, motion } from 'framer-motion'
import { AlertTriangle, CalendarDays, CheckCircle2, Home, Info, LineChart, ListFilter, Satellite, X } from 'lucide-react'
import { NavLink, useLocation } from 'react-router-dom'
import { getNotifications } from '../lib/api'
import { useAsync } from '../lib/useAsync'
import { useApp } from '../state/AppState'
import { useSettings } from '../state/Settings'
import type { Key } from '../i18n/dict'
import { Skeleton } from './ui'

const TABS: { to: string; label: Key; icon: typeof Home }[] = [
  { to: '/', label: 'nav.farm', icon: Home },
  { to: '/data', label: 'nav.data', icon: Satellite },
  { to: '/plans', label: 'nav.plans', icon: ListFilter },
  { to: '/simulate', label: 'nav.simulate', icon: LineChart },
  { to: '/calendar', label: 'nav.calendar', icon: CalendarDays },
]

const TONE_SETTING = { warn: 'weather', info: 'satellite', ok: 'soil' } as const

export function BottomNav() {
  const { pathname } = useLocation()
  const { t } = useSettings()
  if (pathname === '/map') return null
  return (
    <nav className="relative z-20 shrink-0 border-t border-line bg-surface/95 px-2 pt-2 pb-[max(env(safe-area-inset-bottom),14px)] backdrop-blur">
      <ul className="grid grid-cols-5">
        {TABS.map(({ to, label, icon: Icon }) => {
          const active = to === '/' ? pathname === '/' : pathname.startsWith(to)
          return (
            <li key={to}>
              <NavLink to={to} className="flex flex-col items-center gap-1 py-1" aria-current={active ? 'page' : undefined}>
                <motion.span
                  animate={{ y: active ? -1 : 0, scale: active ? 1.08 : 1 }}
                  transition={{ type: 'spring', stiffness: 400, damping: 22 }}
                  className={active ? 'text-brand' : 'text-muted'}
                >
                  <Icon size={19} strokeWidth={active ? 2.2 : 1.7} />
                </motion.span>
                <span className="relative px-3 py-0.5 text-[11px]">
                  {active && (
                    <motion.span
                      layoutId="nav-pill"
                      className="absolute inset-0 rounded-full bg-brand-soft"
                      transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                    />
                  )}
                  <span className={`relative whitespace-nowrap ${active ? 'font-semibold text-brand' : 'text-muted'}`}>{t(label)}</span>
                </span>
              </NavLink>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}

const toneIcon = {
  warn: <AlertTriangle size={16} className="text-amber-ink" />,
  info: <Info size={16} className="text-sky-ink" />,
  ok: <CheckCircle2 size={16} className="text-brand-2" />,
}

export function NotificationSheet() {
  const { notifOpen, setNotifOpen } = useApp()
  const { t, td, settings } = useSettings()
  const { data: all, loading } = useAsync(getNotifications)
  const data = all?.filter((n) => settings.notify[TONE_SETTING[n.tone]])
  return (
    <AnimatePresence>
      {notifOpen && (
        <>
          <motion.div
            className="absolute inset-0 z-40 bg-black/30"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setNotifOpen(false)}
          />
          <motion.div
            role="dialog"
            aria-label={t('common.notifications')}
            className="absolute inset-x-0 bottom-0 z-50 rounded-t-[28px] bg-surface px-5 pt-3 pb-8"
            initial={{ y: '100%' }}
            animate={{ y: 0 }}
            exit={{ y: '100%' }}
            transition={{ type: 'spring', stiffness: 320, damping: 34 }}
            drag="y"
            dragConstraints={{ top: 0, bottom: 0 }}
            dragElastic={{ top: 0, bottom: 0.6 }}
            onDragEnd={(_, i) => { if (i.offset.y > 80) setNotifOpen(false) }}
          >
            <div className="mx-auto mb-4 h-1 w-10 rounded-full bg-line" />
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-lg font-bold">{t('common.notifications')}</h2>
              <button onClick={() => setNotifOpen(false)} aria-label={t('common.close')} className="grid size-8 place-items-center rounded-full bg-bg">
                <X size={16} />
              </button>
            </div>
            <ul className="space-y-2">
              {loading || !data
                ? [0, 1, 2].map((i) => <Skeleton key={i} className="h-16" />)
                : data.length === 0
                  ? <p className="py-6 text-center text-[13px] text-muted">{t('common.noNotifications')}</p>
                  : data.map((n, i) => (
                    <motion.li
                      key={n.id}
                      initial={{ opacity: 0, x: 20 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: 0.1 + i * 0.06 }}
                      className="flex gap-3 rounded-2xl border border-line p-3"
                    >
                      <span className="mt-0.5">{toneIcon[n.tone]}</span>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-baseline justify-between gap-2">
                          <p className="text-[14px] font-semibold">{td(n.title)}</p>
                          <span className="shrink-0 text-[11px] text-faint">{td(n.time)}</span>
                        </div>
                        <p className="text-[12.5px] text-muted">{td(n.body)}</p>
                      </div>
                    </motion.li>
                  ))}
            </ul>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  )
}

export function Toast() {
  const { toast } = useApp()
  return (
    <AnimatePresence>
      {toast && (
        <motion.div
          key={toast}
          initial={{ opacity: 0, y: -20, scale: 0.95 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: -20, scale: 0.95 }}
          transition={{ type: 'spring', stiffness: 400, damping: 28 }}
          className="absolute inset-x-5 top-4 z-50 flex items-center gap-2 rounded-2xl bg-brand px-4 py-3 text-[13.5px] text-white shadow-lg"
          role="status"
        >
          <CheckCircle2 size={17} className="text-lime" />
          {toast}
        </motion.div>
      )}
    </AnimatePresence>
  )
}
