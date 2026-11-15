/**
 * Real, keyless, CORS-enabled data sources (all called straight from the browser):
 *  - NASA GPM IMERG + SMAP   → satellite rain + soil moisture via /api/nasa (Earthdata token on the server)
 *  - NASA POWER daily point  → soil wetness (GWETTOP) + rain, 30-day history (fallback when GPM/SMAP unavailable)
 *  - NASA POWER climatology  → long-term monthly / annual rainfall
 *  - Open-Meteo forecast     → 7-day weather + soil surface temperature
 *  - ISRIC SoilGrids v2.0    → pH, organic carbon, total N, CEC, sand/silt/clay
 *  - ORNL DAAC MODIS subsets → MOD13Q1 NDVI (250 m, 16-day)
 * Results are cached in localStorage per ~100 m grid cell so we stay polite to each API.
 */
import type { LatLng } from './units'

export interface DayValue { date: string; value: number }

export interface WeatherDay {
  date: string
  tMax: number
  tMin: number
  precipMm: number
  precipProb: number | null
  code: number
}

export interface Weather {
  days: WeatherDay[]
  surfaceTempC: number | null
}

export interface PowerDaily {
  soilWetness: DayValue[] // 0-100 % saturation (GWETTOP × 100)
  rain: DayValue[] // mm/day — GPM IMERG when available, else POWER PRECTOTCORR
  rainSource?: 'gpm' | 'power'
  /** SMAP L3 surface soil moisture, converted to 0-100 % saturation (porosity ≈ 0.45) */
  smap?: DayValue[] | null
  /** latest SMAP volumetric water content, m³/m³ */
  smapVol?: number | null
}

/** Soil-saturation % used by the app: SMAP when it has ≥3 recent passes, else POWER GWETTOP. */
export function topsoilSeries(p: PowerDaily | null | undefined): { values: DayValue[]; source: 'smap' | 'power' } {
  if (p?.smap && p.smap.length >= 3) return { values: p.smap, source: 'smap' }
  return { values: p?.soilWetness ?? [], source: 'power' }
}

export interface Climatology {
  monthlyRainMm: number[] // Jan..Dec, mm/month
  annualRainMm: number
}

export type TextureBucket = 'light' | 'medium' | 'heavy'

export interface SoilProfile {
  ph: number
  socGkg: number
  nGkg: number
  cec: number
  sand: number
  silt: number
  clay: number
  texture: string // USDA class (English key)
  bucket: TextureBucket
  score: number // 0-100 heuristic
  sampledAt: LatLng
  shifted: boolean // true when the exact point was masked and a nearby point was used
}

const TTL = { weather: 60 * 60e3, power: 6 * 60 * 60e3, sat: 6 * 60 * 60e3, clim: 30 * 864e5, soil: 30 * 864e5, ndvi: 24 * 60 * 60e3 }

function cacheKey(kind: string, [lat, lng]: LatLng) {
  return `astroagri.${kind}.${lat.toFixed(3)},${lng.toFixed(3)}`
}

async function cached<T>(kind: keyof typeof TTL, at: LatLng, load: () => Promise<T>): Promise<T> {
  const key = cacheKey(kind, at)
  try {
    const raw = localStorage.getItem(key)
    if (raw) {
      const { t, v } = JSON.parse(raw) as { t: number; v: T }
      if (Date.now() - t < TTL[kind]) return v
    }
  } catch { /* ignore */ }
  const v = await load()
  try { localStorage.setItem(key, JSON.stringify({ t: Date.now(), v })) } catch { /* ignore */ }
  return v
}

async function getJson<T>(url: string, timeoutMs = 20000): Promise<T> {
  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), timeoutMs)
  try {
    const res = await fetch(url, { signal: ctrl.signal, headers: { Accept: 'application/json' } })
    if (!res.ok) throw new Error(`${res.status} ${url}`)
    return (await res.json()) as T
  } finally {
    clearTimeout(timer)
  }
}

