/**
 * Data access layer. Every function tries Supabase first and falls back to
 * mock data when Supabase isn't configured (or the table is still empty),
 * so the UI works today and switches to real data once tables are filled.
 */
import { supabase } from './supabase'
import {
  mockNotifications, mockPlans, mockPlot, mockSatellite, mockSimulations, mockTasks, mockWeather,
} from '../data/mock'
import type {
  AppNotification, CalendarTask, PlanCode, Plot, RotationPlan, SatelliteSnapshot, Simulation, WeatherDay,
} from '../data/types'

const delay = (ms = 450) => new Promise<void>((r) => setTimeout(r, ms))

async function fromDb<T>(query: () => Promise<T | null | undefined>, fallback: T): Promise<T> {
  if (!supabase) {
    await delay()
    return structuredClone(fallback)
  }
  try {
    const data = await query()
    return data ?? structuredClone(fallback)
  } catch (err) {
    console.warn('[api] Supabase error, using mock data', err)
    return structuredClone(fallback)
  }
}

export function getPlot(): Promise<Plot> {
  return fromDb(async () => {
    const { data, error } = await supabase!.from('plots').select('*').order('created_at').limit(1).maybeSingle()
    if (error) throw error
    if (!data) return null
    return {
      id: data.id, name: data.name, farmName: data.farm_name, areaRai: Number(data.area_rai),
      lat: Number(data.lat), lng: Number(data.lng), crops: data.crops ?? [], soilType: data.soil_type ?? '',
      goals: data.goals ?? [], polygon: (data.polygon as Plot['polygon']) ?? null,
    } satisfies Plot
  }, mockPlot)
}

export async function savePlot(plot: Plot): Promise<void> {
  if (!supabase) return delay(600)
  const row = {
    name: plot.name, farm_name: plot.farmName, area_rai: plot.areaRai, lat: plot.lat, lng: plot.lng,
    crops: plot.crops, soil_type: plot.soilType, goals: plot.goals, polygon: plot.polygon,
    updated_at: new Date().toISOString(),
  }
  const { error } = plot.id === mockPlot.id
    ? await supabase.from('plots').insert(row)
    : await supabase.from('plots').update(row).eq('id', plot.id)
  if (error) throw error
}

export function getSatellite(): Promise<SatelliteSnapshot> {
  return fromDb(async () => {
    const { data, error } = await supabase!
      .from('satellite_snapshots').select('payload').order('observed_at', { ascending: false }).limit(1).maybeSingle()
    if (error) throw error
    return (data?.payload as SatelliteSnapshot | undefined) ?? null
  }, mockSatellite)
}

export function getPlans(): Promise<RotationPlan[]> {
  return fromDb(async () => {
    const { data, error } = await supabase!.from('rotation_plans').select('*').order('code')
    if (error) throw error
    if (!data?.length) return null
    return data.map((r) => ({
      code: r.code, matchPct: r.match_pct, steps: r.steps, tagline: r.tagline, reason: r.reason,
    })) as RotationPlan[]
  }, mockPlans)
}

export function getSimulation(code: PlanCode): Promise<Simulation> {
  return fromDb(async () => {
    const { data, error } = await supabase!
      .from('simulations').select('payload').eq('plan_code', code).maybeSingle()
    if (error) throw error
    return (data?.payload as Simulation | undefined) ?? null
  }, mockSimulations[code])
}

export function getTasks(): Promise<CalendarTask[]> {
  return fromDb(async () => {
    const { data, error } = await supabase!.from('calendar_tasks').select('*').order('sort')
    if (error) throw error
    if (!data?.length) return null
    return data.map((r) => ({ id: r.id, title: r.title, due: r.due_label, done: r.done }))
  }, mockTasks)
}

export async function setTaskDone(id: string, done: boolean): Promise<void> {
  if (!supabase) return
  const { error } = await supabase.from('calendar_tasks').update({ done }).eq('id', id)
  if (error) console.warn('[api] could not update task', error)
}

export function getWeather(): Promise<WeatherDay[]> {
  return fromDb(async () => null, mockWeather)
}

export function getNotifications(): Promise<AppNotification[]> {
  return fromDb(async () => {
    const { data, error } = await supabase!.from('notifications').select('*').order('created_at', { ascending: false })
    if (error) throw error
    if (!data?.length) return null
    return data.map((r) => ({ id: r.id, title: r.title, body: r.body, time: r.time_label, tone: r.tone }))
  }, mockNotifications)
}
