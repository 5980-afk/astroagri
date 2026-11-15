import { AnimatePresence, LayoutGroup, motion } from 'framer-motion'
import { AlertTriangle, ArrowRight, Check, Sparkles, Star } from 'lucide-react'
import { Fragment, useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Header, PrimaryButton, Skeleton, StickyCta, stagger } from '../components/ui'
import type { PlanCode, RotationPlan } from '../data/types'
import { getPlans } from '../lib/api'
import { useAsync } from '../lib/useAsync'
import { useClimatology, usePlotLocation, usePower, useSoil } from '../lib/useSite'
import { decide, moistureState, type Reason } from '../lib/engine'
import { topsoilSeries } from '../lib/datasources'
import type { Key } from '../i18n/dict'
import { useApp } from '../state/AppState'
import { useSettings } from '../state/Settings'
import { MONTHS, SOIL_BUCKET } from '../data/mock'

function useReasonText() {
  const { t, td, lang } = useSettings()
  const sep = lang === 'th' ? ' ' : ', '
  return (r: Reason) => {
    const crops = (r.crops ?? []).map((c) => td(c))
    return t(r.key as Key, { ...r.vars, crops: crops.join(sep), a: crops[0] ?? '', b: crops[1] ?? '' })
  }
}

function PlanCard({ plan, reasons, selected, top, onSelect }: {
  plan: RotationPlan; reasons: Reason[]; selected: boolean; top: boolean; onSelect: () => void
}) {
  const { t, td } = useSettings()
  const reasonText = useReasonText()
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
          {reasons[0] && (
            <p className={`mt-1.5 flex items-start gap-1 text-[11.5px] ${reasons[0].ok ? 'text-brand-2' : 'text-amber-ink'}`}>
              {reasons[0].ok ? <Check size={13} className="mt-0.5 shrink-0" /> : <AlertTriangle size={12} className="mt-0.5 shrink-0" />}
              {reasonText(reasons[0])}
            </p>
          )}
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
            {reasons.length ? (
              <ul className="mt-1.5 space-y-1.5">
                {reasons.map((r, i) => (
                  <motion.li
                    key={r.key + i}
                    initial={{ opacity: 0, x: -6 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: 0.15 + i * 0.08 }}
                    className="flex items-start gap-1.5 text-[12.5px] leading-snug text-white/90"
                  >
                    {r.ok ? (
                      <Check size={14} className="mt-0.5 shrink-0 text-lime" />
                    ) : (
                      <AlertTriangle size={13} className="mt-0.5 shrink-0 text-amber-300" />
                    )}
                    {reasonText(r)}
                  </motion.li>
                ))}
              </ul>
            ) : (
              <p className="mt-1 text-[12.5px] leading-relaxed text-white/85">{td(plan.reason)}</p>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </motion.button>
  )
}

export default function PlansPage() {
  const { data: rawPlans, loading: plansLoading } = useAsync(getPlans)
  const { activePlan, setActivePlan, showToast } = useApp()
  const [selected, setSelected] = useState<PlanCode>(activePlan)
  const { t, td, num } = useSettings()
  const { plot, at } = usePlotLocation()
  const soil = useSoil(at)
  const clim = useClimatology(at)
  const power = usePower(at)
  const ready = !plansLoading && !soil.loading && !clim.loading && !power.loading && rawPlans != null && plot != null

  const inputs = useMemo(() => {
    if (!plot) return null
    const wet = topsoilSeries(power.data).values
    const rain = power.data?.rain ?? []
    return {
      previousCrops: plot.crops,
      goals: plot.goals,
      ph: soil.data?.ph ?? null,
      bucket: SOIL_BUCKET[plot.soilType] ?? soil.data?.bucket ?? null,
      soilN: soil.data?.nGkg ?? null,
      annualRainMm: clim.data?.annualRainMm ?? null,
      topsoilWetness: wet.length ? wet.reduce((a, d) => a + d.value, 0) / wet.length : null,
      rain30dMm: rain.length ? rain.reduce((a, d) => a + d.value, 0) : null,
    }
  }, [plot, soil.data, clim.data, power.data])

  const ranked = useMemo(() => {
    if (!ready || !rawPlans || !inputs) return null
    return rawPlans.map((p) => decide(p, inputs)).sort((a, b) => b.pct - a.pct)
  }, [ready, rawPlans, inputs])
  const loading = !ranked
  const state = inputs ? moistureState(inputs) : null

  // when results first arrive, preselect the top-ranked plan
  const preselected = useRef(false)
  useEffect(() => {
    if (ranked && !preselected.current) {
      preselected.current = true
      setSelected(ranked[0].plan.code)
    }
  }, [ranked])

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
        {inputs && !loading && (
          <motion.section
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            className="-mt-1 rounded-[18px] border border-line bg-surface px-3.5 py-3"
          >
            <p className="mb-2 text-[12px] font-semibold text-muted">{t('plans.inputs')}</p>
            <div className="flex flex-wrap gap-1.5 text-[11.5px]">
              {[
                { text: `${t('plans.prev')}: ${inputs.previousCrops.length ? inputs.previousCrops.map((c) => td(c)).join(', ') : t('plans.none')}`, warn: false },
                inputs.topsoilWetness != null && state
                  ? { text: `${t(`plans.state.${state}` as Key)} · ${Math.round(inputs.topsoilWetness)}%`, warn: state !== 'ok' }
                  : null,
                inputs.rain30dMm != null ? { text: `${t('plans.rain30')} ${num(Math.round(inputs.rain30dMm))} mm`, warn: false } : null,
                inputs.ph != null ? { text: `pH ${num(inputs.ph, 1)}`, warn: false } : null,
                inputs.soilN != null ? { text: `N ${num(inputs.soilN, 2)} g/kg`, warn: false } : null,
                inputs.annualRainMm != null ? { text: `${num(inputs.annualRainMm)} mm/yr`, warn: false } : null,
              ]
                .filter((c): c is { text: string; warn: boolean } => c !== null)
                .map((c, i) => (
                  <motion.span
                    key={i}
                    initial={{ opacity: 0, scale: 0.9 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{ delay: i * 0.05 }}
                    className={`rounded-full px-2.5 py-1 ${c.warn ? 'bg-amber text-amber-ink' : 'bg-bg'}`}
                  >
                    {c.text}
                  </motion.span>
                ))}
            </div>
            <p className="mt-2 text-[10.5px] text-faint">
              {[
                power.data?.rainSource === 'gpm' ? 'NASA GPM IMERG' : null,
                topsoilSeries(power.data).source === 'smap' ? 'NASA SMAP' : null,
                'NASA POWER',
                'ISRIC SoilGrids',
                'FAO ECOCROP',
              ].filter(Boolean).join(' · ')}
            </p>
          </motion.section>
        )}
        {loading || !ranked ? (
          <>
            <Skeleton className="h-52" />
            <Skeleton className="h-24" />
            <Skeleton className="h-24" />
          </>
        ) : (
          <LayoutGroup>
            {ranked.map((d, i) => (
              <PlanCard
                key={d.plan.code}
                plan={d.plan}
                reasons={d.reasons}
                top={i === 0}
                selected={d.plan.code === selected}
                onSelect={() => setSelected(d.plan.code)}
              />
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
