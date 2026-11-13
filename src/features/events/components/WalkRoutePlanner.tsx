'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { Check, MapPinned, Route, Trash2 } from 'lucide-react'

import { useWalkRoutePlan, useWalkRoutePlanMutations } from '@/features/events/hooks/use-events'
import type { WalkRouteProposal } from '@/features/events/types/event'
import {
  DEFAULT_WALK_ROUTE_FILTERS,
  buildWalkRouteFilterPayload,
  validateWalkRouteFilters,
  walkRouteSortHasOrder,
  type WalkRouteFilterState,
} from '@/features/events/utils/walk-route-filters'
import { WebApiError } from '@/shared/api/api-error'
import { ConfirmDialog } from '@/shared/components/feedback/ConfirmDialog'
import { Button } from '@/shared/components/ui/button'
import { Input } from '@/shared/components/ui/input'
import { Skeleton } from '@/shared/components/ui/skeleton'
import { WalkPlanMap } from './WalkPlanMap'

const ROUTE_TYPES = [
  { value: 'loop' as const, label: 'Boucle' },
  { value: 'one_way' as const, label: 'Aller simple' },
]
const SORT_OPTIONS = [
  { value: 'recommended' as const, label: 'Recommandé' },
  { value: 'distance' as const, label: 'Distance' },
  { value: 'duration' as const, label: 'Durée' },
  { value: 'less_roads' as const, label: 'Moins de routes' },
  { value: 'highlights' as const, label: 'Lieux remarquables' },
]

function distanceLabel(meters: number) {
  return `${(meters / 1_000).toLocaleString('fr-FR', { maximumFractionDigits: 1 })} km`
}

function durationLabel(seconds: number) {
  const minutes = Math.max(1, Math.round(seconds / 60))
  const hours = Math.floor(minutes / 60)
  return hours ? `${hours} h ${String(minutes % 60).padStart(2, '0')}` : `${minutes} min`
}

function preferenceLabel(route: Pick<WalkRouteProposal, 'avoid_roads' | 'avoid_water' | 'prefer_scenic'>) {
  return [
    route.avoid_roads ? 'routes évitées' : undefined,
    route.avoid_water ? 'ponts évités' : undefined,
    route.prefer_scenic ? 'lieux remarquables privilégiés' : undefined,
  ].filter(Boolean).join(' · ')
}

function routeTypeLabel(routeType: WalkRouteProposal['route_type']) {
  if (routeType === 'one_way') return 'Aller simple'
  if (routeType === 'out_and_back') return 'Aller-retour'
  return 'Boucle'
}

function RouteHighlights({ highlights }: Pick<WalkRouteProposal, 'highlights'>) {
  if (!highlights.length) return null
  return <div className="space-y-1">
    <p className="text-sm font-semibold">À découvrir sur le parcours</p>
    <ul className="space-y-1 text-sm text-muted-foreground">
      {highlights.map((highlight) => <li key={`${highlight.name}-${highlight.latitude}-${highlight.longitude}`}>{highlight.name} · {highlight.category}</li>)}
    </ul>
  </div>
}

function currentPosition() {
  return new Promise<GeolocationPosition>((resolve, reject) => {
    if (!navigator.geolocation) {
      reject(new Error('La géolocalisation n’est pas disponible dans ce navigateur.'))
      return
    }
    navigator.geolocation.getCurrentPosition(resolve, reject, {
      enableHighAccuracy: true,
      timeout: 15_000,
      maximumAge: 30_000,
    })
  })
}

