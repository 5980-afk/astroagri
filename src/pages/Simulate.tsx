import { motion } from 'framer-motion'
import { useState } from 'react'
import { BarChart } from '../components/charts/BarChart'
import { LineChart } from '../components/charts/LineChart'
import { Badge, Card, Header, Skeleton, stagger } from '../components/ui'
import type { PlanCode } from '../data/types'
import { getSimulation } from '../lib/api'
import { useAsync } from '../lib/useAsync'
import { useApp } from '../state/AppState'
import { useSettings } from '../state/Settings'

type T = ReturnType<typeof useSettings>['t']
const yearLabels = (n: number, t: T) => [t('sim.now'), ...Array.from({ length: n }, (_, i) => t('sim.year', { n: i + 1 }))]

/** Fit series to `n` years: trim, or extend with a damped trend */
function fitYears(values: number[], n: number, cap: number) {
  const out = values.slice(0, n + 1)
  while (out.length < n + 1) {
    const a = out[out.length - 1]
    const b = out[out.length - 2]
    out.push(Math.min(cap, Math.max(0, +(a + (a - b) * 0.6).toFixed(2))))
  }
  return out
}
const PLANS: PlanCode[] = ['A', 'B', 'C']

function Legend() {
  const { t } = useSettings()
  return (
    <div className="mt-1 flex gap-4 text-[10.5px] text-muted">
      <span className="flex items-center gap-1.5"><span className="h-0.5 w-4 rounded bg-brand" />{t('sim.legendPlan')}</span>
      <span className="flex items-center gap-1.5"><span className="h-0 w-4 border-t-2 border-dashed border-faint" />{t('sim.legendMono')}</span>
    </div>
  )
}

export default function SimulatePage() {
  const { activePlan } = useApp()
  const { t, td } = useSettings()
  const [plan, setPlan] = useState<PlanCode>(activePlan)
  const [years, setYears] = useState<3 | 5>(3)
  const { data, loading } = useAsync(() => getSimulation(plan), [plan])

  return (
    <motion.div variants={stagger} initial="hidden" animate="show" className="pb-6">
      <Header title={t('sim.title')} subtitle={t('sim.subtitle')} />

      <div className="mb-3 flex items-center justify-between px-4">
        <div className="flex gap-2">
          {PLANS.map((p) => {
            const active = p === plan
            return (
              <motion.button
                key={p}
                whileTap={{ scale: 0.9 }}
                onClick={() => setPlan(p)}
                className={`relative h-9 rounded-full border px-3.5 text-[13px] ${active ? 'border-brand-2/30 font-semibold text-brand' : 'border-line bg-surface'}`}
              >
                {active && (
                  <motion.span layoutId="sim-plan" className="absolute inset-0 rounded-full bg-brand-soft" transition={{ type: 'spring', stiffness: 400, damping: 30 }} />
                )}
                <span className="relative">{active ? t('sim.plan', { c: p }) : p}</span>
              </motion.button>
            )
          })}
        </div>
        <motion.button
          whileTap={{ scale: 0.9 }}
          onClick={() => setYears((y) => (y === 3 ? 5 : 3))}
          className="h-9 rounded-full border border-brand-2/30 bg-brand-soft px-3.5 text-[13px] font-semibold text-brand"
          aria-label={t('sim.toggleYears')}
        >
          <motion.span key={years} initial={{ rotateX: 90 }} animate={{ rotateX: 0 }} className="inline-block">
            {t('sim.years', { n: years })}
          </motion.span>
        </motion.button>
      </div>

      {loading || !data ? (
        <div className="space-y-3 px-4">
          <Skeleton className="h-52" /><Skeleton className="h-52" /><Skeleton className="h-52" />
        </div>
      ) : (
        <motion.div key={`${plan}-${years}`} variants={stagger} initial="hidden" animate="show" className="space-y-3 px-4">
          <Card>
            <div className="mb-2 flex items-center justify-between">
              <h2 className="text-[15px] font-semibold">{t('sim.soilHealth')}</h2>
              <Badge>+{data.soilHealth.delta}</Badge>
            </div>
            <LineChart
              min={0}
              max={100}
              yTicks={[0, 25, 50, 75, 100]}
              xLabels={yearLabels(years, t)}
              dots
              series={[
                { values: fitYears(data.soilHealth.mono, years, 100), color: '#a3aba6', dashed: true, width: 1.4 },
                { values: fitYears(data.soilHealth.plan, years, 100), color: '#1f4a27', fill: true },
              ]}
            />
            <Legend />
          </Card>

          <Card>
            <div className="mb-2 flex items-center justify-between">
              <h2 className="text-[15px] font-semibold">{t('sim.water')}</h2>
              <Badge tone="blue">{data.waterDelta}%</Badge>
            </div>
            <BarChart
              max={2000}
              yTicks={[0, 500, 1000, 1500, 2000]}
              data={data.water.map((w) => ({ label: td(w.crop), a: w.mono, b: w.plan }))}
            />
            <div className="mt-1 flex gap-4 text-[10.5px] text-muted">
              <span className="flex items-center gap-1.5"><span className="size-2.5 rounded-sm bg-[#cfd8d3]" />{t('sim.legendMono')}</span>
              <span className="flex items-center gap-1.5"><span className="size-2.5 rounded-sm bg-brand-2" />{t('sim.legendWater')}</span>
            </div>
          </Card>

          <Card>
            <div className="mb-2 flex items-center justify-between">
              <h2 className="text-[15px] font-semibold">{t('sim.yield')}</h2>
              <Badge>+{data.yield.delta}%</Badge>
            </div>
            <LineChart
              min={0}
              max={1.2}
              yTicks={[0, 0.3, 0.6, 0.9, 1.2]}
              xLabels={yearLabels(years, t)}
              dots
              series={[
                { values: fitYears(data.yield.mono, years, 1.2), color: '#a3aba6', dashed: true, width: 1.4 },
                { values: fitYears(data.yield.plan, years, 1.2), color: '#1f4a27', fill: true },
              ]}
            />
            <Legend />
          </Card>
        </motion.div>
      )}
    </motion.div>
  )
}