const ymd = (d: Date) => d.toISOString().slice(0, 10).replace(/-/g, '')
const iso = (k: string) => `${k.slice(0, 4)}-${k.slice(4, 6)}-${k.slice(6, 8)}`

/* ---------------- NASA POWER ---------------- */

interface NasaSat { gpm: DayValue[] | null; smap: DayValue[] | null }

/** GPM + SMAP through our Vercel function. Only successful responses are cached; null on failure. */
async function getNasaSat(at: LatLng): Promise<NasaSat | null> {
  try {
    return await cached('sat', at, () =>
      getJson<NasaSat>(`/api/nasa?lat=${at[0].toFixed(2)}&lng=${at[1].toFixed(2)}`, 45000),
    )
  } catch {
    return null
  }
}

const POROSITY = 0.45

export function getPowerDaily(at: LatLng): Promise<PowerDaily> {
  return (async () => {
    const [power, sat] = await Promise.all([getPowerOnly(at), getNasaSat(at)])
    const gpm = sat?.gpm && sat.gpm.length >= 20 ? sat.gpm : null
    const smap = sat?.smap?.length
      ? sat.smap.map((d) => ({ date: d.date, value: +Math.min(100, (d.value / POROSITY) * 100).toFixed(1) }))
      : null
    return {
      soilWetness: power.soilWetness,
      rain: gpm ?? power.rain,
      rainSource: gpm ? 'gpm' : 'power',
      smap,
      smapVol: sat?.smap?.length ? sat.smap[sat.smap.length - 1].value : null,
    } satisfies PowerDaily
  })()
}

function getPowerOnly(at: LatLng): Promise<PowerDaily> {
  return cached('power', at, async () => {
    const end = new Date()
    const start = new Date(end.getTime() - 40 * 864e5)
    const url =
      'https://power.larc.nasa.gov/api/temporal/daily/point?parameters=GWETTOP,PRECTOTCORR&community=AG' +
      `&latitude=${at[0]}&longitude=${at[1]}&start=${ymd(start)}&end=${ymd(end)}&format=JSON`
    const d = await getJson<{ properties: { parameter: Record<string, Record<string, number>> } }>(url)
    const p = d.properties.parameter
    const series = (code: string, scale = 1) =>
      Object.entries(p[code] ?? {})
        .filter(([, v]) => v > -998)
        .map(([k, v]) => ({ date: iso(k), value: +(v * scale).toFixed(2) }))
        .slice(-30)
    return { soilWetness: series('GWETTOP', 100), rain: series('PRECTOTCORR') }
  })
}

const MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC']
const DAYS_IN = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31]

export function getClimatology(at: LatLng): Promise<Climatology> {
  return cached('clim', at, async () => {
    const url =
      'https://power.larc.nasa.gov/api/temporal/climatology/point?parameters=PRECTOTCORR&community=AG' +
      `&latitude=${at[0]}&longitude=${at[1]}&format=JSON`
    const d = await getJson<{ properties: { parameter: { PRECTOTCORR: Record<string, number> } } }>(url)
    const r = d.properties.parameter.PRECTOTCORR
    return {
      monthlyRainMm: MONTHS.map((m, i) => +(r[m] * DAYS_IN[i]).toFixed(0)),
      annualRainMm: Math.round(r.ANN * 365),
    }
  })
}

/* ---------------- Open-Meteo ---------------- */

