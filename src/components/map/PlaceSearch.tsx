import { AnimatePresence, motion } from 'framer-motion'
import { Loader2, MapPin, Search, X } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import type { LatLng } from '../../data/types'
import { useSettings } from '../../state/Settings'

interface Hit {
  label: string
  sub: string
  at: LatLng
}

/** "7.05, 100.40" / "7.05 100.40" / "7.05N 100.40E" → [lat, lng] */
function parseCoords(q: string): LatLng | null {
  const m = q.trim().match(/^(-?\d+(?:\.\d+)?)\s*°?\s*([NS])?[\s,;]+(-?\d+(?:\.\d+)?)\s*°?\s*([EW])?$/i)
  if (!m) return null
  let lat = parseFloat(m[1])
  let lng = parseFloat(m[3])
  if (m[2]?.toUpperCase() === 'S') lat = -Math.abs(lat)
  if (m[4]?.toUpperCase() === 'W') lng = -Math.abs(lng)
  if (Math.abs(lat) > 90 || Math.abs(lng) > 180) return null
  return [lat, lng]
}

/**
 * Search box for the map: type a place name (OpenStreetMap Nominatim, searched on Enter only,
 * per its usage policy) or paste coordinates to jump there.
 */
export function PlaceSearch({ onPick }: { onPick: (at: LatLng) => void }) {
  const { t, lang, country } = useSettings()
  const [q, setQ] = useState('')
  const [hits, setHits] = useState<Hit[] | null>(null)
  const [busy, setBusy] = useState(false)

  const pick = (at: LatLng) => {
    setHits(null)
    onPick(at)
  }

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    const query = q.trim()
    if (!query) return
    const coords = parseCoords(query)
    if (coords) return pick(coords)

    setBusy(true)
    try {
      const params = new URLSearchParams({ format: 'jsonv2', q: query, limit: '5', 'accept-language': lang })
      if (country) params.set('countrycodes', country.toLowerCase())
      const res = await fetch(`https://nominatim.openstreetmap.org/search?${params}`)
      let rows = (await res.json()) as { display_name: string; lat: string; lon: string; name?: string }[]
      if (!rows.length && country) {
        params.delete('countrycodes')
        rows = await fetch(`https://nominatim.openstreetmap.org/search?${params}`).then((r) => r.json())
      }
      setHits(
        rows.map((r) => {
          const parts = r.display_name.split(', ')
          return { label: r.name || parts[0], sub: parts.slice(1, 4).join(', '), at: [+r.lat, +r.lon] as LatLng }
        }),
      )
    } catch {
      setHits([])
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="pointer-events-auto relative flex-1">
      <form onSubmit={submit} className="flex items-center gap-2 rounded-full bg-surface/95 py-1 pr-1.5 pl-3.5 shadow-md">
        <Search size={16} className="shrink-0 text-muted" />
        <input
          value={q}
          onChange={(e) => { setQ(e.target.value); setHits(null) }}
          placeholder={t('map.search')}
          enterKeyHint="search"
          aria-label={t('map.search')}
          className="min-w-0 flex-1 bg-transparent py-1.5 text-[14px] outline-none placeholder:text-faint"
        />
        {busy ? (
          <Loader2 size={16} className="mr-1.5 shrink-0 animate-spin text-muted" />
        ) : q ? (
          <button type="button" onClick={() => { setQ(''); setHits(null) }} aria-label={t('common.close')} className="grid size-7 shrink-0 place-items-center rounded-full bg-bg">
            <X size={14} />
          </button>
        ) : null}
      </form>

      <AnimatePresence>
        {hits && (
          <motion.ul
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            className="absolute inset-x-0 top-full mt-2 overflow-hidden rounded-2xl bg-surface shadow-lg"
          >
            {hits.length === 0 ? (
              <li className="px-4 py-3 text-[13px] text-muted">{t('map.searchNone')}</li>
            ) : (
              hits.map((h, i) => (
                <li key={i} className="border-t border-line first:border-t-0">
                  <button type="button" onClick={() => pick(h.at)} className="flex w-full items-start gap-2.5 px-4 py-2.5 text-left hover:bg-bg">
                    <MapPin size={15} className="mt-0.5 shrink-0 text-brand-2" />
                    <span className="min-w-0">
                      <span className="block truncate text-[13.5px] font-medium">{h.label}</span>
                      <span className="block truncate text-[11.5px] text-muted">{h.sub}</span>
                    </span>
                  </button>
                </li>
              ))
            )}
          </motion.ul>
        )}
      </AnimatePresence>
    </div>
  )
}
