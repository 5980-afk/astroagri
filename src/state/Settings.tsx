import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { DATA, LOCALES, TH_MONTHS, TH_WEEKDAYS, UI, type Key, type Lang } from '../i18n/dict'
import { fetchCountryFromIp, guessCountryFromDevice, langForCountry, type CountrySource } from '../lib/country'
import {
  autoAreaUnit, autoRainUnit, autoTempUnit, cToF, mmToIn, raiBreakdown, SQM_PER,
  type AreaUnit, type RainUnit, type TempUnit,
} from '../lib/units'

export type MapType = 'satellite' | 'hybrid' | 'roadmap'

export interface Settings {
  language: 'auto' | Lang
  areaUnit: 'auto' | AreaUnit
  tempUnit: 'auto' | TempUnit
  rainUnit: 'auto' | RainUnit
  mapType: MapType
  notify: { weather: boolean; satellite: boolean; soil: boolean }
}

export const DEFAULT_SETTINGS: Settings = {
  language: 'auto',
  areaUnit: 'auto',
  tempUnit: 'auto',
  rainUnit: 'auto',
  mapType: 'hybrid',
  notify: { weather: true, satellite: true, soil: true },
}

type Vars = Record<string, string | number>

interface Ctx {
  settings: Settings
  update: (patch: Partial<Settings>) => void
  reset: () => void
  country: string | null
  countrySource: CountrySource
  redetect: () => Promise<void>
  lang: Lang
  locale: string
  area: AreaUnit
  temp: TempUnit
  rain: RainUnit
  t: (key: Key, vars?: Vars) => string
  /** translate a data value stored in Thai */
  td: (value: string, vars?: Vars) => string
  num: (v: number, digits?: number) => string
  fmtArea: (m2: number) => { value: string; unit: string; detail: string | null }
  fmtTemp: (c: number) => { value: number; unit: string }
  fmtRain: (mm: number) => { value: number; unit: string }
  fmtLength: (m: number) => string
  countryName: (code: string | null) => string
}

const SettingsCtx = createContext<Ctx | null>(null)
const KEY = 'astroagri.settings'
const COUNTRY_KEY = 'astroagri.country'

function load(): Settings {
  try {
    const raw = localStorage.getItem(KEY)
    if (raw) {
      const s = JSON.parse(raw) as Partial<Settings>
      return { ...DEFAULT_SETTINGS, ...s, notify: { ...DEFAULT_SETTINGS.notify, ...s.notify } }
    }
  } catch { /* storage unavailable */ }
  return DEFAULT_SETTINGS
}

function loadCountry(): { country: string | null; source: CountrySource } {
  try {
    const raw = sessionStorage.getItem(COUNTRY_KEY)
    if (raw) return JSON.parse(raw)
  } catch { /* ignore */ }
  return { country: guessCountryFromDevice(), source: 'device' }
}

const fill = (s: string, vars?: Vars) =>
  vars ? s.replace(/\{(\w+)\}/g, (_, k) => (k in vars ? String(vars[k]) : `{${k}}`)) : s

