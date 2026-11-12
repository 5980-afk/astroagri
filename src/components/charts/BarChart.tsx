import { motion } from 'framer-motion'

interface Props {
  data: { label: string; a: number; b: number }[]
  max: number
  yTicks: number[]
  height?: number
}

const W = 300
const PAD_L = 30
const PAD_B = 22
const PAD_T = 8

const fmt = (v: number) => (v >= 1000 ? `${v / 1000}k` : String(v))

export function BarChart({ data, max, yTicks, height = 150 }: Props) {
  const H = height
  const plotW = W - PAD_L - 6
  const plotH = H - PAD_T - PAD_B
  const sy = (v: number) => PAD_T + (1 - v / max) * plotH
  const group = plotW / data.length
  const bw = 22

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full overflow-visible" role="img">
      {yTicks.map((t) => (
        <g key={t}>
          <line x1={PAD_L} x2={W - 6} y1={sy(t)} y2={sy(t)} stroke="#eef1ef" />
          <text x={PAD_L - 6} y={sy(t) + 3} textAnchor="end" fontSize={8.5} fill="#9aa39e">{fmt(t)}</text>
        </g>
      ))}
      {data.map((d, i) => {
        const cx = PAD_L + group * i + group / 2
        const base = PAD_T + plotH
        return (
          <g key={d.label}>
            {[{ v: d.a, x: cx - bw - 1, c: '#cfd8d3' }, { v: d.b, x: cx + 1, c: '#2f6b3a' }].map((bar, j) => (
              <motion.rect
                key={j}
                x={bar.x}
                width={bw}
                rx={3}
                fill={bar.c}
                initial={{ y: base, height: 0 }}
                animate={{ y: sy(bar.v), height: base - sy(bar.v) }}
                transition={{ delay: 0.15 + i * 0.12 + j * 0.08, type: 'spring', stiffness: 120, damping: 18 }}
              />
            ))}
            <text x={cx} y={H - 6} textAnchor="middle" fontSize={8.5} fill="#9aa39e">{d.label}</text>
          </g>
        )
      })}
    </svg>
  )
}
