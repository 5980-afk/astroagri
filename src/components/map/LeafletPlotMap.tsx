import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { useEffect, useMemo, useRef } from 'react'
import { MapContainer, Marker, Polygon, Polyline, TileLayer, useMap, useMapEvents } from 'react-leaflet'
import type { LatLng } from '../../data/types'
import type { PlotMapProps } from './types'

const ESRI_IMAGERY = 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}'
const ESRI_LABELS = 'https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}'
const ESRI_ROADS = 'https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Transportation/MapServer/tile/{z}/{y}/{x}'
const OSM = 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png'
const ESRI_ATTR = 'Tiles &copy; Esri &mdash; Maxar, Earthstar Geographics'
const OSM_ATTR = '&copy; OpenStreetMap contributors'

const vertexIcon = (first: boolean) =>
  L.divIcon({
    className: '',
    html: `<div class="plot-vertex${first ? ' plot-vertex--first' : ''}"></div>`,
    iconSize: [22, 22],
    iconAnchor: [11, 11],
  })

function ClickToAdd({ onAdd }: { onAdd: (p: LatLng) => void }) {
  useMapEvents({ click: (e) => onAdd([+e.latlng.lat.toFixed(7), +e.latlng.lng.toFixed(7)]) })
  return null
}

function Controller({ points, focus }: { points: LatLng[]; focus: PlotMapProps['focus'] }) {
  const map = useMap()
  const fitted = useRef(false)
  useEffect(() => {
    if (fitted.current || points.length < 2) return
    fitted.current = true
    map.fitBounds(L.latLngBounds(points), { padding: [40, 40], maxZoom: 18 })
  }, [map, points])
  useEffect(() => {
    if (focus) map.flyTo(focus.at, 18, { duration: 1.2 })
  }, [map, focus])
  return null
}

export default function LeafletPlotMap({ points, onChange, center, mapType, focus }: PlotMapProps) {
  const icons = useMemo(() => [vertexIcon(true), vertexIcon(false)], [])

  return (
    <MapContainer
      center={center}
      zoom={17}
      maxZoom={19}
      zoomControl={false}
      attributionControl
      className="h-full w-full"
      style={{ background: '#1d2a22' }}
    >
      {mapType === 'roadmap' ? (
        <TileLayer url={OSM} attribution={OSM_ATTR} maxZoom={19} />
      ) : (
        <TileLayer url={ESRI_IMAGERY} attribution={ESRI_ATTR} maxZoom={19} maxNativeZoom={19} />
      )}
      {mapType === 'hybrid' && (
        <>
          <TileLayer url={ESRI_ROADS} maxZoom={19} />
          <TileLayer url={ESRI_LABELS} maxZoom={19} />
        </>
      )}

      <ClickToAdd onAdd={(p) => onChange([...points, p])} />
      <Controller points={points} focus={focus} />

      {points.length >= 3 ? (
        <Polygon
          positions={points}
          pathOptions={{ color: '#ffffff', weight: 2.5, dashArray: '7 6', fillColor: '#c9e59b', fillOpacity: 0.28 }}
        />
      ) : points.length === 2 ? (
        <Polyline positions={points} pathOptions={{ color: '#ffffff', weight: 2.5, dashArray: '7 6' }} />
      ) : null}

      {points.map((p, i) => (
        <Marker
          key={i}
          position={p}
          icon={icons[i === 0 ? 0 : 1]}
          draggable
          eventHandlers={{
            drag: (e) => {
              const ll = (e.target as L.Marker).getLatLng()
              onChange(points.map((q, j) => (j === i ? [+ll.lat.toFixed(7), +ll.lng.toFixed(7)] : q)))
            },
          }}
        />
      ))}
    </MapContainer>
  )
}
