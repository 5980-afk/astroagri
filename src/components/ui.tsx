import { motion, type HTMLMotionProps } from 'framer-motion'
import { Bell, Settings2 } from 'lucide-react'
import type { ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { useApp } from '../state/AppState'
import { useSettings } from '../state/Settings'

export const stagger = {
  hidden: {},
  show: { transition: { staggerChildren: 0.07, delayChildren: 0.05 } },
}
export const rise = {
  hidden: { opacity: 0, y: 16 },
  show: { opacity: 1, y: 0, transition: { type: 'spring' as const, stiffness: 260, damping: 26 } },
}

export function Header({ title, subtitle }: { title: string; subtitle: string }) {
  const { setNotifOpen } = useApp()
  const { t } = useSettings()
  const nav = useNavigate()
  return (
    <motion.header variants={rise} className="flex items-start justify-between gap-3 px-5 pt-6 pb-4">
      <div className="min-w-0">
        <h1 className="text-[22px] font-bold leading-tight tracking-tight">{title}</h1>
        <p className="mt-0.5 text-[13px] text-muted">{subtitle}</p>
      </div>
      <div className="flex shrink-0 gap-2">
      <motion.button
        whileTap={{ scale: 0.88, rotate: 45 }}
        onClick={() => nav('/settings')}
        aria-label={t('common.settings')}
        className="grid size-10 place-items-center rounded-full border border-line bg-surface"
      >
        <Settings2 size={17} strokeWidth={2} />
      </motion.button>
      <motion.button
        whileTap={{ scale: 0.88 }}
        onClick={() => setNotifOpen(true)}
        aria-label={t('common.notifications')}
        className="relative grid size-10 shrink-0 place-items-center rounded-full border border-line bg-surface"
      >
        <motion.span
          animate={{ rotate: [0, -14, 12, -8, 0] }}
          transition={{ delay: 1.2, duration: 0.7, repeat: Infinity, repeatDelay: 6 }}
          className="grid"
        >
          <Bell size={17} strokeWidth={2} />
        </motion.span>
        <span className="absolute top-2 right-2.5 size-2 rounded-full bg-amber-ink ring-2 ring-surface" />
      </motion.button>
      </div>
    </motion.header>
  )
}

export function Card({ children, className = '', ...rest }: HTMLMotionProps<'section'> & { children: ReactNode }) {
  return (
    <motion.section
      variants={rise}
      className={`rounded-[22px] border border-line bg-surface p-4 ${className}`}
      {...rest}
    >
      {children}
    </motion.section>
  )
}

export function Badge({ children, tone = 'green' }: { children: ReactNode; tone?: 'green' | 'blue' | 'lime' }) {
  const cls = {
    green: 'bg-brand-soft text-brand',
    blue: 'bg-sky text-sky-ink',
    lime: 'bg-lime text-brand',
  }[tone]
  return <span className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${cls}`}>{children}</span>
}

export function Chip({ active, onClick, children }: { active: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <motion.button
      layout
      whileTap={{ scale: 0.92 }}
      onClick={onClick}
      aria-pressed={active}
      className={`rounded-full border px-3.5 py-2 text-[13px] transition-colors duration-200 ${
        active ? 'border-brand-2/30 bg-brand-soft font-semibold text-brand' : 'border-line bg-surface text-ink'
      }`}
    >
      {children}
    </motion.button>
  )
}

export function PrimaryButton({ children, onClick, loading }: { children: ReactNode; onClick: () => void; loading?: boolean }) {
  return (
    <motion.button
      whileTap={{ scale: 0.97 }}
      whileHover={{ y: -1 }}
      onClick={onClick}
      disabled={loading}
      className="relative h-[50px] w-full overflow-hidden rounded-2xl bg-brand text-[15px] font-semibold text-white shadow-[0_8px_20px_-8px_rgba(31,74,39,0.7)] disabled:opacity-90"
    >
      {loading ? (
        <span className="flex items-center justify-center gap-1.5">
          {[0, 1, 2].map((i) => (
            <motion.span
              key={i}
              className="size-1.5 rounded-full bg-white"
              animate={{ y: [0, -5, 0] }}
              transition={{ duration: 0.6, repeat: Infinity, delay: i * 0.12 }}
            />
          ))}
        </span>
      ) : children}
    </motion.button>
  )
}

/** Sticky footer that holds a CTA above the bottom nav */
export function StickyCta({ children }: { children: ReactNode }) {
  return (
    <div className="sticky bottom-0 z-10 -mx-4 mt-auto bg-gradient-to-t from-bg via-bg/95 to-bg/0 px-4 pt-6 pb-4">
      {children}
    </div>
  )
}

export function Skeleton({ className = '' }: { className?: string }) {
  return <div className={`shimmer rounded-xl ${className}`} />
}

export function SectionLabel({ children }: { children: ReactNode }) {
  return <p className="mb-2.5 text-[13px] font-medium text-muted">{children}</p>
}