export function getWeather(at: LatLng): Promise<Weather> {
  return cached('weather', at, async () => {
    const url =
      `https://api.open-meteo.com/v1/forecast?latitude=${at[0]}&longitude=${at[1]}` +
      '&daily=temperature_2m_max,temperature_2m_min,precipitation_sum,precipitation_probability_max,weather_code' +
      '&hourly=soil_temperature_0cm&timezone=auto&forecast_days=7'
    const d = await getJson<{
      utc_offset_seconds: number
      daily: { time: string[]; temperature_2m_max: number[]; temperature_2m_min: number[]; precipitation_sum: number[]; precipitation_probability_max: (number | null)[]; weather_code: number[] }
      hourly: { time: string[]; soil_temperature_0cm: (number | null)[] }
    }>(url)
    const local = new Date(Date.now() + d.utc_offset_seconds * 1000).toISOString().slice(0, 13)
    const hi = d.hourly.time.findIndex((t) => t.startsWith(local))
    return {
      days: d.daily.time.map((date, i) => ({
        date,
        tMax: d.daily.temperature_2m_max[i],
        tMin: d.daily.temperature_2m_min[i],
        precipMm: d.daily.precipitation_sum[i] ?? 0,
        precipProb: d.daily.precipitation_probability_max[i],
        code: d.daily.weather_code[i],
      })),
      surfaceTempC: hi >= 0 ? d.hourly.soil_temperature_0cm[hi] : null,
    }
  })
}

/* ---------------- ISRIC SoilGrids ---------------- */

const SOIL_PROPS = ['phh2o', 'soc', 'nitrogen', 'cec', 'sand', 'silt', 'clay']
const DEPTHS: [string, number][] = [['0-5cm', 5], ['5-15cm', 10], ['15-30cm', 15]]

/** USDA texture triangle → class key */
export function usdaTexture(sand: number, silt: number, clay: number): string {
  if (silt + 1.5 * clay < 15) return 'sand'
  if (silt + 2 * clay < 30) return 'loamy sand'
  if ((clay >= 7 && clay < 20 && sand > 52) || (clay < 7 && silt < 50)) return 'sandy loam'
  if (clay >= 7 && clay < 27 && silt >= 28 && silt < 50 && sand <= 52) return 'loam'
  if (silt >= 80 && clay < 12) return 'silt'
  if ((silt >= 50 && clay >= 12 && clay < 27) || (silt >= 50 && silt < 80 && clay < 12)) return 'silt loam'
  if (clay >= 20 && clay < 35 && silt < 28 && sand > 45) return 'sandy clay loam'
  if (clay >= 27 && clay < 40 && sand > 20 && sand <= 45) return 'clay loam'
  if (clay >= 27 && clay < 40 && sand <= 20) return 'silty clay loam'
  if (clay >= 35 && sand > 45) return 'sandy clay'
  if (clay >= 40 && silt >= 40) return 'silty clay'
  return 'clay'
}

export function textureBucket(t: string): TextureBucket {
  if (['sand', 'loamy sand', 'sandy loam'].includes(t)) return 'light'
  if (['loam', 'silt loam', 'silt', 'sandy clay loam', 'clay loam'].includes(t)) return 'medium'
  return 'heavy'
}

const lerp = (v: number, a: number, b: number) => Math.max(0, Math.min(1, (v - a) / (b - a)))

/** Heuristic 0-100 soil score (pH 25%, SOC 25%, N 20%, CEC 20%, texture 10%). Not a published standard. */
function soilScore(s: Omit<SoilProfile, 'score' | 'sampledAt' | 'shifted'>) {
  const ph = s.ph >= 6 && s.ph <= 7 ? 1 : s.ph < 6 ? lerp(s.ph, 4.5, 6) : 1 - lerp(s.ph, 7, 8.5)
  const soc = lerp(s.socGkg, 5, 20)
  const n = lerp(s.nGkg, 0.5, 2)
  const cec = lerp(s.cec, 3, 25)
  const tex = { medium: 1, heavy: 0.7, light: 0.6 }[s.bucket]
  return Math.round(100 * (0.25 * ph + 0.25 * soc + 0.2 * n + 0.2 * cec + 0.1 * tex))
}

interface SoilGridsResponse {
  properties: { layers: { name: string; unit_measure: { d_factor: number }; depths: { label: string; values: { mean: number | null } }[] }[] }
}

