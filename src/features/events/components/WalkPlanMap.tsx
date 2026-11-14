'use client'

import { useEffect, useRef } from 'react'
import * as maplibregl from 'maplibre-gl'

import type { WalkRouteHighlight, WalkRoutePoint } from '@/features/events/types/event'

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

export function WalkPlanMap({
  points,
  highlights = [],
  planned = true,
  onPointSelect,
  editPoint,
  controlPoints = [],
  selectedControlPointIndex,
  onControlPointSelect,
  controlPointEndLabel,
  showRouteLine = true,
}: {
  points: WalkRoutePoint[];
  highlights?: WalkRouteHighlight[];
  planned?: boolean;
  onPointSelect?: (point: WalkRoutePoint) => void;
  editPoint?: WalkRoutePoint;
  controlPoints?: WalkRoutePoint[];
  selectedControlPointIndex?: number;
  onControlPointSelect?: (index: number) => void;
  controlPointEndLabel?: string;
  showRouteLine?: boolean;
}) {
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
    if (onPointSelect) map.getCanvas().style.cursor = 'crosshair'
    map.addControl(new maplibregl.NavigationControl({ visualizePitch: true }), 'top-right')
    map.addControl(new maplibregl.AttributionControl({ compact: true, customAttribution: '© IGN — Géoplateforme' }))
    map.on('load', () => {
      if (showRouteLine) {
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
            'line-width': planned ? 3 : 4,
            ...(planned ? { 'line-dasharray': [2, 1.5] } : {}),
          },
        })
      }
      highlights.forEach((highlight) => {
        const markerElement = document.createElement('button')
        markerElement.type = 'button'
        markerElement.className = 'size-5 rounded-full border-2 border-background bg-accent-foreground shadow-md'
        markerElement.setAttribute('aria-label', `${highlight.name}, ${highlight.category}`)
        const popupContent = document.createElement('div')
        const popupTitle = document.createElement('strong')
        popupTitle.textContent = highlight.name
        const popupCategory = document.createElement('p')
        popupCategory.textContent = highlight.category
        popupContent.append(popupTitle, popupCategory)
        new maplibregl.Marker({ element: markerElement })
          .setLngLat([highlight.longitude, highlight.latitude])
          .setPopup(new maplibregl.Popup({ offset: 14 }).setDOMContent(popupContent))
          .addTo(map)
      })
      if (editPoint) {
        const editElement = document.createElement('span')
        editElement.className = 'block size-5 rounded-full border-2 border-background bg-destructive shadow-md'
        editElement.setAttribute('aria-label', 'Point sélectionné pour modifier le tracé')
        new maplibregl.Marker({ element: editElement })
          .setLngLat([editPoint.longitude, editPoint.latitude])
          .addTo(map)
      }
      controlPoints.forEach((point, index) => {
        const controlElement = document.createElement('button')
        controlElement.type = 'button'
        controlElement.className = selectedControlPointIndex === index
          ? 'grid size-7 place-items-center rounded-full border-2 border-background bg-destructive text-xs font-bold text-destructive-foreground shadow-md'
          : 'grid size-7 place-items-center rounded-full border-2 border-background bg-primary text-xs font-bold text-primary-foreground shadow-md'
        const isArrival = Boolean(controlPointEndLabel && index === controlPoints.length - 1)
        controlElement.textContent = isArrival ? 'A' : String(index + 1)
        controlElement.setAttribute('aria-label', `${isArrival ? controlPointEndLabel : `Étape ${index + 1}`}, sélectionner pour la supprimer`)
        controlElement.addEventListener('click', (event) => {
          event.stopPropagation()
          onControlPointSelect?.(index)
        })
        new maplibregl.Marker({ element: controlElement })
          .setLngLat([point.longitude, point.latitude])
          .addTo(map)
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
    if (onPointSelect) {
      map.on('click', (event) => onPointSelect({ latitude: event.lngLat.lat, longitude: event.lngLat.lng }))
    }
    return () => {
      mapRef.current = null
      map.remove()
    }
  }, [controlPointEndLabel, controlPoints, editPoint, highlights, onControlPointSelect, onPointSelect, planned, points, selectedControlPointIndex, showRouteLine])

  return <div
    ref={containerRef}
    className="h-60 w-full overflow-hidden rounded-[18px] border bg-muted"
    aria-label="Carte IGN interactive de l’itinéraire, déplaçable et zoomable"
  />
}
