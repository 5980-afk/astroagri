import { AnimatePresence, motion } from 'framer-motion'
import { ArrowLeft, Crosshair, Loader2, Trash2, Undo2 } from 'lucide-react'
import { lazy, Suspense, useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { hasGoogleMaps } from '../components/map/types'
import { PrimaryButton, Skeleton } from '../components/ui'
import type { LatLng } from '../data/types'
import { getPlot, savePlot } from '../lib/api'
import { centroid, perimeterM, polygonAreaM2 } from '../lib/units'
import { useAsync } from '../lib/useAsync'
import { refreshPlot } from '../lib/useSite'
import { useApp } from '../state/AppState'
import { useSettings, type MapType } from '../state/Settings'

const PlotMap = lazy(() =>
  hasGoogleMaps ? import('../components/map/GooglePlotMap') : import('../components/map/LeafletPlotMap'),
)

const LAYERS: MapType[] = ['satellite', 'hybrid', 'roadmap']

function ToolButton({ icon, label, onClick, disabled }: { icon: React.ReactNode; label: string; onClick: () => void; disabled?: boolean }) {
  return (
    <motion.button
      whileTap={{ scale: 0.9 }}
      onClick={onClick}
      disabled={disabled}
      className="flex flex-1 flex-col items-center gap-1 rounded-2xl bg-bg py-2 text-[11.5px] text-ink disabled:opacity-35"
    >
      {icon}
      {label}
    </motion.button>
  )
}

export default function MapEditorPage() {
  const { data: plot, loading } = useAsync(getPlot)
  const { t, settings, fmtArea, fmtLength, lang, country } = useSettings()
  const { showToast } = useApp()
  const nav = useNavigate()

  const [points, setPoints] = useState<LatLng[] | null>(null)
  const [layer, setLayer] = useState<MapType>(settings.mapType)
  const [focus, setFocus] = useState<{ at: LatLng; n: number } | null>(null)
  const [locating, setLocating] = useState(false)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (plot && points === null) setPoints(plot.polygon ?? [])
  }, [plot, points])

  const pts = points ?? []
  const m2 = useMemo(() => polygonAreaM2(pts), [pts])
  const area = fmtArea(m2)
  const enough = pts.length >= 3

  const locate = () => {
    if (!('geolocation' in navigator)) return showToast(t('map.locateFailed'))
    setLocating(true)
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocating(false)
        setFocus({ at: [pos.coords.latitude, pos.coords.longitude], n: Date.now() })
      },
      () => {
        setLocating(false)
        showToast(t('map.locateFailed'))
      },
      { enableHighAccuracy: true, timeout: 10000 },
    )
  }

  const save = async () => {
    if (!plot || !enough) return
    setSaving(true)
    const c = centroid(pts)!
    try {
      await savePlot({ ...plot, polygon: pts, lat: +c[0].toFixed(6), lng: +c[1].toFixed(6), areaRai: +(m2 / 1600).toFixed(2) })
      refreshPlot()
      showToast(t('map.saved'))
      nav('/')
    } catch {
      showToast(t('farm.saveFailed'))
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="relative flex min-h-0 flex-1 flex-col">
      <div className="absolute inset-0">
        {loading || !plot || points === null ? (
          <Skeleton className="h-full w-full rounded-none" />
        ) : (
          <Suspense fallback={<Skeleton className="h-full w-full rounded-none" />}>
            <PlotMap
              points={pts}
              onChange={setPoints}
              center={[plot.lat, plot.lng]}
              mapType={layer}
              focus={focus}
              lang={lang}
              region={country}
            />
          </Suspense>
        )}
      </div>

      {/* top bar */}
      <motion.div
        initial={{ y: -20, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        className="pointer-events-none relative z-[500] flex items-center gap-2 p-3"
      >
        <motion.button
          whileTap={{ scale: 0.88 }}
          onClick={() => nav(-1)}
          aria-label={t('common.back')}
          className="pointer-events-auto grid size-10 place-items-center rounded-full bg-surface shadow-md"
        >
          <ArrowLeft size={18} />
        </motion.button>
        <div className="pointer-events-auto flex-1 rounded-full bg-surface/95 px-4 py-2.5 text-[14px] font-semibold shadow-md">
          {t('map.title')}
        </div>
      </motion.div>

      {/* layer switch */}
      <motion.div
        initial={{ x: 20, opacity: 0 }}
        animate={{ x: 0, opacity: 1 }}
        transition={{ delay: 0.1 }}
        className="relative z-[500] ml-auto mr-3 flex flex-col gap-1 rounded-2xl bg-surface/95 p-1 shadow-md"
      >
        {LAYERS.map((l) => (
          <button
            key={l}
            onClick={() => setLayer(l)}
            className={`relative rounded-xl px-3 py-1.5 text-[11.5px] ${l === layer ? 'font-semibold text-brand' : 'text-muted'}`}
          >
            {l === layer && (
              <motion.span layoutId="layer-pill" className="absolute inset-0 rounded-xl bg-brand-soft" transition={{ type: 'spring', stiffness: 420, damping: 32 }} />
            )}
            <span className="relative">{t(`map.layer.${l}`)}</span>
          </button>
        ))}
      </motion.div>

      {/* bottom sheet */}
      <motion.div
        initial={{ y: 60, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ type: 'spring', stiffness: 260, damping: 28, delay: 0.15 }}
        className="relative z-[500] mt-auto rounded-t-[26px] bg-surface px-4 pt-3 pb-[max(env(safe-area-inset-bottom),16px)] shadow-[0_-10px_30px_-12px_rgba(0,0,0,0.35)]"
      >
        <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-line" />
        <div className="mb-3 flex items-end justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[12px] text-muted">{t('map.area')}</p>
            <AnimatePresence mode="wait" initial={false}>
              {enough ? (
                <motion.p key="a" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="leading-tight">
                  <span className="text-[28px] font-bold tabular-nums">{area.value}</span>
                  <span className="ml-1 text-[14px] text-muted">{area.unit}</span>
                </motion.p>
              ) : (
                <motion.p key="h" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="py-1.5 text-[13.5px] text-muted">
                  {t('map.needPoints')}
                </motion.p>
              )}
            </AnimatePresence>
            {enough && area.detail && <p className="text-[12px] text-muted">{area.detail}</p>}
          </div>
          <div className="shrink-0 text-right text-[11.5px] text-muted">
            <p>{t('map.points', { n: pts.length })}</p>
            {pts.length >= 2 && <p>{t('map.perimeter', { v: fmtLength(perimeterM(pts)) })}</p>}
          </div>
        </div>

        <p className="mb-2.5 text-center text-[11.5px] text-faint">{t('map.hint')}</p>

        <div className="mb-3 flex gap-2">
          <ToolButton icon={<Undo2 size={17} />} label={t('map.undo')} onClick={() => setPoints(pts.slice(0, -1))} disabled={!pts.length} />
          <ToolButton icon={<Trash2 size={17} />} label={t('map.clear')} onClick={() => setPoints([])} disabled={!pts.length} />
          <ToolButton
            icon={locating ? <Loader2 size={17} className="animate-spin" /> : <Crosshair size={17} />}
            label={locating ? t('map.locating') : t('map.locate')}
            onClick={locate}
            disabled={locating}
          />
        </div>

        <PrimaryButton onClick={save} loading={saving}>{t('map.save')}</PrimaryButton>
      </motion.div>
    </div>
  )
}
