import { motion } from 'framer-motion'
import { CloudRain, Droplet, Thermometer } from 'lucide-react'
import type { ReactNode } from 'react'
import { CountUp } from '../components/charts/CountUp'
import { Gauge, MeterBar } from '../components/charts/Gauge'
import { LineChart } from '../components/charts/LineChart'
import { Badge, Card, Header, Skeleton, rise, stagger } from '../components/ui'
import { mockPlot } from '../data/mock'
import { getSatellite } from '../lib/api'
import { useAsync } from '../lib/useAsync'
import { useSettings } from '../state/Settings'

function Stat({ icon, bg, value, decimals = 0, unit, label }: {
  icon: ReactNode; bg: string; value: number; decimals?: number; unit: string; label: string
}) {
  return (
    <motion.div variants={rise} whileTap={{ scale: 0.96 }} className="rounded-[18px] border border-line bg-surface p-3">
      <span className={`grid size-7 place-items-center rounded-lg ${bg}`}>{icon}</span>
      <p className="mt-2.5 leading-none">
        <CountUp value={value} decimals={decimals} className="text-[22px] font-bold" />
        <span className="ml-0.5 text-[10px] text-muted">{unit}</span>
      </p>
      <p className="mt-1.5 text-[10.5px] text-muted">{label}</p>
    </motion.div>
  )
}

export default function DataPage() {
  const { data, loading } = useAsync(getSatellite)
  const { t, td, fmtTemp, fmtRain, rain: rainUnit } = useSettings()
  const rain = data ? fmtRain(data.rainForecastMm) : null
  const temp = data ? fmtTemp(data.surfaceTempC) : null

  return (
    <motion.div variants={stagger} initial="hidden" animate="show" className="pb-6">
      <Header title={t('data.title')} subtitle={`${td(mockPlot.name)} · ${td(mockPlot.farmName)}`} />
      {loading || !data || !rain || !temp ? (
        <div className="space-y-3 px-4">
          <div className="grid grid-cols-3 gap-2"><Skeleton className="h-28" /><Skeleton className="h-28" /><Skeleton className="h-28" /></div>
          <Skeleton className="h-48" />
          <Skeleton className="h-52" />
        </div>
      ) : (
        <motion.div variants={stagger} initial="hidden" animate="show" className="space-y-3 px-4">
          <div className="grid grid-cols-3 gap-2">
            <Stat icon={<CloudRain size={15} className="text-sky-ink" />} bg="bg-sky" value={rain.value} decimals={rainUnit === 'in' ? 2 : 0} unit={rain.unit} label={t('data.rain')} />
            <Stat icon={<Droplet size={15} className="text-brand-2" />} bg="bg-brand-tint" value={data.soilMoisturePct} unit="%" label={t('data.moisture')} />
            <Stat icon={<Thermometer size={15} className="text-amber-ink" />} bg="bg-amber" value={temp.value} decimals={1} unit={temp.unit} label={t('data.surfaceTemp')} />
          </div>

          <Card>
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-[15px] font-semibold">{t('data.soilHealth')}</h2>
              <Badge>+{data.soil.delta}</Badge>
            </div>
            <div className="flex items-center gap-4">
              <Gauge value={data.soil.score} />
              <ul className="flex-1 space-y-3 text-[12.5px]">
                {([
                  [t('data.n'), data.soil.n],
                  [t('data.p'), data.soil.p],
                  [t('data.k'), data.soil.k],
                ] as const).map(([label, v], i) => (
                  <li key={label} className="flex items-center gap-2">
                    <span className="flex-1">{label}</span>
                    <MeterBar value={v} delay={0.3 + i * 0.12} />
                    <CountUp value={v} className="w-6 text-right font-semibold" />
                  </li>
                ))}
              </ul>
            </div>
            <p className="mt-3 text-[12px] text-muted">{t('data.phOm', { ph: data.soil.ph, om: data.soil.organicPct })}</p>
          </Card>

          <Card>
            <div className="mb-2 flex items-center justify-between">
              <h2 className="text-[15px] font-semibold">{t('data.moisture30')}</h2>
              <Badge tone="blue">{t('data.avg', { v: Math.round(data.moisture30d.reduce((a, b) => a + b, 0) / data.moisture30d.length) })}</Badge>
            </div>
            <LineChart
              min={0}
              max={40}
              yTicks={[0, 10, 20, 30, 40]}
              yFormat={(v) => (v === 0 ? '0' : `${v}%`)}
              xLabels={data.moistureLabels.map((l) => td(l))}
              series={[
                { values: data.moisture30d.map(() => 29), color: '#9aa39e', dashed: true, width: 1.2 },
                { values: data.moisture30d, color: '#1f4a27', fill: true },
              ]}
            />
          </Card>

          <motion.p variants={rise} className="pt-1 text-center text-[11.5px] text-muted">{td(data.source)}</motion.p>
        </motion.div>
      )}
    </motion.div>
  )
}