export function WalkRoutePlanner({ eventId, locked = false }: { eventId: number; locked?: boolean }) {
  const plan = useWalkRoutePlan(eventId, true)
  const mutations = useWalkRoutePlanMutations(eventId)
  const proposeRoutes = mutations.propose.mutateAsync
  const [editing, setEditing] = useState(false)
  const [filters, setFilters] = useState<WalkRouteFilterState>(DEFAULT_WALK_ROUTE_FILTERS)
  const [routeType, setRouteType] = useState<'loop' | 'one_way'>('loop')
  const [avoidRoads, setAvoidRoads] = useState(false)
  const [avoidWater, setAvoidWater] = useState(false)
  const [preferScenic, setPreferScenic] = useState(false)
  const [proposals, setProposals] = useState<WalkRouteProposal[]>([])
  const [error, setError] = useState<string>()
  const [deleteOpen, setDeleteOpen] = useState(false)
  const positionRef = useRef<GeolocationCoordinates | undefined>(undefined)
  const generationRef = useRef(0)
  const requestedRef = useRef(false)

  const generate = useCallback(async () => {
    const validationError = validateWalkRouteFilters(filters)
    if (validationError) {
      setError(validationError)
      return
    }
    const generation = generationRef.current + 1
    generationRef.current = generation
    setError(undefined)
    setProposals([])
    try {
      let coordinates = positionRef.current
      if (!coordinates) {
        const position = await currentPosition()
        coordinates = position.coords
        positionRef.current = coordinates
      }
      const routes = await proposeRoutes({
        start_latitude: coordinates.latitude,
        start_longitude: coordinates.longitude,
        ...buildWalkRouteFilterPayload(filters),
        route_type: routeType,
        avoid_roads: avoidRoads,
        avoid_water: avoidWater,
        prefer_scenic: preferScenic,
      })
      if (generationRef.current === generation) setProposals(routes)
    } catch (generationError) {
      if (generationRef.current === generation) {
        setError(generationError instanceof WebApiError ? generationError.message : 'Impossible de calculer des itinéraires ici. Autorisez la localisation puis réessayez.')
      }
    }
  }, [avoidRoads, avoidWater, filters, preferScenic, proposeRoutes, routeType])

  useEffect(() => {
    if (!requestedRef.current || !positionRef.current) return
    const timeout = window.setTimeout(() => void generate(), 500)
    return () => window.clearTimeout(timeout)
  }, [generate])

  const choose = async (proposal: WalkRouteProposal) => {
    setError(undefined)
    try {
      await mutations.save.mutateAsync(proposal)
      setEditing(false)
      setProposals([])
    } catch {
      setError('L’itinéraire n’a pas pu être enregistré. Réessayez.')
    }
  }

  const remove = async () => {
    setError(undefined)
    try {
      await mutations.remove.mutateAsync()
      setDeleteOpen(false)
      setEditing(false)
      setProposals([])
    } catch {
      setError('L’itinéraire n’a pas pu être supprimé. Réessayez.')
    }
  }

  if (plan.isPending) return <Skeleton className="h-72 w-full rounded-[22px]" />
  if (plan.isError && (!(plan.error instanceof WebApiError) || ![403, 404].includes(plan.error.status))) {
    return <section className="rounded-[22px] border bg-card p-5 shadow-sm" aria-labelledby="walk-plan-error">
      <h3 id="walk-plan-error" className="font-bold">Itinéraire temporairement indisponible</h3>
      <p className="mt-1 text-sm text-muted-foreground">Réessayez dans quelques instants.</p>
    </section>
  }
  if (locked && !plan.data) {
    return <section className="rounded-[22px] border bg-card p-5 shadow-sm" aria-labelledby="walk-plan-locked">
      <h3 id="walk-plan-locked" className="font-bold">Aucun itinéraire préparé</h3>
      <p className="mt-1 text-sm text-muted-foreground">Le suivi GPS a déjà démarré : aucun nouvel itinéraire ne peut être associé à cette balade.</p>
    </section>
  }

  return <>
    <section className="rounded-[22px] border bg-card p-5 shadow-sm" aria-labelledby="walk-plan-title">
      <div className="flex items-start gap-3">
        <span className="event-card-icon grid size-10 shrink-0 place-items-center rounded-full"><MapPinned aria-hidden="true" className="size-5" /></span>
        <div className="min-w-0 flex-1">
          <h3 id="walk-plan-title" className="font-bold">Itinéraire préparé</h3>
          <p className="mt-1 text-sm leading-6 text-muted-foreground">Un circuit officiel proche ou un parcours IGN facultatif, visible ensuite pendant la balade.</p>
        </div>
      </div>

      {plan.data && !editing ? <div className="mt-4 space-y-4">
        <div><p className="font-semibold">{plan.data.name}</p><p className="text-sm text-muted-foreground">{routeTypeLabel(plan.data.route_type)} · {distanceLabel(plan.data.distance_meters)} · environ {durationLabel(plan.data.duration_seconds)}</p>{preferenceLabel(plan.data) && <p className="text-sm text-muted-foreground">{preferenceLabel(plan.data)}</p>}{plan.data.road_percentage != null && <p className="text-sm font-medium">{Math.round(plan.data.road_percentage)} % de voies automobiles</p>}{plan.data.destination_label && <p className="text-sm text-muted-foreground">Arrivée : {plan.data.destination_label}</p>}{plan.data.attribution && <p className="text-xs text-muted-foreground">Source : {plan.data.attribution}{plan.data.license ? ` · ${plan.data.license}` : ''}</p>}</div>
        <WalkPlanMap points={plan.data.points} highlights={plan.data.highlights} />
        <RouteHighlights highlights={plan.data.highlights} />
        {locked
          ? <p className="text-sm text-muted-foreground">Cet itinéraire ne peut plus être modifié car le suivi GPS a déjà démarré.</p>
          : <div className="flex flex-wrap gap-2">
            <Button variant="outline" onClick={() => {
              const requestedType = plan.data.route_type === 'one_way' ? 'one_way' : 'loop'
              setEditing(true)
              setFilters({
                ...DEFAULT_WALK_ROUTE_FILTERS,
                minDistanceMeters: Math.max(1_000, plan.data.target_distance_meters - 1_000),
                maxDistanceMeters: Math.min(30_000, plan.data.target_distance_meters + 1_000),
              })
              setRouteType(requestedType)
              setAvoidRoads(plan.data.avoid_roads)
              setAvoidWater(plan.data.avoid_water)
              setPreferScenic(plan.data.prefer_scenic)
            }}><Route aria-hidden="true" />Changer</Button>
            <Button variant="ghost" className="text-destructive hover:text-destructive" onClick={() => setDeleteOpen(true)}><Trash2 aria-hidden="true" />Supprimer</Button>
          </div>}
      </div> : <div className="mt-4 space-y-4">
        <div>
          <p className="text-sm font-semibold">Type de parcours</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {ROUTE_TYPES.map((option) => <Button key={option.value} size="sm" variant={routeType === option.value ? 'default' : 'outline'} onClick={() => {
              if (routeType === option.value) return
              setRouteType(option.value)
            }}>{option.label}</Button>)}
          </div>
        </div>
        <div>
          <p className="text-sm font-semibold">Filtrer les propositions</p>
          <div className="mt-2 flex flex-wrap gap-2">
            <Button size="sm" variant={filters.mode === 'distance' ? 'default' : 'outline'} aria-pressed={filters.mode === 'distance'} onClick={() => setFilters((value) => ({ ...value, mode: 'distance' }))}>Par distance</Button>
            <Button size="sm" variant={filters.mode === 'duration' ? 'default' : 'outline'} aria-pressed={filters.mode === 'duration'} onClick={() => setFilters((value) => ({ ...value, mode: 'duration' }))}>Par durée</Button>
          </div>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            {filters.mode === 'distance' ? <>
              <label className="grid gap-1 text-sm" htmlFor="walk-min-distance">Distance minimale (km)
                <Input id="walk-min-distance" type="number" min={1} max={30} step={0.5} value={filters.minDistanceMeters / 1_000} aria-invalid={filters.minDistanceMeters > filters.maxDistanceMeters} onChange={(event) => setFilters((value) => ({ ...value, minDistanceMeters: Math.round(Number(event.target.value) * 1_000) }))} />
              </label>
              <label className="grid gap-1 text-sm" htmlFor="walk-max-distance">Distance maximale (km)
                <Input id="walk-max-distance" type="number" min={1} max={30} step={0.5} value={filters.maxDistanceMeters / 1_000} aria-invalid={filters.minDistanceMeters > filters.maxDistanceMeters} onChange={(event) => setFilters((value) => ({ ...value, maxDistanceMeters: Math.round(Number(event.target.value) * 1_000) }))} />
              </label>
            </> : <>
              <label className="grid gap-1 text-sm" htmlFor="walk-min-duration">Durée minimale (min)
                <Input id="walk-min-duration" type="number" min={10} max={720} step={15} value={filters.minDurationSeconds / 60} aria-invalid={filters.minDurationSeconds > filters.maxDurationSeconds} onChange={(event) => setFilters((value) => ({ ...value, minDurationSeconds: Math.round(Number(event.target.value) * 60) }))} />
              </label>
              <label className="grid gap-1 text-sm" htmlFor="walk-max-duration">Durée maximale (min)
                <Input id="walk-max-duration" type="number" min={10} max={720} step={15} value={filters.maxDurationSeconds / 60} aria-invalid={filters.minDurationSeconds > filters.maxDurationSeconds} onChange={(event) => setFilters((value) => ({ ...value, maxDurationSeconds: Math.round(Number(event.target.value) * 60) }))} />
              </label>
            </>}
          </div>
        </div>
        <div>
          <p className="text-sm font-semibold">Trier les itinéraires</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {SORT_OPTIONS.map((option) => <Button key={option.value} size="sm" variant={filters.sortBy === option.value ? 'default' : 'outline'} aria-pressed={filters.sortBy === option.value} onClick={() => setFilters((value) => ({ ...value, sortBy: option.value }))}>{option.label}</Button>)}
          </div>
          {walkRouteSortHasOrder(filters.sortBy) && <div className="mt-2 flex flex-wrap gap-2" aria-label="Ordre du tri">
            <Button size="sm" variant={filters.sortOrder === 'asc' ? 'default' : 'outline'} aria-pressed={filters.sortOrder === 'asc'} onClick={() => setFilters((value) => ({ ...value, sortOrder: 'asc' }))}>Croissant</Button>
            <Button size="sm" variant={filters.sortOrder === 'desc' ? 'default' : 'outline'} aria-pressed={filters.sortOrder === 'desc'} onClick={() => setFilters((value) => ({ ...value, sortOrder: 'desc' }))}>Décroissant</Button>
          </div>}
          <p className="mt-2 text-xs leading-5 text-muted-foreground">Après le premier calcul, toute modification relance automatiquement la recherche.</p>
        </div>
        <div>
          <p className="text-sm font-semibold">Préférences du parcours</p>
          <div className="mt-2 flex flex-wrap gap-2">
            <Button size="sm" variant={avoidRoads ? 'default' : 'outline'} aria-pressed={avoidRoads} onClick={() => {
              const next = !avoidRoads
              setAvoidRoads(next)
            }}>{avoidRoads && <Check aria-hidden="true" />}Éviter les routes</Button>
            <Button size="sm" variant={avoidWater ? 'default' : 'outline'} aria-pressed={avoidWater} onClick={() => {
              const next = !avoidWater
              setAvoidWater(next)
            }}>{avoidWater && <Check aria-hidden="true" />}Éviter les passages d’eau</Button>
            <Button size="sm" variant={preferScenic ? 'default' : 'outline'} aria-pressed={preferScenic} onClick={() => {
              const next = !preferScenic
              setPreferScenic(next)
            }}>{preferScenic && <Check aria-hidden="true" />}Paysages et lieux remarquables</Button>
          </div>
          <p className="mt-2 text-xs leading-5 text-muted-foreground">Les routes sont évitées autant que le réseau le permet. Les ponts identifiés sont exclus. Les parcours remarquables sont classés selon les lieux et points d’intérêt IGN proches.</p>
        </div>
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        <Button onClick={() => { requestedRef.current = true; void generate() }} disabled={mutations.propose.isPending}>{mutations.propose.isPending ? 'Calcul en cours…' : 'Proposer des itinéraires'}</Button>
        {proposals.map((proposal) => <article key={proposal.name} className="space-y-3 rounded-[18px] border p-4">
          <div><h4 className="font-semibold">{proposal.name}</h4><p className="text-sm text-muted-foreground">{distanceLabel(proposal.distance_meters)} · environ {durationLabel(proposal.duration_seconds)}</p>{preferenceLabel(proposal) && <p className="text-sm text-muted-foreground">{preferenceLabel(proposal)}</p>}{avoidRoads && <p className="text-sm font-medium">{proposal.road_percentage == null ? 'Part de voies automobiles non estimée' : `${Math.round(proposal.road_percentage)} % de voies automobiles`}</p>}{proposal.destination_label && <p className="text-sm text-muted-foreground">Arrivée : {proposal.destination_label}</p>}{proposal.attribution && <p className="text-xs text-muted-foreground">Source : {proposal.attribution}{proposal.license ? ` · ${proposal.license}` : ''}</p>}{proposal.route_type === 'out_and_back' && <p className="mt-2 text-sm font-medium text-muted-foreground">Solution de secours : aucune vraie boucle proche de cette distance n’a été trouvée. Ce parcours revient sur une partie du chemin.</p>}</div>
          <WalkPlanMap points={proposal.points} highlights={proposal.highlights} />
          <RouteHighlights highlights={proposal.highlights} />
          <Button className="w-full" onClick={() => void choose(proposal)} disabled={mutations.save.isPending}>Choisir cet itinéraire</Button>
        </article>)}
        {plan.data && <Button variant="ghost" onClick={() => { setEditing(false); setProposals([]); setError(undefined) }}>Annuler</Button>}
      </div>}
    </section>
    <ConfirmDialog
      open={deleteOpen}
      title="Supprimer l’itinéraire préparé ?"
      description="Le parcours prévu sera supprimé, sans toucher au tracé GPS réellement enregistré."
      confirmLabel="Supprimer l’itinéraire"
      onCancel={() => { if (!mutations.remove.isPending) setDeleteOpen(false) }}
      onConfirm={() => void remove()}
    />
  </>
}
