'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { Check, MapPinned, Pencil, RotateCcw, Route, Trash2, Undo2 } from 'lucide-react'

import { useWalkRouteLibrary, useWalkRoutePlan, useWalkRoutePlanMutations } from '@/features/events/hooks/use-events'
import type { WalkRoutePoint, WalkRouteProposal } from '@/features/events/types/event'
import {
  DEFAULT_WALK_ROUTE_FILTERS,
  buildWalkRouteFilterPayload,
  validateWalkRouteFilters,
  walkRouteSortHasOrder,
  type WalkRouteFilterState,
} from '@/features/events/utils/walk-route-filters'
import { buildDraftRoutePoints, removeDraftWaypoint } from '@/features/events/utils/walk-route-editor'
import { WebApiError } from '@/shared/api/api-error'
import { ConfirmDialog } from '@/shared/components/feedback/ConfirmDialog'
import { Button } from '@/shared/components/ui/button'
import { Input } from '@/shared/components/ui/input'
import { Banner } from '@/shared/components/ui/message'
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
const MAX_CUSTOM_ROUTE_CONTROL_POINTS = 100
type RouteEditorMode = 'idle' | 'via' | 'avoid'
type PlannerMode = 'choice' | 'browse'

function maxDraftWaypoints(routeType: WalkRouteProposal['route_type']) {
  return MAX_CUSTOM_ROUTE_CONTROL_POINTS - (routeType === 'loop' ? 2 : 1)
}

