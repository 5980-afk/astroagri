import { motion } from 'framer-motion'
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

export default function FarmPage() {
  const { data: plot, loading, setData } = useAsync(getPlot)
  const [saving, setSaving] = useState(false)
  const { showToast } = useApp()
  const { t, td, fmtArea, num } = useSettings()
  const nav = useNavigate()

  const update = (patch: Partial<Plot>) => setData((p) => (p ? { ...p, ...patch } : p))
  const soil = useSoil(plot ? plotLocation(plot) : null)
  const detected = soil.data ? t(`tex.${soil.data.texture}` as Key) : null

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
                  <Chip key={c} active={plot.crops[0] === c} onClick={() => update({ crops: [c] })}>
                    {td(c)}
                  </Chip>
                ))}
              </div>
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
