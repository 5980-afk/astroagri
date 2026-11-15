import { AnimatePresence, motion } from 'framer-motion'
import { ArrowLeft, Check, Database, Download, Globe2, Info, Map as MapIcon, RefreshCw, RotateCcw, Ruler, BellRing } from 'lucide-react'
import { useId, useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { hasGoogleMaps } from '../components/map/types'
import { rise, stagger } from '../components/ui'
import { LANG_NAMES, LANGS, type Key } from '../i18n/dict'
import { getPlot } from '../lib/api'
import { isSupabaseReady } from '../lib/supabase'
import { langForCountry } from '../lib/country'
import { useApp } from '../state/AppState'
import { useSettings, type MapType, type Settings } from '../state/Settings'

function Section({ icon, title, children }: { icon: ReactNode; title: string; children: ReactNode }) {
  return (
    <motion.section variants={rise}>
      <h2 className="mb-2 flex items-center gap-1.5 px-1 text-[12.5px] font-semibold text-muted">
        {icon}
        {title}
      </h2>
      <div className="divide-y divide-line overflow-hidden rounded-[20px] border border-line bg-surface">{children}</div>
    </motion.section>
  )
}

function Row({ label, desc, children }: { label: string; desc?: string; children?: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3 px-4 py-3">
      <div className="min-w-0">
        <p className="text-[14px]">{label}</p>
        {desc && <p className="text-[11.5px] text-muted">{desc}</p>}
      </div>
      {children}
    </div>
  )
}

function Segmented<T extends string>({ value, options, onChange }: {
  value: T
  options: { value: T; label: string }[]
  onChange: (v: T) => void
}) {
  const id = useId()
  return (
    <div className="flex shrink-0 rounded-full bg-bg p-0.5">
      {options.map((o) => (
        <button
          key={o.value}
          onClick={() => onChange(o.value)}
          aria-pressed={o.value === value}
          className={`relative rounded-full px-2.5 py-1 text-[12px] ${o.value === value ? 'font-semibold text-brand' : 'text-muted'}`}
        >
          {o.value === value && (
            <motion.span layoutId={`seg-${id}`} className="absolute inset-0 rounded-full bg-surface shadow-sm" transition={{ type: 'spring', stiffness: 420, damping: 32 }} />
          )}
          <span className="relative">{o.label}</span>
        </button>
      ))}
    </div>
  )
}

function Toggle({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button
      role="switch"
      aria-checked={on}
      aria-label={label}
      onClick={() => onChange(!on)}
      className={`relative h-7 w-12 shrink-0 rounded-full transition-colors duration-200 ${on ? 'bg-brand-2' : 'bg-[#d5dbd7]'}`}
    >
      <motion.span
        className="absolute top-0.5 left-0.5 size-6 rounded-full bg-white shadow"
        animate={{ x: on ? 20 : 0 }}
        transition={{ type: 'spring', stiffness: 500, damping: 32 }}
      />
    </button>
  )
}

export default function SettingsPage() {
  const s = useSettings()
  const { t, settings, update } = s
  const { showToast } = useApp()
  const nav = useNavigate()
  const [detecting, setDetecting] = useState(false)

  const autoLangName = LANG_NAMES[langForCountry(s.country)]
  const auto = t('set.auto')

  const redetect = async () => {
    setDetecting(true)
    await s.redetect()
    setDetecting(false)
  }

  const exportData = async () => {
    const plot = await getPlot()
    const blob = new Blob([JSON.stringify({ exportedAt: new Date().toISOString(), plot, settings }, null, 2)], { type: 'application/json' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = `terrasequence-${plot.name.replace(/\s+/g, '-')}.json`
    a.click()
    URL.revokeObjectURL(a.href)
    showToast(t('set.exported'))
  }

  const notifRows: { key: keyof Settings['notify']; label: Key; desc: Key }[] = [
    { key: 'weather', label: 'set.notif.weather', desc: 'set.notif.weatherDesc' },
    { key: 'satellite', label: 'set.notif.satellite', desc: 'set.notif.satelliteDesc' },
    { key: 'soil', label: 'set.notif.soil', desc: 'set.notif.soilDesc' },
  ]

  return (
    <motion.div variants={stagger} initial="hidden" animate="show" className="pb-8">
      <motion.header variants={rise} className="flex items-center gap-3 px-5 pt-6 pb-4">
        <motion.button
          whileTap={{ scale: 0.88 }}
          onClick={() => nav(-1)}
          aria-label={t('common.back')}
          className="grid size-10 shrink-0 place-items-center rounded-full border border-line bg-surface"
        >
          <ArrowLeft size={18} />
        </motion.button>
        <div>
          <h1 className="text-[22px] font-bold leading-tight tracking-tight">{t('set.title')}</h1>
          <p className="mt-0.5 text-[13px] text-muted">{t('set.subtitle')}</p>
        </div>
      </motion.header>

      <div className="space-y-5 px-4">
        <Section icon={<Globe2 size={14} />} title={t('set.region')}>
          <div className="px-4 pt-3 pb-1">
            <p className="mb-1 text-[14px]">{t('set.language')}</p>
          </div>
          <ul className="!border-t-0 px-2 pb-2">
            {(['auto', ...LANGS] as const).map((l) => {
              const active = settings.language === l
              return (
                <li key={l}>
                  <button
                    onClick={() => update({ language: l })}
                    className={`flex w-full items-center justify-between rounded-xl px-2.5 py-2.5 text-left text-[14px] ${active ? 'bg-brand-tint font-semibold text-brand' : ''}`}
                  >
                    {l === 'auto' ? t('set.autoLang', { lang: autoLangName }) : LANG_NAMES[l]}
                    <AnimatePresence>
                      {active && (
                        <motion.span initial={{ scale: 0 }} animate={{ scale: 1 }} exit={{ scale: 0 }}>
                          <Check size={16} />
                        </motion.span>
                      )}
                    </AnimatePresence>
                  </button>
                </li>
              )
            })}
          </ul>
          <Row
            label={t('set.country')}
            desc={`${s.countryName(s.country)}${s.country ? ` (${s.country})` : ''} · ${t('set.detectedBy', { src: t(s.countrySource === 'ip' ? 'set.src.ip' : 'set.src.device') })}`}
          >
            <motion.button
              whileTap={{ scale: 0.92 }}
              onClick={redetect}
              disabled={detecting}
              className="flex shrink-0 items-center gap-1 rounded-full border border-line px-3 py-1.5 text-[12px]"
            >
              <motion.span animate={detecting ? { rotate: 360 } : { rotate: 0 }} transition={detecting ? { repeat: Infinity, duration: 0.8, ease: 'linear' } : {}}>
                <RefreshCw size={13} />
              </motion.span>
              {t('set.redetect')}
            </motion.button>
          </Row>
        </Section>

        <Section icon={<Ruler size={14} />} title={t('set.units')}>
          <Row label={t('set.area')}>
            <Segmented
              value={settings.areaUnit}
              onChange={(v) => update({ areaUnit: v })}
              options={[
                { value: 'auto', label: auto },
                { value: 'rai', label: t('unit.rai') },
                { value: 'ha', label: t('unit.ha') },
                { value: 'acre', label: 'ac' },
                { value: 'sqm', label: t('unit.sqm') },
              ]}
            />
          </Row>
          <Row label={t('set.temp')}>
            <Segmented
              value={settings.tempUnit}
              onChange={(v) => update({ tempUnit: v })}
              options={[{ value: 'auto', label: auto }, { value: 'c', label: '°C' }, { value: 'f', label: '°F' }]}
            />
          </Row>
          <Row label={t('set.rain')}>
            <Segmented
              value={settings.rainUnit}
              onChange={(v) => update({ rainUnit: v })}
              options={[{ value: 'auto', label: auto }, { value: 'mm', label: t('unit.mm') }, { value: 'in', label: t('unit.in') }]}
            />
          </Row>
        </Section>

        <Section icon={<MapIcon size={14} />} title={t('set.map')}>
          <Row label={t('set.mapType')}>
            <Segmented<MapType>
              value={settings.mapType}
              onChange={(v) => update({ mapType: v })}
              options={(['satellite', 'hybrid', 'roadmap'] as const).map((m) => ({ value: m, label: t(`map.layer.${m}`) }))}
            />
          </Row>
          <Row label={t('set.mapProvider')} desc={hasGoogleMaps ? 'Google Maps' : t('set.mapProviderEsri')} />
        </Section>

        <Section icon={<BellRing size={14} />} title={t('set.notifs')}>
          {notifRows.map((r) => (
            <Row key={r.key} label={t(r.label)} desc={t(r.desc)}>
              <Toggle
                label={t(r.label)}
                on={settings.notify[r.key]}
                onChange={(v) => update({ notify: { ...settings.notify, [r.key]: v } })}
              />
            </Row>
          ))}
        </Section>

        <Section icon={<Database size={14} />} title={t('set.data')}>
          <Row label={t('set.dataSource')} desc={isSupabaseReady ? t('set.connected') : t('set.mock')}>
            <span className={`size-2.5 shrink-0 rounded-full ${isSupabaseReady ? 'bg-brand-2' : 'bg-amber-ink'}`} />
          </Row>
          <button onClick={exportData} className="flex w-full items-center justify-between px-4 py-3 text-left text-[14px]">
            {t('set.export')}
            <Download size={16} className="text-muted" />
          </button>
          <button
            onClick={() => { s.reset(); showToast(t('set.resetDone')) }}
            className="flex w-full items-center justify-between px-4 py-3 text-left text-[14px] text-amber-ink"
          >
            {t('set.reset')}
            <RotateCcw size={16} />
          </button>
        </Section>

        <Section icon={<Info size={14} />} title={t('set.about')}>
          <Row label="TerraSequence" desc={t('set.subtitle')}><span className="text-[13px] text-muted">v0.3.0</span></Row>
          <Row label={t('set.satSources')} desc="NASA MODIS MOD13Q1 · NASA POWER (MERRA-2) · ISRIC SoilGrids · Open-Meteo" />
        </Section>
      </div>
    </motion.div>
  )
}
