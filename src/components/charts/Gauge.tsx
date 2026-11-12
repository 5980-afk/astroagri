import { motion } from 'framer-motion'
import { CountUp } from './CountUp'

export function Gauge({ value, max = 100, size = 112 }: { value: number; max?: number; size?: number }) {
  const stroke = 11
  const r = (size - stroke) / 2
  const c = 2 * Math.PI * r
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="#e6ece7" strokeWidth={stroke} />
        <motion.circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="#2f6b3a"
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          initial={{ strokeDashoffset: c }}
          animate={{ strokeDashoffset: c * (1 - value / max) }}
          transition={{ duration: 1.3, ease: [0.22, 1, 0.36, 1], delay: 0.2 }}
        />
      </svg>
      <div className="absolute inset-0 grid place-content-center text-center">
        <CountUp value={value} className="text-[32px] leading-none font-bold" duration={1.3} />
        <span className="text-[11px] text-muted">/{max}</span>
      </div>
    </div>
  )
}

export function MeterBar({ value, delay = 0 }: { value: number; delay?: number }) {
  return (
    <div className="h-1.5 w-11 overflow-hidden rounded-full bg-[#e6ece7]">
      <motion.div
        className="h-full rounded-full bg-[#6f9c62]"
        initial={{ width: 0 }}
        animate={{ width: `${value}%` }}
        transition={{ duration: 0.9, delay, ease: [0.22, 1, 0.36, 1] }}
      />
    </div>
  )
}