export function SettingsProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState<Settings>(load)
  const [{ country, source }, setCountry] = useState(loadCountry)

  const save = (s: Settings) => {
    try { localStorage.setItem(KEY, JSON.stringify(s)) } catch { /* ignore */ }
  }
  const update = useCallback((patch: Partial<Settings>) => {
    setSettings((prev) => {
      const next = { ...prev, ...patch }
      save(next)
      return next
    })
  }, [])
  const reset = useCallback(() => {
    save(DEFAULT_SETTINGS)
    setSettings(DEFAULT_SETTINGS)
  }, [])

  const redetect = useCallback(async () => {
    const ip = await fetchCountryFromIp()
    const next = ip ? { country: ip, source: 'ip' as const } : { country: guessCountryFromDevice(), source: 'device' as const }
    setCountry(next)
    try { sessionStorage.setItem(COUNTRY_KEY, JSON.stringify(next)) } catch { /* ignore */ }
  }, [])

  useEffect(() => {
    if (source !== 'ip') void redetect()
    // run once on start
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const value = useMemo<Ctx>(() => {
    const lang = settings.language === 'auto' ? langForCountry(country) : settings.language
    const locale = LOCALES[lang]
    const area = settings.areaUnit === 'auto' ? autoAreaUnit(country) : settings.areaUnit
    const temp = settings.tempUnit === 'auto' ? autoTempUnit(country) : settings.tempUnit
    const rain = settings.rainUnit === 'auto' ? autoRainUnit(country) : settings.rainUnit

    const t = (key: Key, vars?: Vars) => fill(UI[lang][key] ?? UI.th[key] ?? key, vars)

    const monthFmt = new Intl.DateTimeFormat(locale, { month: 'short' })
    const localMonths = TH_MONTHS.map((_, i) => monthFmt.format(new Date(2026, i, 15)))
    const dayFmt = new Intl.DateTimeFormat(locale, { weekday: 'short' })
    // 2026-11-08 is a Sunday
    const localDays = TH_WEEKDAYS.map((_, i) => dayFmt.format(new Date(2026, 10, 8 + i)))

    const td = (v: string, vars?: Vars) => {
      if (lang === 'th') return fill(v, vars)
      const hit = DATA[v]?.[lang]
      if (hit) return fill(hit, vars)
      const wd = TH_WEEKDAYS.indexOf(v)
      if (wd >= 0) return localDays[wd]
      let out = v
      TH_MONTHS.forEach((m, i) => { out = out.split(m).join(localMonths[i]) })
      return fill(out, vars)
    }

    const num = (v: number, digits = 0) =>
      new Intl.NumberFormat(locale, { minimumFractionDigits: digits, maximumFractionDigits: digits }).format(v)

    const unitLabel: Record<AreaUnit, Key> = { rai: 'unit.rai', ha: 'unit.ha', acre: 'unit.acre', sqm: 'unit.sqm' }
    const fmtArea = (m2: number) => {
      const v = m2 / SQM_PER[area]
      const value = area === 'sqm' ? num(v) : num(v, v < 10 ? 2 : 1)
      let detail: string | null = null
      if (area === 'rai') detail = t('unit.raiBreakdown', raiBreakdown(m2))
      else if (area !== 'sqm') detail = `${num(m2)} ${t('unit.sqm')}`
      return { value, unit: t(unitLabel[area]), detail }
    }
    const fmtTemp = (c: number) => (temp === 'f' ? { value: +cToF(c).toFixed(1), unit: '°F' } : { value: c, unit: '°C' })
    const fmtRain = (mm: number) =>
      rain === 'in' ? { value: +mmToIn(mm).toFixed(2), unit: t('unit.in') } : { value: mm, unit: t('unit.mm') }
    const fmtLength = (m: number) => (m >= 1000 ? `${num(m / 1000, 2)} ${t('unit.km')}` : `${num(m)} ${t('unit.m')}`)

    const names = new Intl.DisplayNames([locale], { type: 'region' })
    const countryName = (code: string | null) => {
      if (!code) return t('set.countryUnknown')
      try { return names.of(code) ?? code } catch { return code }
    }

    return {
      settings, update, reset, country, countrySource: source, redetect,
      lang, locale, area, temp, rain, t, td, num, fmtArea, fmtTemp, fmtRain, fmtLength, countryName,
    }
  }, [settings, update, reset, country, source, redetect])

  useEffect(() => {
    document.documentElement.lang = value.lang
  }, [value.lang])

  return <SettingsCtx.Provider value={value}>{children}</SettingsCtx.Provider>
}

export function useSettings() {
  const v = useContext(SettingsCtx)
  if (!v) throw new Error('useSettings outside provider')
  return v
}
