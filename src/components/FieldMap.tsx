import { motion } from 'framer-motion'
import type { MouseEvent } from 'react'

const PATCHES: { x: number; y: number; w: number; h: number; c: string }[] = [
  { x: 0, y: 0, w: 120, h: 70, c: '#4f7a3c' },
  { x: 120, y: 0, w: 90, h: 50, c: '#6d8f4b' },
  { x: 210, y: 0, w: 130, h: 60, c: '#5b8443' },
  { x: 0, y: 70, w: 90, h: 120, c: '#8a7a4e' },
  { x: 90, y: 50, w: 140, h: 70, c: '#7d9a55' },
  { x: 230, y: 60, w: 110, h: 90, c: '#6a8c4a' },
  { x: 90, y: 120, w: 70, h: 70, c: '#a3895a' },
  { x: 160, y: 120, w: 90, h: 70, c: '#4e7a3a' },
  { x: 250, y: 150, w: 90, h: 40, c: '#8e6f4a' },
]

export function FieldMap({ label, pin, onPick }: {
  label: string
  pin: { x: number; y: number }
  onPick: (p: { x: number; y: number }) => void
}) {
  const handle = (e: MouseEvent<SVGSVGElement>) => {
    const r = e.currentTarget.getBoundingClientRect()
    onPick({ x: ((e.clientX - r.left) / r.width) * 340, y: ((e.clientY - r.top) / r.height) * 190 })
  }

  return (
    <div className="relative overflow-hidden rounded-2xl">
      <svg viewBox="0 0 340 190" className="block w-full cursor-crosshair" onClick={handle} role="img" aria-label="แผนที่แปลง แตะเพื่อย้ายหมุด">
        {PATCHES.map((p, i) => (
          <motion.rect
            key={i}
            x={p.x}
            y={p.y}
            width={p.w}
            height={p.h}
            fill={p.c}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: i * 0.04, duration: 0.5 }}
          />
        ))}
        {/* subtle crop rows */}
        <g opacity={0.12} stroke="#fff">
          {Array.from({ length: 18 }).map((_, i) => (
            <line key={i} x1={0} x2={340} y1={i * 11} y2={i * 11 + 30} />
          ))}
        </g>
        {/* plot boundary */}
        <motion.polygon
          points="88,55 228,40 248,118 170,150 82,128"
          fill="rgba(255,255,255,0.10)"
          stroke="#fff"
          strokeWidth={2}
          strokeDasharray="6 5"
          style={{ transformOrigin: '165px 95px' }}
          initial={{ scale: 0.85, opacity: 0 }}
          animate={{ scale: 1, opacity: 1, strokeDashoffset: [0, -22] }}
          transition={{
            scale: { type: 'spring', stiffness: 160, damping: 16, delay: 0.3 },
            opacity: { duration: 0.4, delay: 0.3 },
            strokeDashoffset: { duration: 1.4, repeat: Infinity, ease: 'linear' },
          }}
        />
        {/* pin */}
        <motion.g animate={{ x: pin.x, y: pin.y }} transition={{ type: 'spring', stiffness: 220, damping: 20 }}>
          <motion.circle
            r={14}
            fill="rgba(255,255,255,0.45)"
            animate={{ scale: [1, 1.9], opacity: [0.7, 0] }}
            transition={{ duration: 1.8, repeat: Infinity, ease: 'easeOut' }}
          />
          <circle r={12} fill="rgba(255,255,255,0.55)" />
          <circle r={7} fill="#fff" />
          <circle r={4.5} fill="#17201b" />
        </motion.g>
      </svg>
      <motion.span
        initial={{ opacity: 0, y: -6 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.6 }}
        className="pointer-events-none absolute top-3 left-3 rounded-lg bg-white px-2.5 py-1 text-[11px] font-medium shadow-sm"
      >
        {label}
      </motion.span>
    </div>
  )
}
