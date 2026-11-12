import { motion } from 'framer-motion'
import { useId } from 'react'

export interface Series {
  values: number[]
  color: string
  dashed?: boolean
  fill?: boolean
  width?: number
}

interface Props {
  series: Series[]
  min: number
  max: number
  yTicks: number[]
  yFormat?: (v: number) => string
  xLabels: string[]
  height?: number
  /** spread x labels evenly across full width (true) or only at ends/middle */
  dots?: boolean
}

const W = 300
const PAD_L = 30
const PAD_R = 6
const PAD_T = 8
const PAD_B = 22

/** Smooth-ish path through points using cardinal-like curve */
function toPath(pts: [number, number][]) {
  if (pts.length < 2) return ''
  let d = `M${pts[0][0]},${pts[0][1]}`
  for (let i = 1; i < pts.length; i++) {
    const [x0, y0] = pts[i - 1]
    const [x1, y1] = pts[i]
    const cx = (x0 + x1) / 2
    d += ` C${cx},${y0} ${cx},${y1} ${x1},${y1}`
  }
  return d
}

export function LineChart({ series, min, max, yTicks, yFormat = String, xLabels, height = 150, dots }: Props) {
  const id = useId().replace(/:/g, '')
  const H = height
  const plotW = W - PAD_L - PAD_R
  const plotH = H - PAD_T - PAD_B
  const sx = (i: number, n: number) => PAD_L + (n === 1 ? 0 : (i / (n - 1)) * plotW)
  const sy = (v: number) => PAD_T + (1 - (v - min) / (max - min)) * plotH

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full overflow-visible" role="img">
      <defs>
        {series.map((s, i) => (
          <linearGradient key={i} id={`g${id}${i}`} x1="0" x2="0" y1="0" y2="1">
            <stop offset="0%" stopColor={s.color} stopOpacity={0.16} />
            <stop offset="100%" stopColor={s.color} stopOpacity={0.03} />
          </linearGradient>
        ))}
      </defs>

      {yTicks.map((t) => (
        <g key={t}>
          <line x1={PAD_L} x2={W - PAD_R} y1={sy(t)} y2={sy(t)} stroke="#eef1ef" strokeWidth={1} />
          <text x={PAD_L - 6} y={sy(t) + 3} textAnchor="end" fontSize={8.5} fill="#9aa39e">
            {yFormat(t)}
          </text>
        </g>
      ))}

      {xLabels.map((l, i) => (
        <text
          key={l + i}
          x={sx(i, xLabels.length)}
          y={H - 6}
          textAnchor={i === 0 ? 'start' : i === xLabels.length - 1 ? 'end' : 'middle'}
          fontSize={8.5}
          fill="#9aa39e"
        >
          {l}
        </text>
      ))}

      {series.map((s, si) => {
        const pts = s.values.map((v, i) => [sx(i, s.values.length), sy(v)] as [number, number])
        const d = toPath(pts)
        const area = `${d} L${pts[pts.length - 1][0]},${PAD_T + plotH} L${pts[0][0]},${PAD_T + plotH} Z`
        return (
          <g key={si}>
            {s.fill && (
              <motion.path
                d={area}
                fill={`url(#g${id}${si})`}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 0.5, duration: 0.6 }}
              />
            )}
            <motion.path
              d={d}
              fill="none"
              stroke={s.color}
              strokeWidth={s.width ?? 2}
              strokeLinecap="round"
              strokeDasharray={s.dashed ? '4 4' : undefined}
              initial={s.dashed ? { opacity: 0 } : { pathLength: 0 }}
              animate={s.dashed ? { opacity: 1 } : { pathLength: 1 }}
              transition={{ duration: s.dashed ? 0.6 : 1.2, delay: s.dashed ? 0.3 : 0.15, ease: [0.65, 0, 0.35, 1] }}
            />
            {dots && !s.dashed && (
              <motion.circle
                cx={pts[pts.length - 1][0]}
                cy={pts[pts.length - 1][1]}
                r={3.5}
                fill="#fff"
                stroke={s.color}
                strokeWidth={2}
                initial={{ scale: 0 }}
                animate={{ scale: 1 }}
                transition={{ delay: 1.3, type: 'spring', stiffness: 400 }}
              />
            )}
          </g>
        )
      })}
    </svg>
  )
}
