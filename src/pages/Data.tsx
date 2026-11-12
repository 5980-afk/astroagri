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

  return (
    <motion.div variants={stagger} initial="hidden" animate="show" className="pb-6">
      <Header title="ข้อมูลดาวเทียมและดิน" subtitle={`${mockPlot.name} · ${mockPlot.farmName}`} />
      {loading || !data ? (
        <div className="space-y-3 px-4">
          <div className="grid grid-cols-3 gap-2"><Skeleton className="h-28" /><Skeleton className="h-28" /><Skeleton className="h-28" /></div>
          <Skeleton className="h-48" />
          <Skeleton className="h-52" />
        </div>
      ) : (
        <motion.div variants={stagger} initial="hidden" animate="show" className="space-y-3 px-4">
          <div className="grid grid-cols-3 gap-2">
            <Stat icon={<CloudRain size={15} className="text-sky-ink" />} bg="bg-sky" value={data.rainForecastMm} unit="มม." label="ฝนคาดการณ์" />
            <Stat icon={<Droplet size={15} className="text-brand-2" />} bg="bg-brand-tint" value={data.soilMoisturePct} unit="%" label="ความชื้นดิน" />
            <Stat icon={<Thermometer size={15} className="text-amber-ink" />} bg="bg-amber" value={data.surfaceTempC} decimals={1} unit="°C" label="อุณหภูมิผิวดิน" />
          </div>

          <Card>
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-[15px] font-semibold">สุขภาพดิน</h2>
              <Badge>+{data.soil.delta}</Badge>
            </div>
            <div className="flex items-center gap-4">
              <Gauge value={data.soil.score} />
              <ul className="flex-1 space-y-3 text-[12.5px]">
                {([
                  ['ไนโตรเจน (N)', data.soil.n],
                  ['ฟอสฟอรัส (P)', data.soil.p],
                  ['โพแทสเซียม (K)', data.soil.k],
                ] as const).map(([label, v], i) => (
                  <li key={label} className="flex items-center gap-2">
                    <span className="flex-1">{label}</span>
                    <MeterBar value={v} delay={0.3 + i * 0.12} />
                    <CountUp value={v} className="w-6 text-right font-semibold" />
                  </li>
                ))}
              </ul>
            </div>
            <p className="mt-3 text-[12px] text-muted">pH {data.soil.ph} · อินทรียวัตถุ {data.soil.organicPct}%</p>
          </Card>

          <Card>
            <div className="mb-2 flex items-center justify-between">
              <h2 className="text-[15px] font-semibold">ความชื้นดิน 30 วัน</h2>
              <Badge tone="blue">เฉลี่ย {Math.round(data.moisture30d.reduce((a, b) => a + b, 0) / data.moisture30d.length)}%</Badge>
            </div>
            <LineChart
              min={0}
              max={40}
              yTicks={[0, 10, 20, 30, 40]}
              yFormat={(v) => (v === 0 ? '0' : `${v}%`)}
              xLabels={data.moistureLabels}
              series={[
                { values: data.moisture30d.map(() => 29), color: '#9aa39e', dashed: true, width: 1.2 },
                { values: data.moisture30d, color: '#1f4a27', fill: true },
              ]}
            />
          </Card>

          <motion.p variants={rise} className="pt-1 text-center text-[11.5px] text-muted">{data.source}</motion.p>
        </motion.div>
      )}
    </motion.div>
  )
}
