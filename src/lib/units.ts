export type AreaUnit = 'rai' | 'ha' | 'acre' | 'sqm'
export type TempUnit = 'c' | 'f'
export type RainUnit = 'mm' | 'in'
export type LatLng = [number, number]

const F_COUNTRIES = new Set(['US', 'BS', 'BZ', 'KY', 'PW', 'LR'])
const ACRE_COUNTRIES = new Set(['US', 'GB', 'MM', 'LR'])

export function autoAreaUnit(country: string | null): AreaUnit {
  if (country === 'TH') return 'rai'
  if (country && ACRE_COUNTRIES.has(country)) return 'acre'
  return 'ha'
}
export const autoTempUnit = (c: string | null): TempUnit => (c && F_COUNTRIES.has(c) ? 'f' : 'c')
export const autoRainUnit = (c: string | null): RainUnit => (c === 'US' ? 'in' : 'mm')

export const SQM_PER: Record<AreaUnit, number> = { rai: 1600, ha: 10000, acre: 4046.8564224, sqm: 1 }

const R = 6378137 // WGS84 equatorial radius (m)
const rad = (d: number) => (d * Math.PI) / 180

/** Geodesic polygon area in m² (spherical excess, same method as Turf / Google geometry). */
export function polygonAreaM2(pts: LatLng[]): number {
  if (pts.length < 3) return 0
  let total = 0
  for (let i = 0; i < pts.length; i++) {
    const [lat1, lng1] = pts[i]
    const [lat2, lng2] = pts[(i + 1) % pts.length]
    total += rad(lng2 - lng1) * (2 + Math.sin(rad(lat1)) + Math.sin(rad(lat2)))
  }
  return Math.abs((total * R * R) / 2)
}

/** Haversine distance in m */
export function distanceM([lat1, lng1]: LatLng, [lat2, lng2]: LatLng): number {
  const dLat = rad(lat2 - lat1)
  const dLng = rad(lng2 - lng1)
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(dLng / 2) ** 2
  return 2 * 6371008.8 * Math.asin(Math.sqrt(a))
}

export function perimeterM(pts: LatLng[]): number {
  if (pts.length < 2) return 0
  let d = 0
  for (let i = 0; i < pts.length; i++) {
    if (i === pts.length - 1 && pts.length < 3) break
    d += distanceM(pts[i], pts[(i + 1) % pts.length])
  }
  return d
}

export function centroid(pts: LatLng[]): LatLng | null {
  if (!pts.length) return null
  const s = pts.reduce((a, p) => [a[0] + p[0], a[1] + p[1]], [0, 0])
  return [s[0] / pts.length, s[1] / pts.length]
}

/** Thai land units: 1 rai = 4 ngan = 400 square wa */
export function raiBreakdown(m2: number) {
  const totalWa = Math.round(m2 / 4)
  return { r: Math.floor(totalWa / 400), n: Math.floor((totalWa % 400) / 100), w: totalWa % 100 }
}

export const cToF = (c: number) => (c * 9) / 5 + 32
export const mmToIn = (mm: number) => mm / 25.4
