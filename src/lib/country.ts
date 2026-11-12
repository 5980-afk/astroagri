import type { Lang } from '../i18n/dict'

export type CountrySource = 'ip' | 'device'

const TZ_COUNTRY: Record<string, string> = {
  'Asia/Bangkok': 'TH',
  'Asia/Ho_Chi_Minh': 'VN',
  'Asia/Saigon': 'VN',
  'Asia/Vientiane': 'LA',
  'Asia/Phnom_Penh': 'KH',
  'Asia/Yangon': 'MM',
  'Asia/Kuala_Lumpur': 'MY',
  'Asia/Singapore': 'SG',
  'Asia/Jakarta': 'ID',
  'Asia/Manila': 'PH',
  'Asia/Tokyo': 'JP',
  'Asia/Seoul': 'KR',
  'Asia/Shanghai': 'CN',
  'Asia/Kolkata': 'IN',
  'Europe/London': 'GB',
  'Australia/Sydney': 'AU',
  'America/New_York': 'US',
  'America/Chicago': 'US',
  'America/Denver': 'US',
  'America/Los_Angeles': 'US',
}

/** Instant, offline guess from the device's time zone, then its locale region. */
export function guessCountryFromDevice(): string | null {
  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone
    if (TZ_COUNTRY[tz]) return TZ_COUNTRY[tz]
  } catch { /* ignore */ }
  for (const l of navigator.languages ?? [navigator.language]) {
    const region = l.split('-')[1]
    if (region && region.length === 2) return region.toUpperCase()
  }
  return null
}

/** Country from the visitor's network location (Vercel edge header via /api/geo). */
export async function fetchCountryFromIp(timeoutMs = 2500): Promise<string | null> {
  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), timeoutMs)
  try {
    const res = await fetch('/api/geo', { signal: ctrl.signal, cache: 'no-store' })
    if (!res.ok || !res.headers.get('content-type')?.includes('json')) return null
    const { country } = (await res.json()) as { country: string | null }
    return country && /^[A-Z]{2}$/.test(country) ? country : null
  } catch {
    return null
  } finally {
    clearTimeout(timer)
  }
}

export function langForCountry(country: string | null): Lang {
  if (country === 'TH') return 'th'
  if (country === 'VN') return 'vi'
  return 'en'
}
