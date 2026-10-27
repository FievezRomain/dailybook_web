'use client'

import { useMemo, useState } from 'react'
import { Clock3, Gauge, Route, Share2, Trash2 } from 'lucide-react'

import type { WalkPoint, WalkSession } from '@/features/events/types/event'
import { protectWalkRouteForShare, WALK_SHARE_PRIVACY_RADIUS_METERS } from '@/features/events/utils/walk-share-privacy'
import { Button } from '@/shared/components/ui/button'

type WalkRouteSummaryProps = {
  eventName: string
  session: WalkSession
  onDelete: () => void
}

function durationLabel(seconds: number) {
  const hours = Math.floor(seconds / 3600)
  const minutes = Math.floor((seconds % 3600) / 60)
  return hours ? `${hours} h ${minutes.toString().padStart(2, '0')}` : `${minutes} min`
}

function routeGeometry(points: WalkPoint[]) {
  if (points.length < 2) return ''
  const latitudes = points.map((point) => point.latitude)
  const longitudes = points.map((point) => point.longitude)
  const minLatitude = Math.min(...latitudes)
  const maxLatitude = Math.max(...latitudes)
  const minLongitude = Math.min(...longitudes)
  const maxLongitude = Math.max(...longitudes)
  const latitudeSpan = Math.max(maxLatitude - minLatitude, 0.00001)
  const longitudeSpan = Math.max(maxLongitude - minLongitude, 0.00001)
  return points.map((point) => {
    const x = 8 + ((point.longitude - minLongitude) / longitudeSpan) * 84
    const y = 92 - ((point.latitude - minLatitude) / latitudeSpan) * 84
    return `${x.toFixed(2)},${y.toFixed(2)}`
  }).join(' ')
}

function escapeXml(value: string) {
  return value.replace(/[<>&'"]/g, (character) => ({
    '<': '&lt;',
    '>': '&gt;',
    '&': '&amp;',
    "'": '&apos;',
    '"': '&quot;',
  })[character] ?? character)
}

