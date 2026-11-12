import type { LatLng } from '../../data/types'
import type { MapType } from '../../state/Settings'

export interface PlotMapProps {
  points: LatLng[]
  onChange: (pts: LatLng[]) => void
  center: LatLng
  mapType: MapType
  /** when this changes, the map flies to `focus` */
  focus: { at: LatLng; n: number } | null
  lang: string
  region: string | null
}

export const GOOGLE_MAPS_KEY = (import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined) || ''
export const hasGoogleMaps = GOOGLE_MAPS_KEY.length > 0
