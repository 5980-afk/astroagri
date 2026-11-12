import { APIProvider, Map, useMap } from '@vis.gl/react-google-maps'
import { useEffect, useRef } from 'react'
import type { LatLng } from '../../data/types'
import { GOOGLE_MAPS_KEY, type PlotMapProps } from './types'

const same = (a: LatLng[], b: LatLng[]) =>
  a.length === b.length && a.every((p, i) => Math.abs(p[0] - b[i][0]) < 1e-9 && Math.abs(p[1] - b[i][1]) < 1e-9)

/** Editable polygon: drag vertices, drag midpoints to insert new vertices. */
function EditablePolygon({ points, onChange }: { points: LatLng[]; onChange: (p: LatLng[]) => void }) {
  const map = useMap()
  const poly = useRef<google.maps.Polygon | null>(null)
  const syncing = useRef(false)
  const latest = useRef(points)
  latest.current = points
  const cb = useRef(onChange)
  cb.current = onChange

  useEffect(() => {
    if (!map) return
    const p = new google.maps.Polygon({
      map,
      editable: true,
      strokeColor: '#ffffff',
      strokeWeight: 2.5,
      fillColor: '#c9e59b',
      fillOpacity: 0.28,
      clickable: false,
    })
    poly.current = p
    const path = p.getPath()
    const read = () => {
      if (syncing.current) return
      const next = path.getArray().map((ll) => [+ll.lat().toFixed(7), +ll.lng().toFixed(7)] as LatLng)
      if (!same(next, latest.current)) cb.current(next)
    }
    const ls = ['set_at', 'insert_at', 'remove_at'].map((ev) => path.addListener(ev, read))
    return () => {
      ls.forEach((l) => l.remove())
      p.setMap(null)
      poly.current = null
    }
  }, [map])

  // push external changes (tap to add, undo, clear) into the polygon's path
  useEffect(() => {
    const p = poly.current
    if (!p) return
    const path = p.getPath()
    const current = path.getArray().map((ll) => [ll.lat(), ll.lng()] as LatLng)
    if (same(current, points)) return
    syncing.current = true
    path.clear()
    points.forEach(([lat, lng]) => path.push(new google.maps.LatLng(lat, lng)))
    syncing.current = false
  }, [points, map])

  return null
}

function Controller({ points, focus }: Pick<PlotMapProps, 'points' | 'focus'>) {
  const map = useMap()
  const fitted = useRef(false)
  useEffect(() => {
    if (!map || fitted.current || points.length < 2) return
    fitted.current = true
    const b = new google.maps.LatLngBounds()
    points.forEach(([lat, lng]) => b.extend({ lat, lng }))
    map.fitBounds(b, 40)
  }, [map, points])
  useEffect(() => {
    if (!map || !focus) return
    map.panTo({ lat: focus.at[0], lng: focus.at[1] })
    map.setZoom(18)
  }, [map, focus])
  return null
}

export default function GooglePlotMap({ points, onChange, center, mapType, focus, lang, region }: PlotMapProps) {
  return (
    <APIProvider apiKey={GOOGLE_MAPS_KEY} language={lang} region={region ?? undefined}>
      <Map
        className="h-full w-full"
        defaultCenter={{ lat: center[0], lng: center[1] }}
        defaultZoom={17}
        mapTypeId={mapType}
        tilt={0}
        gestureHandling="greedy"
        disableDefaultUI
        clickableIcons={false}
        onClick={(e) => {
          const ll = e.detail.latLng
          if (ll) onChange([...points, [+ll.lat.toFixed(7), +ll.lng.toFixed(7)]])
        }}
      >
        <EditablePolygon points={points} onChange={onChange} />
        <Controller points={points} focus={focus} />
      </Map>
    </APIProvider>
  )
}