function shareArtwork({
  eventName,
  geometry,
  distance,
  duration,
  speed,
  privacyProtected,
}: {
  eventName: string
  geometry: string
  distance: string
  duration: string
  speed: string
  privacyProtected: boolean
}) {
  const route = geometry
    ? `<g transform="translate(80 205) scale(10.4 3.4)"><polyline points="${geometry}" fill="none" stroke="#2F766D" stroke-width="12" stroke-linecap="round" stroke-linejoin="round" vector-effect="non-scaling-stroke" /></g>`
    : '<text x="600" y="350" text-anchor="middle" fill="#52615F" font-family="sans-serif" font-size="34">Tracé masqué pour protéger le départ et l’arrivée</text>'
  const privacy = privacyProtected
    ? '<text x="80" y="180" fill="#52615F" font-size="28">Départ et arrivée masqués</text>'
    : ''
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="675" viewBox="0 0 1200 675">
    <rect width="1200" height="675" rx="48" fill="#F4F7F6" />
    <text x="80" y="85" fill="#2F766D" font-family="sans-serif" font-size="28" font-weight="700">MA BALADE VASCO</text>
    <text x="80" y="145" fill="#15211F" font-family="sans-serif" font-size="42" font-weight="700">${escapeXml(eventName)}</text>
    ${privacy}
    ${route}
    <text x="80" y="620" fill="#15211F" font-family="sans-serif" font-size="30" font-weight="700">${escapeXml(distance)} · ${escapeXml(duration)} · ${escapeXml(speed)}</text>
  </svg>`
}

function downloadFile(file: File) {
  const url = URL.createObjectURL(file)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = file.name
  anchor.click()
  URL.revokeObjectURL(url)
}

export function WalkRouteSummary({ eventName, session, onDelete }: WalkRouteSummaryProps) {
  const [shareFeedback, setShareFeedback] = useState<string>()
  const [hideShareEndpoints, setHideShareEndpoints] = useState(true)
  const geometry = useMemo(() => routeGeometry(session.points), [session.points])
  const sharedPoints = useMemo(
    () => hideShareEndpoints ? protectWalkRouteForShare(session.points) : session.points,
    [hideShareEndpoints, session.points],
  )
  const sharedGeometry = useMemo(() => routeGeometry(sharedPoints), [sharedPoints])
  const distance = `${(session.distance_meters / 1000).toLocaleString('fr-FR', { maximumFractionDigits: 2 })} km`
  const duration = durationLabel(session.duration_seconds)
  const speed = `${(session.average_speed_mps * 3.6).toLocaleString('fr-FR', { maximumFractionDigits: 1 })} km/h`

  async function share() {
    const text = `${eventName} avec Vasco · ${distance} · ${duration}`
    const artwork = shareArtwork({
      eventName,
      geometry: sharedGeometry,
      distance,
      duration,
      speed,
      privacyProtected: hideShareEndpoints,
    })
    const file = new File([artwork], 'balade-vasco.svg', { type: 'image/svg+xml' })
    try {
      const canShare = typeof navigator.share === 'function'
      const canShareFile = typeof navigator.canShare === 'function' && navigator.canShare({ files: [file] })
      if (canShare) {
        await navigator.share(canShareFile
          ? { title: 'Ma balade Vasco', text, files: [file] }
          : { title: 'Ma balade Vasco', text })
        setShareFeedback('Partage ouvert.')
      } else {
        downloadFile(file)
        setShareFeedback('Visuel téléchargé, prêt à être partagé.')
      }
    } catch (error) {
      if ((error as DOMException).name !== 'AbortError') setShareFeedback('Le partage est indisponible.')
    }
  }

  return (
    <section aria-labelledby="walk-route-title">
      <div className="flex items-center justify-between gap-3">
        <h3 id="walk-route-title" className="flex items-center gap-2 text-sm font-bold uppercase tracking-[0.08em] text-muted-foreground"><Route aria-hidden="true" className="size-4 text-[var(--event-color)]" />Tracé de la balade</h3>
        <div className="flex items-center gap-2">
          {session.status === 'finalized' && <Button variant="outline" size="sm" onClick={() => void share()}><Share2 aria-hidden="true" />Partager</Button>}
          <Button variant="ghost" size="sm" className="text-destructive hover:text-destructive" onClick={onDelete}><Trash2 aria-hidden="true" />Supprimer le tracé</Button>
        </div>
      </div>
      <div className="mt-3 overflow-hidden rounded-[22px] border bg-card shadow-sm">
        <div className="event-detail-date aspect-[16/9] min-h-48 p-4">
          {geometry ? (
            <svg viewBox="0 0 100 100" role="img" aria-label="Tracé GPS simplifié de la balade" className="h-full w-full overflow-visible">
              <polyline points={geometry} fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
              <circle cx={geometry.split(' ')[0]?.split(',')[0]} cy={geometry.split(' ')[0]?.split(',')[1]} r="2.5" fill="currentColor" />
              <circle cx={geometry.split(' ').at(-1)?.split(',')[0]} cy={geometry.split(' ').at(-1)?.split(',')[1]} r="3" fill="currentColor" stroke="white" strokeWidth="1" />
            </svg>
          ) : <div className="grid h-full place-items-center text-sm font-semibold opacity-75">Tracé insuffisant pour afficher le parcours.</div>}
        </div>
        <dl className="grid grid-cols-3 divide-x border-t text-center">
          <div className="px-2 py-4"><Route aria-hidden="true" className="mx-auto mb-1 size-4 text-[var(--event-color)]" /><dt className="text-xs text-muted-foreground">Distance</dt><dd className="mt-1 text-sm font-bold">{distance}</dd></div>
          <div className="px-2 py-4"><Clock3 aria-hidden="true" className="mx-auto mb-1 size-4 text-[var(--event-color)]" /><dt className="text-xs text-muted-foreground">Durée</dt><dd className="mt-1 text-sm font-bold">{duration}</dd></div>
          <div className="px-2 py-4"><Gauge aria-hidden="true" className="mx-auto mb-1 size-4 text-[var(--event-color)]" /><dt className="text-xs text-muted-foreground">Moyenne</dt><dd className="mt-1 text-sm font-bold">{speed}</dd></div>
        </dl>
      </div>
      {session.status === 'finalized' && (
        <label className="mt-3 flex cursor-pointer items-center gap-3 rounded-2xl border bg-card px-4 py-3">
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-semibold">Masquer le départ et l’arrivée</span>
            <span className="block text-xs text-muted-foreground">Retire {WALK_SHARE_PRIVACY_RADIUS_METERS} m de chaque côté uniquement du visuel partagé.</span>
          </span>
          <input
            type="checkbox"
            checked={hideShareEndpoints}
            onChange={(event) => setHideShareEndpoints(event.target.checked)}
            className="size-5 shrink-0 accent-[var(--event-color)]"
          />
        </label>
      )}
      {shareFeedback && <p role="status" className="mt-2 text-xs text-muted-foreground">{shareFeedback}</p>}
    </section>
  )
}
