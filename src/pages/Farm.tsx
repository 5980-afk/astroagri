import { motion } from 'framer-motion'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { FieldMap } from '../components/FieldMap'
import { Card, Chip, Header, PrimaryButton, SectionLabel, Skeleton, StickyCta, rise, stagger } from '../components/ui'
import { CROP_OPTIONS, GOAL_OPTIONS, SOIL_OPTIONS } from '../data/mock'
import type { Plot } from '../data/types'
import { getPlot, savePlot } from '../lib/api'
import { useAsync } from '../lib/useAsync'
import { useApp } from '../state/AppState'

const toggle = (list: string[], v: string) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v])

export default function FarmPage() {
  const { data: plot, loading, setData } = useAsync(getPlot)
  const [pin, setPin] = useState({ x: 165, y: 95 })
  const [saving, setSaving] = useState(false)
  const { showToast } = useApp()
  const nav = useNavigate()

  const update = (patch: Partial<Plot>) => setData((p) => (p ? { ...p, ...patch } : p))

  const onPick = (p: { x: number; y: number }) => {
    if (!plot) return
    setPin(p)
    const base = { lat: 7.0086, lng: 100.4747 }
    update({
      lat: +(base.lat + (95 - p.y) * 0.00002).toFixed(4),
      lng: +(base.lng + (p.x - 165) * 0.00002).toFixed(4),
    })
  }

  const onSave = async () => {
    if (!plot) return
    setSaving(true)
    try {
      await savePlot(plot)
      showToast('บันทึกแล้ว · กำลังสร้างคำแนะนำ')
      setTimeout(() => nav('/plans'), 700)
    } catch {
      showToast('บันทึกไม่สำเร็จ ลองอีกครั้ง')
    } finally {
      setSaving(false)
    }
  }

  return (
    <motion.div variants={stagger} initial="hidden" animate="show" className="flex flex-1 flex-col">
      <Header title="ตั้งค่าแปลง" subtitle="บอกเราเกี่ยวกับแปลงของคุณ" />
      <div className="flex flex-1 flex-col gap-5 px-4">
        <Card className="space-y-2.5 p-3">
          {loading || !plot ? (
            <Skeleton className="aspect-[340/190] w-full" />
          ) : (
            <FieldMap label={`${plot.name} · ${plot.areaRai} ไร่`} pin={pin} onPick={onPick} />
          )}
          <div className="grid grid-cols-2 gap-2">
            {(['lat', 'lng'] as const).map((k) => (
              <label key={k} className="flex items-center rounded-xl border border-line px-3 py-2.5 text-[13px]">
                <span className="sr-only">{k === 'lat' ? 'ละติจูด' : 'ลองจิจูด'}</span>
                {plot ? (
                  <motion.span key={plot[k]} initial={{ opacity: 0.3 }} animate={{ opacity: 1 }}>
                    {plot[k].toFixed(4)}° {k === 'lat' ? 'N' : 'E'}
                  </motion.span>
                ) : (
                  <Skeleton className="h-4 w-20" />
                )}
              </label>
            ))}
          </div>
        </Card>

        {plot && (
          <>
            <motion.div variants={rise}>
              <SectionLabel>พืชที่เพิ่งเก็บเกี่ยว</SectionLabel>
              <div className="flex flex-wrap gap-2">
                {CROP_OPTIONS.map((c) => (
                  <Chip key={c} active={plot.crops.includes(c)} onClick={() => update({ crops: toggle(plot.crops, c) })}>
                    {c}
                  </Chip>
                ))}
              </div>
            </motion.div>

            <motion.div variants={rise}>
              <SectionLabel>ชนิดดิน</SectionLabel>
              <div className="flex flex-wrap gap-2">
                {SOIL_OPTIONS.map((s) => (
                  <Chip key={s} active={plot.soilType === s} onClick={() => update({ soilType: s })}>{s}</Chip>
                ))}
              </div>
            </motion.div>

            <motion.div variants={rise}>
              <SectionLabel>เป้าหมายรอบถัดไป</SectionLabel>
              <div className="flex flex-wrap gap-2">
                {GOAL_OPTIONS.map((g) => (
                  <Chip key={g} active={plot.goals.includes(g)} onClick={() => update({ goals: toggle(plot.goals, g) })}>
                    {g}
                  </Chip>
                ))}
              </div>
            </motion.div>
          </>
        )}

        <StickyCta>
          <PrimaryButton onClick={onSave} loading={saving}>บันทึกและดูคำแนะนำ</PrimaryButton>
        </StickyCta>
      </div>
    </motion.div>
  )
}
