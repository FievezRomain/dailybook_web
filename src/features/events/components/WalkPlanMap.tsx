'use client'

import { useEffect, useRef } from 'react'
import * as maplibregl from 'maplibre-gl'

import type { WalkRoutePoint } from '@/features/events/types/event'

const IGN_STYLE_URL = 'https://data.geopf.fr/annexes/ressources/vectorTiles/styles/PLAN.IGN/standard.json'
const ROUTE_SOURCE_ID = 'vasco-walk-route'
const ROUTE_LAYER_ID = 'vasco-walk-route-line'

function resolvePrimaryColor(container: HTMLElement) {
  const probe = document.createElement('span')
  probe.style.color = 'var(--primary)'
  probe.hidden = true
  container.appendChild(probe)
  const color = getComputedStyle(probe).color
  probe.remove()
  return color
}

function routeGeoJson(points: WalkRoutePoint[]) {
  return {
    type: 'Feature' as const,
    properties: {},
    geometry: {
      type: 'LineString' as const,
      coordinates: points.map((point) => [point.longitude, point.latitude]),
    },
  }
}

export function WalkPlanMap({ points, planned = true }: { points: WalkRoutePoint[]; planned?: boolean }) {
  const containerRef = useRef<HTMLDivElement>(null)
  const mapRef = useRef<maplibregl.Map | null>(null)

  useEffect(() => {
    const container = containerRef.current
    if (!container || points.length < 2) return
    const map = new maplibregl.Map({
      container,
      style: IGN_STYLE_URL,
      center: [points[0].longitude, points[0].latitude],
      zoom: 13,
      attributionControl: false,
    })
    mapRef.current = map
    map.addControl(new maplibregl.NavigationControl({ visualizePitch: true }), 'top-right')
    map.addControl(new maplibregl.AttributionControl({ compact: true, customAttribution: '© IGN — Géoplateforme' }))
    map.on('load', () => {
      map.addSource(ROUTE_SOURCE_ID, {
        type: 'geojson',
        data: routeGeoJson(points),
      })
      map.addLayer({
        id: ROUTE_LAYER_ID,
        type: 'line',
        source: ROUTE_SOURCE_ID,
        layout: {
          'line-cap': 'round',
          'line-join': 'round',
        },
        paint: {
          'line-color': resolvePrimaryColor(container),
          'line-width': 5,
          ...(planned ? { 'line-dasharray': [2, 1.5] } : {}),
        },
      })
      const bounds = points.reduce(
        (value, point) => value.extend([point.longitude, point.latitude]),
        new maplibregl.LngLatBounds(
          [points[0].longitude, points[0].latitude],
          [points[0].longitude, points[0].latitude],
        ),
      )
      map.fitBounds(bounds, { padding: 36, maxZoom: 16, duration: 0 })
    })
    return () => {
      mapRef.current = null
      map.remove()
    }
  }, [planned, points])

  return <div
    ref={containerRef}
    className="h-60 w-full overflow-hidden rounded-[18px] border bg-muted"
    aria-label="Carte IGN interactive de l’itinéraire, déplaçable et zoomable"
  />
}
