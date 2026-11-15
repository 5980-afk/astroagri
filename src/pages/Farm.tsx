import { motion } from 'framer-motion'
import { Plus, X } from 'lucide-react'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { FieldMap } from '../components/FieldMap'
import { Card, Chip, Header, PrimaryButton, SectionLabel, Skeleton, StickyCta, rise, stagger } from '../components/ui'
import { CROP_OPTIONS, GOAL_OPTIONS, SOIL_OPTIONS } from '../data/mock'
import type { Key } from '../i18n/dict'
import type { Plot } from '../data/types'
import { getPlot, savePlot } from '../lib/api'
import { polygonAreaM2 } from '../lib/units'
import { useAsync } from '../lib/useAsync'
import { plotLocation, refreshPlot, useSoil } from '../lib/useSite'
import { useApp } from '../state/AppState'
import { useSettings } from '../state/Settings'

const toggle = (list: string[], v: string) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v])
const FALLOW = 'ไม่ได้ปลูก'
/** 'not planted' excludes every crop, and picking a crop clears it */
const toggleCrop = (list: string[], v: string) =>
  v === FALLOW ? (list.includes(FALLOW) ? [] : [FALLOW]) : toggle(list.filter((x) => x !== FALLOW), v)

export default function FarmPage() {
  const { data: plot, loading, setData } = useAsync(getPlot)
  const [saving, setSaving] = useState(false)
  const [other, setOther] = useState('')
  const { showToast } = useApp()
  const { t, td, fmtArea, num } = useSettings()
  const nav = useNavigate()

  const update = (patch: Partial<Plot>) => setData((p) => (p ? { ...p, ...patch } : p))
  const soil = useSoil(plot ? plotLocation(plot) : null)
  const detected = soil.data ? t(`tex.${soil.data.texture}` as Key) : null

  const addOther = () => {
    const name = other.trim().replace(/\s+/g, ' ')
    if (!plot || !name) return
    if (!plot.crops.includes(name)) update({ crops: [...plot.crops.filter((x) => x !== FALLOW), name] })
    setOther('')
  }

  const onSave = async () => {
    if (!plot) return
    setSaving(true)
    try {
      await savePlot(plot)
      refreshPlot()
      showToast(t('farm.saved'))
      setTimeout(() => nav('/data'), 700)
    } catch {
      showToast(t('farm.saveFailed'))
    } finally {
      setSaving(false)
    }
  }

  const m2 = plot?.polygon && plot.polygon.length >= 3 ? polygonAreaM2(plot.polygon) : (plot?.areaRai ?? 0) * 1600
  const area = fmtArea(m2)
  const label = plot ? `${td(plot.name)} · ${plot.polygon ? `${area.value} ${area.unit}` : t('farm.noBoundary')}` : ''

  return (
    <motion.div variants={stagger} initial="hidden" animate="show" className="flex flex-1 flex-col">
      <Header title={t('farm.title')} subtitle={t('farm.subtitle')} />
      <div className="flex flex-1 flex-col gap-5 px-4">
        <Card className="space-y-2.5 p-3">
          {loading || !plot ? (
            <Skeleton className="aspect-[340/190] w-full" />
          ) : (
            <FieldMap label={label} polygon={plot.polygon} cta={t('farm.editOnMap')} onOpen={() => nav('/map')} />
          )}
          <div className="grid grid-cols-2 gap-2">
            {(['lat', 'lng'] as const).map((k) => (
              <div key={k} className="flex items-center rounded-xl border border-line px-3 py-2.5 text-[13px]">
                <span className="sr-only">{t(k === 'lat' ? 'farm.lat' : 'farm.lng')}</span>
                {plot ? (
                  <span>
                    {num(Math.abs(plot[k]), 4)}° {k === 'lat' ? (plot[k] >= 0 ? 'N' : 'S') : plot[k] >= 0 ? 'E' : 'W'}
                  </span>
                ) : (
                  <Skeleton className="h-4 w-20" />
                )}
              </div>
            ))}
          </div>
        </Card>

        {plot && (
          <>
            <motion.div variants={rise}>
              <SectionLabel>{t('farm.recentCrops')}</SectionLabel>
              <p className="-mt-1.5 mb-2.5 text-[11.5px] text-faint">{t('farm.recentCropsHint')}</p>
              <div className="flex flex-wrap gap-2">
                {CROP_OPTIONS.map((c) => (
                  <Chip key={c} active={plot.crops.includes(c)} onClick={() => update({ crops: toggleCrop(plot.crops, c) })}>
                    {td(c)}
                  </Chip>
                ))}
                {plot.crops.filter((c) => !CROP_OPTIONS.includes(c)).map((c) => (
                  <Chip key={c} active onClick={() => update({ crops: plot.crops.filter((x) => x !== c) })}>
                    <span className="inline-flex items-center gap-1">{c}<X size={13} aria-label="remove" /></span>
                  </Chip>
                ))}
              </div>
              <form
                className="mt-2.5 flex gap-2"
                onSubmit={(e) => { e.preventDefault(); addOther() }}
              >
                <input
                  value={other}
                  onChange={(e) => setOther(e.target.value)}
                  maxLength={40}
                  placeholder={t('farm.cropOther')}
                  className="min-w-0 flex-1 rounded-full border border-line bg-surface px-4 py-2 text-[13px] outline-none placeholder:text-faint focus:border-brand-2"
                />
                <motion.button
                  whileTap={{ scale: 0.92 }}
                  type="submit"
                  disabled={!other.trim()}
                  className="flex shrink-0 items-center gap-1 rounded-full bg-brand px-3.5 py-2 text-[13px] font-semibold text-white disabled:opacity-35"
                >
                  <Plus size={14} /> {t('farm.add')}
                </motion.button>
              </form>
            </motion.div>

            <motion.div variants={rise}>
              <SectionLabel>{t('farm.soilType')}</SectionLabel>
              <p className="-mt-1.5 mb-2.5 text-[11.5px] text-faint">
                {detected ? t('farm.soilHint', { texture: detected }) : t('farm.soilHintNone')}
              </p>
              <div className="flex flex-wrap gap-2">
                {SOIL_OPTIONS.filter((s) => s !== '' || detected).map((s) => (
                  <Chip key={s || 'auto'} active={plot.soilType === s} onClick={() => update({ soilType: s })}>
                    {s ? td(s) : `${t('farm.soilAuto')} · ${detected}`}
                  </Chip>
                ))}
              </div>
            </motion.div>

            <motion.div variants={rise}>
              <SectionLabel>{t('farm.nextGoals')}</SectionLabel>
              <p className="-mt-1.5 mb-2.5 text-[11.5px] text-faint">{t('farm.goalsHint')}</p>
              <div className="flex flex-wrap gap-2">
                {GOAL_OPTIONS.map((g) => (
                  <Chip key={g} active={plot.goals.includes(g)} onClick={() => update({ goals: toggle(plot.goals, g) })}>
                    {t(`goal.${g}` as Key)}
                  </Chip>
                ))}
              </div>
            </motion.div>
          </>
        )}

        <StickyCta>
          <PrimaryButton onClick={onSave} loading={saving}>{t('farm.save')}</PrimaryButton>
        </StickyCta>
      </div>
    </motion.div>
  )
}