function representativeRoutePoints(points: WalkRoutePoint[]) {
  if (points.length < 4) return points.slice(1, -1)
  return [0.25, 0.5, 0.75].map((ratio) => points[Math.min(points.length - 2, Math.round((points.length - 1) * ratio))])
}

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
  const [plannerMode, setPlannerMode] = useState<PlannerMode>('choice')
  const library = useWalkRouteLibrary(eventId, editing && plannerMode === 'browse')
  const [filters, setFilters] = useState<WalkRouteFilterState>(DEFAULT_WALK_ROUTE_FILTERS)
  const [routeType, setRouteType] = useState<'loop' | 'one_way'>('loop')
  const [avoidRoads, setAvoidRoads] = useState(false)
  const [avoidWater, setAvoidWater] = useState(false)
  const [preferScenic, setPreferScenic] = useState(false)
  const [proposals, setProposals] = useState<WalkRouteProposal[]>([])
  const [editorRoute, setEditorRoute] = useState<WalkRouteProposal>()
  const [editorOriginal, setEditorOriginal] = useState<WalkRouteProposal>()
  const [editorHistory, setEditorHistory] = useState<WalkRouteProposal[]>([])
  const [editorMode, setEditorMode] = useState<RouteEditorMode>('idle')
  const [editorPoint, setEditorPoint] = useState<WalkRoutePoint>()
  const [draftWaypoints, setDraftWaypoints] = useState<WalkRoutePoint[]>([])
  const [selectedDraftPointIndex, setSelectedDraftPointIndex] = useState<number>()
  const [editorFeedback, setEditorFeedback] = useState<string>()
  const [error, setError] = useState<string>()
  const [deleteOpen, setDeleteOpen] = useState(false)
  const [editorCloseOpen, setEditorCloseOpen] = useState(false)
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

  const openEditor = (route: WalkRouteProposal) => {
    setEditing(true)
    setEditorRoute(route)
    setEditorOriginal(route)
    setEditorHistory([])
    setEditorMode('idle')
    setEditorPoint(undefined)
    setDraftWaypoints([])
    setSelectedDraftPointIndex(undefined)
    setEditorFeedback(undefined)
    setError(undefined)
  }

  const createCustomRoute = async () => {
    setError(undefined)
    try {
      let coordinates = positionRef.current
      if (!coordinates) {
        const position = await currentPosition()
        coordinates = position.coords
        positionRef.current = coordinates
      }
      const start = { latitude: coordinates.latitude, longitude: coordinates.longitude }
      openEditor({
        provider: 'vasco-custom',
        name: 'Mon tracé',
        route_type: routeType,
        avoid_roads: avoidRoads,
        avoid_water: avoidWater,
        prefer_scenic: preferScenic,
        highlights: [],
        points: [start, { ...start }],
        distance_meters: 0,
        duration_seconds: 0,
        target_distance_meters: 1_000,
        official: false,
      })
    } catch {
      setError('Impossible d’obtenir votre position. Autorisez la localisation puis réessayez.')
    }
  }

  const recalculateEditorRoute = async (point: WalkRoutePoint, mode: Exclude<RouteEditorMode, 'idle'>) => {
    if (!editorRoute) return
    setError(undefined)
    setEditorPoint(point)
    try {
      const customized = await mutations.customize.mutateAsync({
        points: editorRoute.points,
        ...(mode === 'via' ? { via_point: point } : { avoid_point: point }),
        route_type: editorRoute.route_type,
        avoid_roads: editorRoute.avoid_roads,
        avoid_water: editorRoute.avoid_water,
        prefer_scenic: editorRoute.prefer_scenic,
        target_distance_meters: editorRoute.target_distance_meters,
        attribution: editorRoute.attribution,
        license: editorRoute.license,
        source_url: editorRoute.source_url,
      })
      setEditorHistory((history) => [...history, editorRoute])
      setEditorRoute(customized)
      setEditorPoint(undefined)
      setEditorMode('idle')
      setEditorFeedback(mode === 'via' ? 'Le passage a été ajouté au parcours.' : 'La portion a été remplacée par un détour.')
    } catch (customizationError) {
      setError(customizationError instanceof WebApiError ? customizationError.message : 'Impossible de recalculer ce passage.')
    }
  }

  const calculateDraftRoute = async () => {
    if (!editorRoute || editorRoute.distance_meters > 0 || !draftWaypoints.length) return
    setError(undefined)
    setEditorFeedback(undefined)
    const start = editorRoute.points[0]
    const controlPoints = buildDraftRoutePoints(start, draftWaypoints, editorRoute.route_type)
    try {
      const customized = await mutations.customize.mutateAsync({
        points: [],
        control_points: controlPoints,
        route_type: editorRoute.route_type,
        avoid_roads: editorRoute.avoid_roads,
        avoid_water: editorRoute.avoid_water,
        prefer_scenic: editorRoute.prefer_scenic,
        attribution: editorRoute.attribution,
        license: editorRoute.license,
        source_url: editorRoute.source_url,
      })
      setEditorRoute(customized)
      setEditorOriginal(customized)
      setEditorHistory([])
      setDraftWaypoints([])
      setSelectedDraftPointIndex(undefined)
      setEditorMode('idle')
      setEditorFeedback(customized.attribution?.includes('respectant vos marqueurs')
        ? 'Le calcul IGN s’éloignait de vos passages : Vasco a conservé le tracé placé sur la carte.'
        : 'Le parcours piéton a été calculé à partir de vos étapes.')
    } catch (customizationError) {
      setError(customizationError instanceof WebApiError ? customizationError.message : 'Impossible de calculer ce parcours.')
    }
  }

  const closeEditor = () => {
    setEditorRoute(undefined)
    setEditorOriginal(undefined)
    setEditorHistory([])
    setEditorPoint(undefined)
    setDraftWaypoints([])
    setSelectedDraftPointIndex(undefined)
    setEditorFeedback(undefined)
    setError(undefined)
  }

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
      setPlannerMode('choice')
      closeEditor()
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

  const creatingDraft = Boolean(editorRoute && editorRoute.distance_meters === 0)
  const draftMapPoints = editorRoute && creatingDraft
    ? buildDraftRoutePoints(editorRoute.points[0], draftWaypoints, editorRoute.route_type)
    : []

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
          <h3 id="walk-plan-title" className="font-bold">{plan.data ? 'Itinéraire préparé' : 'Préparer un itinéraire'}</h3>
          <p className="mt-1 text-sm leading-6 text-muted-foreground">Créez votre tracé ou choisissez un parcours enregistré, officiel ou calculé avec IGN. Il restera modifiable avant le départ.</p>
        </div>
      </div>

      {plan.data && !editing ? <div className="mt-4 space-y-4">
        <div><p className="font-semibold">{plan.data.name}</p><p className="text-sm text-muted-foreground">{routeTypeLabel(plan.data.route_type)} · {distanceLabel(plan.data.distance_meters)} · environ {durationLabel(plan.data.duration_seconds)}</p>{preferenceLabel(plan.data) && <p className="text-sm text-muted-foreground">{preferenceLabel(plan.data)}</p>}{plan.data.road_percentage != null && <p className="text-sm font-medium">{Math.round(plan.data.road_percentage)} % de voies automobiles</p>}{plan.data.destination_label && <p className="text-sm text-muted-foreground">Arrivée : {plan.data.destination_label}</p>}{plan.data.attribution && <p className="text-xs text-muted-foreground">Source : {plan.data.attribution}{plan.data.license ? ` · ${plan.data.license}` : ''}</p>}</div>
        <WalkPlanMap points={plan.data.points} highlights={plan.data.highlights} />
        <RouteHighlights highlights={plan.data.highlights} />
        {locked
          ? <p className="text-sm text-muted-foreground">Cet itinéraire ne peut plus être modifié car le suivi GPS a déjà démarré.</p>
          : <div className="flex flex-wrap gap-2">
            <Button variant="outline" onClick={() => openEditor(plan.data)}><Pencil aria-hidden="true" />Modifier le tracé</Button>
            <Button variant="outline" onClick={() => {
              const requestedType = plan.data.route_type === 'one_way' ? 'one_way' : 'loop'
              setEditing(true)
              setPlannerMode('choice')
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
      </div> : editorRoute ? <div className="mt-4 space-y-4">
        {editorRoute.manual_geometry_warning && <Banner
          tone="warning"
          title="Passage conservé manuellement"
          description={editorRoute.manual_geometry_warning}
          className="border-warning/40 bg-warning/10"
        />}
        <div>
          <h4 className="font-semibold">{creatingDraft ? 'Placez vos étapes' : 'Que voulez-vous modifier ?'}</h4>
          <p className="mt-1 text-sm text-muted-foreground">
            {creatingDraft
              ? editorRoute.route_type === 'loop'
                ? 'Ajoutez les étapes de la boucle. Le retour au point de départ sera ajouté automatiquement : inutile de cliquer de nouveau sur le départ.'
                : 'Ajoutez les étapes dans l’ordre. Le dernier marqueur posé sera le point d’arrivée.'
              : editorMode === 'idle'
                ? 'Choisissez une action, puis cliquez sur la carte. Le parcours sera recalculé automatiquement.'
                : editorMode === 'via'
                  ? 'Cliquez à l’endroit par lequel vous souhaitez passer.'
                  : 'Cliquez sur la portion que vous souhaitez contourner.'}
          </p>
        </div>
        {creatingDraft && <div>
          <p className="text-sm font-semibold">Type de trajet</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {ROUTE_TYPES.map((option) => <Button
              key={option.value}
              size="sm"
              variant={editorRoute.route_type === option.value ? 'default' : 'outline'}
              aria-pressed={editorRoute.route_type === option.value}
              disabled={option.value === 'loop' && draftWaypoints.length > maxDraftWaypoints('loop')}
              onClick={() => {
                setEditorRoute((route) => route ? { ...route, route_type: option.value } : route)
                setRouteType(option.value)
                setSelectedDraftPointIndex(undefined)
              }}
            >{option.label}</Button>)}
          </div>
        </div>}
        {!creatingDraft && <div className="grid gap-2 sm:grid-cols-2">
          <Button variant={editorMode === 'via' ? 'default' : 'outline'} aria-pressed={editorMode === 'via'} onClick={() => { setEditorMode((mode) => mode === 'via' ? 'idle' : 'via'); setEditorPoint(undefined); setEditorFeedback(undefined) }}>Ajouter un passage</Button>
          <Button variant={editorMode === 'avoid' ? 'default' : 'outline'} aria-pressed={editorMode === 'avoid'} onClick={() => { setEditorMode((mode) => mode === 'avoid' ? 'idle' : 'avoid'); setEditorPoint(undefined); setEditorFeedback(undefined) }}>Éviter une portion</Button>
        </div>}
        <WalkPlanMap
          points={creatingDraft ? draftMapPoints : editorRoute.points}
          highlights={creatingDraft ? [] : editorRoute.highlights}
          onPointSelect={creatingDraft
            ? (point) => {
              const maximum = maxDraftWaypoints(editorRoute.route_type)
              if (draftWaypoints.length >= maximum) {
                setError(`Vous pouvez placer jusqu’à ${maximum} étapes pour ce type de trajet.`)
                return
              }
              setDraftWaypoints((waypoints) => [...waypoints, point])
              setSelectedDraftPointIndex(draftWaypoints.length)
              setError(undefined)
              setEditorFeedback(undefined)
            }
            : editorMode === 'idle' || mutations.customize.isPending
              ? undefined
              : (point) => void recalculateEditorRoute(point, editorMode)}
          editPoint={editorPoint}
          controlPoints={creatingDraft ? draftWaypoints : []}
          selectedControlPointIndex={selectedDraftPointIndex}
          onControlPointSelect={creatingDraft ? setSelectedDraftPointIndex : undefined}
          controlPointEndLabel={creatingDraft && editorRoute.route_type === 'one_way' && draftWaypoints.length ? 'Arrivée' : undefined}
          showRouteLine={!creatingDraft}
        />
        {creatingDraft && <div className="space-y-3">
          <p className="text-sm font-medium text-muted-foreground" aria-live="polite">
            {draftWaypoints.length ? `${draftWaypoints.length} étape${draftWaypoints.length > 1 ? 's' : ''} ajoutée${draftWaypoints.length > 1 ? 's' : ''}` : 'Ajoutez au moins une étape sur la carte.'}
          </p>
          {draftWaypoints.length > 0 && <div className="flex flex-wrap gap-2">
            {draftWaypoints.map((point, index) => <Button
              key={`${point.latitude}-${point.longitude}-${index}`}
              size="sm"
              variant={selectedDraftPointIndex === index ? 'default' : 'outline'}
              aria-pressed={selectedDraftPointIndex === index}
              onClick={() => setSelectedDraftPointIndex(index)}
            >{editorRoute.route_type === 'one_way' && index === draftWaypoints.length - 1 ? 'Arrivée' : `Étape ${index + 1}`}</Button>)}
          </div>}
          {selectedDraftPointIndex != null && <Button variant="ghost" className="text-destructive hover:text-destructive" onClick={() => {
            setDraftWaypoints((waypoints) => removeDraftWaypoint(waypoints, selectedDraftPointIndex))
            setSelectedDraftPointIndex(undefined)
            setError(undefined)
          }}><Trash2 aria-hidden="true" />{editorRoute.route_type === 'one_way' && selectedDraftPointIndex === draftWaypoints.length - 1 ? 'Supprimer l’arrivée' : `Supprimer l’étape ${selectedDraftPointIndex + 1}`}</Button>}
          <Button onClick={() => void calculateDraftRoute()} disabled={!draftWaypoints.length || mutations.customize.isPending}>
            {mutations.customize.isPending ? 'Calcul en cours…' : 'Calculer mon itinéraire'}
          </Button>
        </div>}
        {editorRoute.distance_meters > 0 && <div>
          <p className="text-sm font-medium">{distanceLabel(editorRoute.distance_meters)} · {durationLabel(editorRoute.duration_seconds)}{editorRoute.road_percentage == null ? '' : ` · ${Math.round(editorRoute.road_percentage)} % de voies automobiles`}</p>
          {editorRoute.attribution && <p className="text-xs text-muted-foreground">Source : {editorRoute.attribution}{editorRoute.license ? ` · ${editorRoute.license}` : ''}</p>}
        </div>}
        {editorMode === 'via' && editorRoute.highlights.length > 0 && <div>
          <p className="text-sm font-medium text-muted-foreground">Ou choisissez un lieu remarquable</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {editorRoute.highlights.slice(0, 4).map((highlight) => <Button key={`${highlight.name}-${highlight.latitude}-${highlight.longitude}`} size="sm" variant="outline" disabled={mutations.customize.isPending} onClick={() => void recalculateEditorRoute({ latitude: highlight.latitude, longitude: highlight.longitude }, 'via')}>{highlight.name}</Button>)}
          </div>
        </div>}
        {editorMode === 'avoid' && <div>
          <p className="text-sm font-medium text-muted-foreground">Ou choisissez une portion sans utiliser la carte</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {representativeRoutePoints(editorRoute.points).map((point, index) => <Button key={`${point.latitude}-${point.longitude}-${index}`} size="sm" variant="outline" disabled={mutations.customize.isPending} aria-label={`Éviter la portion ${index + 1} du parcours`} onClick={() => void recalculateEditorRoute(point, 'avoid')}>Portion {index + 1}</Button>)}
          </div>
        </div>}
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        {mutations.customize.isPending && !creatingDraft && <p className="text-sm font-medium text-muted-foreground" aria-live="polite">Recalcul du parcours en cours…</p>}
        {editorFeedback && <p className="text-sm font-medium text-primary" aria-live="polite">{editorFeedback}</p>}
        {!creatingDraft && <Button onClick={() => void choose(editorRoute)} disabled={!editorRoute.distance_meters || mutations.save.isPending}>Utiliser ce tracé</Button>}
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="ghost" disabled={!editorHistory.length} onClick={() => {
            const previous = editorHistory.at(-1)
            if (!previous) return
            setEditorRoute(previous)
            setEditorHistory((history) => history.slice(0, -1))
            setEditorPoint(undefined)
            setEditorMode('idle')
            setEditorFeedback('La dernière modification a été annulée.')
          }}><Undo2 aria-hidden="true" />Annuler la dernière modification</Button>
          <Button size="sm" variant="ghost" disabled={!editorOriginal || editorRoute === editorOriginal} onClick={() => {
            if (!editorOriginal) return
            setEditorRoute(editorOriginal)
            setEditorHistory([])
            setEditorPoint(undefined)
            setEditorMode('idle')
            setEditorFeedback('Le tracé initial a été restauré.')
          }}><RotateCcw aria-hidden="true" />Tracé initial</Button>
          <Button size="sm" variant="ghost" onClick={() => setEditorCloseOpen(true)}>Fermer l’éditeur</Button>
        </div>
      </div> : plannerMode === 'choice' ? <div className="mt-4 space-y-4">
        <div>
          <h4 className="font-semibold">Comment voulez-vous préparer la balade ?</h4>
          <p className="mt-1 text-sm leading-6 text-muted-foreground">Créez un trajet librement ou repartez d’un parcours existant, que vous pourrez toujours modifier avant de l’utiliser.</p>
        </div>
        <div className="grid gap-3 md:grid-cols-2">
          <article className="space-y-3 rounded-[18px] border p-4">
            <div>
              <h5 className="font-semibold">Créer mon propre tracé</h5>
              <p className="mt-1 text-sm leading-6 text-muted-foreground">Placez librement vos étapes. Les kilomètres min/max ne s’appliquent pas : la distance sera calculée depuis vos marqueurs.</p>
            </div>
            <Button onClick={() => void createCustomRoute()}><Pencil aria-hidden="true" />Créer mon tracé</Button>
          </article>
          <article className="space-y-3 rounded-[18px] border p-4">
            <div>
              <h5 className="font-semibold">Partir d’un parcours existant</h5>
              <p className="mt-1 text-sm leading-6 text-muted-foreground">Retrouvez vos parcours enregistrés, les circuits DATAtourisme et les suggestions IGN.</p>
            </div>
            <Button variant="outline" onClick={() => { setEditing(true); setPlannerMode('browse') }}><Route aria-hidden="true" />Voir les parcours</Button>
          </article>
        </div>
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        {plan.data && <Button variant="ghost" onClick={() => { setEditing(false); setError(undefined) }}>Annuler</Button>}
      </div> : <div className="mt-4 space-y-4">
        <div>
          <h4 className="font-semibold">Mes parcours enregistrés</h4>
          <p className="mt-1 text-sm leading-6 text-muted-foreground">Réutilisez un parcours d’une balade précédente tel quel, ou ouvrez-le dans l’éditeur pour l’adapter.</p>
        </div>
        {library.isPending && <p className="text-sm text-muted-foreground" aria-live="polite">Chargement de vos parcours…</p>}
        {library.isError && <p role="alert" className="text-sm text-destructive">Vos parcours enregistrés n’ont pas pu être chargés. Vous pouvez quand même rechercher d’autres propositions.</p>}
        {!library.isPending && !library.isError && !library.data?.length && <p className="text-sm text-muted-foreground">Aucun parcours précédent enregistré pour le moment.</p>}
        {library.data?.map((route, index) => <article key={`${route.provider}-${route.name}-${index}`} className="space-y-3 rounded-[18px] border p-4">
          <div>
            <h5 className="font-semibold">{route.name}</h5>
            <p className="text-sm text-muted-foreground">{routeTypeLabel(route.route_type)} · {distanceLabel(route.distance_meters)} · environ {durationLabel(route.duration_seconds)}</p>
            {route.road_percentage != null && <p className="text-sm font-medium">{Math.round(route.road_percentage)} % de voies automobiles</p>}
            {route.attribution && <p className="text-xs text-muted-foreground">Source : {route.attribution}</p>}
          </div>
          <div className="grid gap-2 sm:grid-cols-2">
            <Button variant="outline" onClick={() => openEditor(route)}><Pencil aria-hidden="true" />Modifier ce parcours</Button>
            <Button onClick={() => void choose(route)} disabled={mutations.save.isPending}>Utiliser ce parcours</Button>
          </div>
        </article>)}
        <div>
          <h4 className="font-semibold">Découvrir d’autres parcours</h4>
          <p className="mt-1 text-sm leading-6 text-muted-foreground">Les filtres ci-dessous s’appliquent uniquement aux nouvelles propositions IGN et DATAtourisme.</p>
        </div>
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
        <div className="flex flex-wrap gap-2">
          <Button onClick={() => { requestedRef.current = true; void generate() }} disabled={mutations.propose.isPending}>{mutations.propose.isPending ? 'Calcul en cours…' : 'Proposer des itinéraires'}</Button>
          <Button variant="outline" onClick={() => setPlannerMode('choice')}>Retour au choix</Button>
        </div>
        {proposals.map((proposal) => <article key={proposal.name} className="space-y-3 rounded-[18px] border p-4">
          <div><h4 className="font-semibold">{proposal.name}</h4><p className="text-sm text-muted-foreground">{distanceLabel(proposal.distance_meters)} · environ {durationLabel(proposal.duration_seconds)}</p>{preferenceLabel(proposal) && <p className="text-sm text-muted-foreground">{preferenceLabel(proposal)}</p>}{avoidRoads && <p className="text-sm font-medium">{proposal.road_percentage == null ? 'Part de voies automobiles non estimée' : `${Math.round(proposal.road_percentage)} % de voies automobiles`}</p>}{proposal.destination_label && <p className="text-sm text-muted-foreground">Arrivée : {proposal.destination_label}</p>}{proposal.attribution && <p className="text-xs text-muted-foreground">Source : {proposal.attribution}{proposal.license ? ` · ${proposal.license}` : ''}</p>}{proposal.route_type === 'out_and_back' && <p className="mt-2 text-sm font-medium text-muted-foreground">Solution de secours : aucune vraie boucle proche de cette distance n’a été trouvée. Ce parcours revient sur une partie du chemin.</p>}</div>
          <WalkPlanMap points={proposal.points} highlights={proposal.highlights} />
          <RouteHighlights highlights={proposal.highlights} />
          <div className="grid gap-2 sm:grid-cols-2">
            <Button variant="outline" onClick={() => openEditor(proposal)}><Pencil aria-hidden="true" />Modifier le tracé</Button>
            <Button onClick={() => void choose(proposal)} disabled={mutations.save.isPending}>Choisir cet itinéraire</Button>
          </div>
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
    <ConfirmDialog
      open={editorCloseOpen}
      title="Abandonner les modifications ?"
      description="Le tracé en cours et les points ajoutés depuis l’ouverture de l’éditeur seront perdus."
      confirmLabel="Abandonner"
      onCancel={() => setEditorCloseOpen(false)}
      onConfirm={() => {
        setEditorCloseOpen(false)
        closeEditor()
      }}
    />
  </>
}