async function querySoil([lat, lng]: LatLng) {
  const qs = SOIL_PROPS.map((p) => `property=${p}`).join('&') + '&' + DEPTHS.map(([d]) => `depth=${d}`).join('&')
  const d = await getJson<SoilGridsResponse>(`https://rest.isric.org/soilgrids/v2.0/properties/query?lon=${lng}&lat=${lat}&${qs}&value=mean`)
  const out: Record<string, number> = {}
  for (const layer of d.properties.layers) {
    let sum = 0
    let w = 0
    for (const [label, weight] of DEPTHS) {
      const v = layer.depths.find((x) => x.label === label)?.values.mean
      if (v != null) { sum += (v / layer.unit_measure.d_factor) * weight; w += weight }
    }
    if (!w) return null // masked (urban / water)
    out[layer.name] = sum / w
  }
  return out
}

export function getSoil(at: LatLng): Promise<SoilProfile | null> {
  return cached('soil', at, async () => {
    // try the plot, then nearby points (~1-2 km) when the exact cell is masked
    const offsets: LatLng[] = [[0, 0], [0.01, 0], [-0.01, 0], [0, 0.01], [0, -0.01]]
    for (const [dy, dx] of offsets) {
      const p: LatLng = [+(at[0] + dy).toFixed(5), +(at[1] + dx).toFixed(5)]
      const r = await querySoil(p)
      if (!r) continue
      const texture = usdaTexture(r.sand, r.silt, r.clay)
      const base = {
        ph: +r.phh2o.toFixed(1), socGkg: +r.soc.toFixed(1), nGkg: +r.nitrogen.toFixed(2), cec: +r.cec.toFixed(1),
        sand: Math.round(r.sand), silt: Math.round(r.silt), clay: Math.round(r.clay), texture, bucket: textureBucket(texture),
      }
      return { ...base, score: soilScore(base), sampledAt: p, shifted: dy !== 0 || dx !== 0 }
    }
    return null
  })
}

/* ---------------- ORNL DAAC MODIS (MOD13Q1 NDVI) ---------------- */

const doy = (d: Date) => {
  const start = Date.UTC(d.getUTCFullYear(), 0, 0)
  return Math.floor((d.getTime() - start) / 864e5)
}
const modisDate = (d: Date) => `A${d.getUTCFullYear()}${String(doy(d)).padStart(3, '0')}`

interface ModisSubset { scale: string; subset: { calendar_date: string; data: number[] }[] }

/** Last ~5 months of 16-day NDVI composites (max 10 per ORNL request), cloud-flagged values dropped. */
export function getNdvi(at: LatLng): Promise<DayValue[]> {
  return cached('ndvi', at, async () => {
    const end = new Date()
    const start = new Date(end.getTime() - 150 * 864e5)
    const base =
      `https://modis.ornl.gov/rst/api/v1/MOD13Q1/subset?latitude=${at[0]}&longitude=${at[1]}` +
      `&startDate=${modisDate(start)}&endDate=${modisDate(end)}&kmAboveBelow=0&kmLeftRight=0`
    const [ndvi, rel] = await Promise.all([
      getJson<ModisSubset>(`${base}&band=250m_16_days_NDVI`, 45000),
      getJson<ModisSubset>(`${base}&band=250m_16_days_pixel_reliability`, 45000).catch(() => null),
    ])
    const all = ndvi.subset
      .map((s) => ({
        date: s.calendar_date,
        raw: s.data[0],
        rel: rel?.subset.find((x) => x.calendar_date === s.calendar_date)?.data[0],
      }))
      .filter((s) => s.raw != null && s.raw !== -3000)
    // keep good/marginal pixels (0-1); in the cloudy tropics fall back to all values if too few remain
    const clear = all.filter((s) => s.rel == null || s.rel <= 1)
    return (clear.length >= 3 ? clear : all).map((s) => ({ date: s.date, value: +(s.raw * 0.0001).toFixed(3) }))
  })
}
