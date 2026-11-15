import { useEffect, useState } from 'react'
import type { Plot } from '../data/types'
import { getPlot } from './api'
import { getClimatology, getNdvi, getPowerDaily, getSoil, getWeather } from './datasources'
import { centroid, type LatLng } from './units'

export interface Source<T> {
  data: T | null
  loading: boolean
  error: boolean
}

let plotPromise: Promise<Plot> | null = null
/** One plot fetch shared by every page; call `refreshPlot()` after saving. */
export function sharedPlot() {
  plotPromise ??= getPlot()
  return plotPromise
}
export function refreshPlot() {
  plotPromise = null
}

export function plotLocation(p: Plot): LatLng {
  return (p.polygon && p.polygon.length >= 3 ? centroid(p.polygon) : null) ?? [p.lat, p.lng]
}

const inflight = new Map<string, Promise<unknown>>()

/** Load one data source for the plot location, deduplicating concurrent calls. */
export function useSource<T>(name: string, load: (at: LatLng) => Promise<T>, at: LatLng | null): Source<T> {
  const [state, setState] = useState<Source<T>>({ data: null, loading: true, error: false })
  const key = at ? `${name}:${at[0].toFixed(4)},${at[1].toFixed(4)}` : null

  useEffect(() => {
    if (!at || !key) return
    let alive = true
    setState((s) => ({ ...s, loading: true, error: false }))
    let p = inflight.get(key) as Promise<T> | undefined
    if (!p) {
      p = load(at)
      inflight.set(key, p)
      p.finally(() => inflight.delete(key)).catch(() => { /* handled below */ })
    }
    p.then(
      (data) => alive && setState({ data, loading: false, error: false }),
      (err) => {
        console.warn(`[${name}]`, err)
        if (alive) setState({ data: null, loading: false, error: true })
      },
    )
    return () => { alive = false }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])

  return state
}

export function usePlotLocation() {
  const [plot, setPlot] = useState<Plot | null>(null)
  useEffect(() => {
    let alive = true
    sharedPlot().then((p) => alive && setPlot(p))
    return () => { alive = false }
  }, [])
  return { plot, at: plot ? plotLocation(plot) : null }
}

export const useWeather = (at: LatLng | null) => useSource('weather', getWeather, at)
export const usePower = (at: LatLng | null) => useSource('power', getPowerDaily, at)
export const useClimatology = (at: LatLng | null) => useSource('clim', getClimatology, at)
export const useSoil = (at: LatLng | null) => useSource('soil', getSoil, at)
export const useNdvi = (at: LatLng | null) => useSource('ndvi', getNdvi, at)
