export type PlanCode = 'A' | 'B' | 'C'

export type LatLng = [number, number]

export interface Plot {
  id: string
  name: string
  farmName: string
  areaRai: number
  lat: number
  lng: number
  crops: string[]
  soilType: string
  goals: string[]
  /** boundary vertices [lat, lng]; null when not drawn yet */
  polygon: LatLng[] | null
}

export interface SatelliteSnapshot {
  rainForecastMm: number
  soilMoisturePct: number
  surfaceTempC: number
  soil: {
    score: number
    delta: number
    n: number
    p: number
    k: number
    ph: number
    organicPct: number
  }
  moisture30d: number[]
  moistureLabels: [string, string, string]
  source: string
  updatedAt: string
}

export interface PlanStep {
  crop: string
  period: string
  /** month index from start (0 = พ.ย.) */
  start: number
  /** months long */
  length: number
}

export interface RotationPlan {
  code: PlanCode
  matchPct: number
  steps: PlanStep[]
  tagline: string
  reason: string
}

export interface Simulation {
  soilHealth: { plan: number[]; mono: number[]; delta: number }
  water: { crop: string; mono: number; plan: number }[]
  waterDelta: number
  yield: { plan: number[]; mono: number[]; delta: number }
}

export interface CalendarTask {
  id: string
  title: string
  due: string
  done: boolean
}

export interface WeatherDay {
  day: string
  icon: 'sun' | 'cloud' | 'rain'
  temp: number
  rainy?: boolean
}

export interface AppNotification {
  id: string
  title: string
  body: string
  time: string
  tone: 'warn' | 'info' | 'ok'
}
