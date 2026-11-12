import { motion } from 'framer-motion'
import { Map as MapIcon } from 'lucide-react'
import type { LatLng } from '../data/types'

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

const W = 340
const H = 190

/** Project the real boundary into the preview box, preserving its shape. */
function project(poly: LatLng[]) {
  const latMid = poly.reduce((a, p) => a + p[0], 0) / poly.length
  const k = Math.cos((latMid * Math.PI) / 180)
  const xy = poly.map(([lat, lng]) => [lng * k, -lat])
  const xs = xy.map((p) => p[0])
  const ys = xy.map((p) => p[1])
  const [minX, maxX, minY, maxY] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)]
  const s = Math.min((W * 0.62) / (maxX - minX || 1), (H * 0.62) / (maxY - minY || 1))
  const ox = (W - (maxX - minX) * s) / 2
  const oy = (H - (maxY - minY) * s) / 2
  const pts = xy.map(([x, y]) => [ox + (x - minX) * s, oy + (y - minY) * s] as const)
  const cx = pts.reduce((a, p) => a + p[0], 0) / pts.length
  const cy = pts.reduce((a, p) => a + p[1], 0) / pts.length
  return { points: pts.map((p) => p.join(',')).join(' '), cx, cy }
}

export function FieldMap({ label, polygon, cta, onOpen }: {
  label: string
  polygon: LatLng[] | null
  cta: string
  onOpen: () => void
}) {
  const shape = polygon && polygon.length >= 3 ? project(polygon) : null

  return (
    <motion.button
      type="button"
      onClick={onOpen}
      whileTap={{ scale: 0.985 }}
      className="group relative block w-full overflow-hidden rounded-2xl text-left"
    >
      <svg viewBox={`0 0 ${W} ${H}`} className="block w-full" role="img" aria-label={label}>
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
        <g opacity={0.12} stroke="#fff">
          {Array.from({ length: 18 }).map((_, i) => (
            <line key={i} x1={0} x2={W} y1={i * 11} y2={i * 11 + 30} />
          ))}
        </g>
        {shape && (
          <>
            <motion.polygon
              points={shape.points}
              fill="rgba(201,229,155,0.22)"
              stroke="#fff"
              strokeWidth={2}
              strokeDasharray="6 5"
              style={{ transformOrigin: `${shape.cx}px ${shape.cy}px` }}
              initial={{ scale: 0.85, opacity: 0 }}
              animate={{ scale: 1, opacity: 1, strokeDashoffset: [0, -22] }}
              transition={{
                scale: { type: 'spring', stiffness: 160, damping: 16, delay: 0.3 },
                opacity: { duration: 0.4, delay: 0.3 },
                strokeDashoffset: { duration: 1.4, repeat: Infinity, ease: 'linear' },
              }}
            />
            <g transform={`translate(${shape.cx} ${shape.cy})`}>
              <motion.circle
                r={14}
                fill="rgba(255,255,255,0.45)"
                animate={{ scale: [1, 1.9], opacity: [0.7, 0] }}
                transition={{ duration: 1.8, repeat: Infinity, ease: 'easeOut' }}
              />
              <circle r={12} fill="rgba(255,255,255,0.55)" />
              <circle r={7} fill="#fff" />
              <circle r={4.5} fill="#17201b" />
            </g>
          </>
        )}
      </svg>
      <motion.span
        initial={{ opacity: 0, y: -6 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.6 }}
        className="pointer-events-none absolute top-3 left-3 rounded-lg bg-white px-2.5 py-1 text-[11px] font-medium shadow-sm"
      >
        {label}
      </motion.span>
      <span className="pointer-events-none absolute right-3 bottom-3 flex items-center gap-1.5 rounded-full bg-brand/90 px-3 py-1.5 text-[11.5px] font-semibold text-white shadow-md backdrop-blur transition-transform group-hover:-translate-y-0.5">
        <MapIcon size={13} />
        {cta}
      </span>
    </motion.button>
  )
}
