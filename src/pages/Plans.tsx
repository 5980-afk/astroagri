import { AnimatePresence, LayoutGroup, motion } from 'framer-motion'
import { ArrowRight, Sparkles, Star } from 'lucide-react'
import { Fragment, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Header, PrimaryButton, Skeleton, StickyCta, stagger } from '../components/ui'
import type { PlanCode, RotationPlan } from '../data/types'
import { getPlans } from '../lib/api'
import { useAsync } from '../lib/useAsync'
import { useClimatology, usePlotLocation, useSoil } from '../lib/useSite'
import { scorePlan } from '../data/crops'
import { useApp } from '../state/AppState'
import { useSettings } from '../state/Settings'
import { MONTHS } from '../data/mock'

function PlanCard({ plan, selected, top, onSelect }: {
  plan: RotationPlan; selected: boolean; top: boolean; onSelect: () => void
}) {
  const { t, td } = useSettings()
  const period = (st: { start: number; length: number }) =>
    `${td(MONTHS[st.start % 12])}–${td(MONTHS[(st.start + st.length - 1) % 12])}`
  return (
    <motion.button
      layout
      onClick={onSelect}
      whileTap={{ scale: 0.98 }}
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ layout: { type: 'spring', stiffness: 300, damping: 30 } }}
      aria-pressed={selected}
      className={`relative w-full overflow-hidden rounded-[22px] p-4 text-left transition-colors duration-300 ${
        selected ? 'bg-brand text-white shadow-[0_14px_30px_-14px_rgba(31,74,39,0.8)]' : 'border border-line bg-surface'
      }`}
    >
      {selected && (
        <motion.div
          aria-hidden
          className="pointer-events-none absolute -top-16 -right-16 size-40 rounded-full bg-white/5"
          animate={{ scale: [1, 1.15, 1] }}
          transition={{ duration: 5, repeat: Infinity }}
        />
      )}
      <motion.div layout="position" className="mb-2.5 flex items-center justify-between">
        {selected ? (
          <span className="flex items-center gap-1 rounded-full bg-white/10 px-2.5 py-1 text-[11px] font-semibold">
            <Star size={11} fill="currentColor" /> {top ? t('plans.recommended') : t('plans.selected')} · {plan.code}
          </span>
        ) : (
          <span className="text-[12px] font-medium text-muted">{t('plans.option', { c: plan.code })}</span>
        )}
        <span className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${selected ? 'bg-lime text-brand' : 'bg-brand-soft text-brand'}`}>
          {selected ? t('plans.match', { p: plan.matchPct }) : `${plan.matchPct}%`}
        </span>
      </motion.div>

      {selected ? (
        <motion.div layout="position" className="flex items-start justify-between gap-1">
          {plan.steps.map((s, i) => (
            <Fragment key={s.crop}>
              {i > 0 && (
                <motion.span
                  initial={{ opacity: 0, x: -6 }}
                  animate={{ opacity: 0.7, x: 0 }}
                  transition={{ delay: 0.15 + i * 0.12 }}
                  className="mt-1"
                >
                  <ArrowRight size={16} />
                </motion.span>
              )}
              <motion.div
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.1 + i * 0.12 }}
              >
                <p className="text-[16px] font-bold">{td(s.crop)}</p>
                <p className="text-[11px] text-white/60">{period(s)}</p>
              </motion.div>
            </Fragment>
          ))}
        </motion.div>
      ) : (
        <motion.div layout="position">
          <p className="text-[15px] font-bold">{plan.steps.map((s) => td(s.crop)).join(' → ')}</p>
          <p className="mt-1 text-[12px] text-muted">{td(plan.tagline)}</p>
        </motion.div>
      )}

      <AnimatePresence initial={false}>
        {selected && (
          <motion.div
            initial={{ opacity: 0, height: 0, marginTop: 0 }}
            animate={{ opacity: 1, height: 'auto', marginTop: 16 }}
            exit={{ opacity: 0, height: 0, marginTop: 0 }}
            transition={{ duration: 0.3 }}
            className="overflow-hidden rounded-2xl bg-white/8 px-3.5 py-3"
            style={{ backgroundColor: 'rgba(255,255,255,0.08)' }}
          >
            <p className="flex items-center gap-1 text-[12.5px] font-semibold text-lime">
              <Sparkles size={13} /> {t('plans.why')}
            </p>
            <p className="mt-1 text-[12.5px] leading-relaxed text-white/85">{td(plan.reason)}</p>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.button>
  )
}

export default function PlansPage() {
  const { data: rawPlans, loading: plansLoading } = useAsync(getPlans)
  const { activePlan, setActivePlan, showToast } = useApp()
  const { t } = useSettings()
  const [selected, setSelected] = useState<PlanCode>(activePlan)
  const { plot, at } = usePlotLocation()
  const soil = useSoil(at)
  const clim = useClimatology(at)
  const ready = !plansLoading && !soil.loading && !clim.loading && rawPlans != null && plot != null

  const ranked = useMemo(() => {
    if (!ready || !rawPlans || !plot) return null
    const site = {
      ph: soil.data?.ph ?? null,
      bucket: soil.data?.bucket ?? null,
      annualRainMm: clim.data?.annualRainMm ?? null,
      goals: plot.goals,
    }
    const scored = rawPlans.map((p) => {
      const s = scorePlan(p, site)
      return { plan: { ...p, matchPct: s.pct }, real: s.basedOnRealData }
    })
    return scored.sort((a, b) => b.plan.matchPct - a.plan.matchPct)
  }, [ready, rawPlans, plot, soil.data, clim.data])
  const data = ranked?.map((r) => r.plan) ?? null
  const basedOnReal = ranked?.some((r) => r.real) ?? false
  const loading = !ranked
  const nav = useNavigate()

  const onAdd = () => {
    setActivePlan(selected)
    showToast(t('plans.added', { c: selected }))
    setTimeout(() => nav('/calendar'), 500)
  }

  return (
    <motion.div variants={stagger} initial="hidden" animate="show" className="flex flex-1 flex-col">
      <Header title={t('plans.title')} subtitle={t('plans.subtitle')} />
      <div className="flex flex-1 flex-col gap-3 px-4">
        {basedOnReal && (
          <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="-mt-2 px-1 text-[11.5px] text-brand-2">
            {t('plans.realBasis')}
          </motion.p>
        )}
        {loading || !data ? (
          <>
            <Skeleton className="h-52" />
            <Skeleton className="h-24" />
            <Skeleton className="h-24" />
          </>
        ) : (
          <LayoutGroup>
            {data.map((p, i) => (
              <PlanCard key={p.code} plan={p} top={i === 0} selected={p.code === selected} onSelect={() => setSelected(p.code)} />
            ))}
          </LayoutGroup>
        )}
        <StickyCta>
          <PrimaryButton onClick={onAdd}>
            <AnimatePresence mode="wait" initial={false}>
              <motion.span
                key={selected}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                className="inline-block"
              >
                {t('plans.add', { c: selected })}
              </motion.span>
            </AnimatePresence>
          </PrimaryButton>
        </StickyCta>
      </div>
    </motion.div>
  )
}
