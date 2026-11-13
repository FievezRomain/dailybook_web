'use client'

import { useRef, useState } from 'react'
import { MapPinned, Route, Trash2 } from 'lucide-react'

import { useWalkRoutePlan, useWalkRoutePlanMutations } from '@/features/events/hooks/use-events'
import type { WalkRouteProposal } from '@/features/events/types/event'
import { WebApiError } from '@/shared/api/api-error'
import { ConfirmDialog } from '@/shared/components/feedback/ConfirmDialog'
import { Button } from '@/shared/components/ui/button'
import { Skeleton } from '@/shared/components/ui/skeleton'
import { WalkPlanMap } from './WalkPlanMap'

const DISTANCES = [2_000, 4_000, 6_000, 10_000] as const
const ROUTE_TYPES = [
  { value: 'loop' as const, label: 'Boucle' },
  { value: 'one_way' as const, label: 'Aller simple' },
]

function distanceLabel(meters: number) {
  return `${(meters / 1_000).toLocaleString('fr-FR', { maximumFractionDigits: 1 })} km`
}

function durationLabel(seconds: number) {
  const minutes = Math.max(1, Math.round(seconds / 60))
  const hours = Math.floor(minutes / 60)
  return hours ? `${hours} h ${String(minutes % 60).padStart(2, '0')}` : `${minutes} min`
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
  const [editing, setEditing] = useState(false)
  const [targetDistance, setTargetDistance] = useState(4_000)
  const [routeType, setRouteType] = useState<'loop' | 'one_way'>('loop')
  const [proposals, setProposals] = useState<WalkRouteProposal[]>([])
  const [error, setError] = useState<string>()
  const [deleteOpen, setDeleteOpen] = useState(false)
  const positionRef = useRef<GeolocationCoordinates | undefined>(undefined)
  const generationRef = useRef(0)

  const generate = async (distance = targetDistance, type = routeType) => {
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
      const routes = await mutations.propose.mutateAsync({
        start_latitude: coordinates.latitude,
        start_longitude: coordinates.longitude,
        target_distance_meters: distance,
        route_type: type,
      })
      if (generationRef.current === generation) setProposals(routes)
    } catch {
      if (generationRef.current === generation) setError('Impossible de calculer des itinéraires ici. Autorisez la localisation puis réessayez.')
    }
  }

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
          <p className="mt-1 text-sm leading-6 text-muted-foreground">Une boucle ou un aller simple IGN facultatif, visible ensuite pendant la balade.</p>
        </div>
      </div>

      {plan.data && !editing ? <div className="mt-4 space-y-4">
        <div><p className="font-semibold">{plan.data.name}</p><p className="text-sm text-muted-foreground">{plan.data.route_type === 'loop' ? 'Boucle' : 'Aller simple'} · {distanceLabel(plan.data.distance_meters)} · environ {durationLabel(plan.data.duration_seconds)}</p></div>
        <WalkPlanMap points={plan.data.points} />
        {locked
          ? <p className="text-sm text-muted-foreground">Cet itinéraire ne peut plus être modifié car le suivi GPS a déjà démarré.</p>
          : <div className="flex flex-wrap gap-2">
            <Button variant="outline" onClick={() => { setEditing(true); setTargetDistance(plan.data.target_distance_meters); setRouteType(plan.data.route_type); void generate(plan.data.target_distance_meters, plan.data.route_type) }}><Route aria-hidden="true" />Changer</Button>
            <Button variant="ghost" className="text-destructive hover:text-destructive" onClick={() => setDeleteOpen(true)}><Trash2 aria-hidden="true" />Supprimer</Button>
          </div>}
      </div> : <div className="mt-4 space-y-4">
        <div>
          <p className="text-sm font-semibold">Type de parcours</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {ROUTE_TYPES.map((option) => <Button key={option.value} size="sm" variant={routeType === option.value ? 'default' : 'outline'} onClick={() => {
              if (routeType === option.value) return
              setRouteType(option.value)
              void generate(targetDistance, option.value)
            }}>{option.label}</Button>)}
          </div>
        </div>
        <div>
          <p className="text-sm font-semibold">Distance souhaitée</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {DISTANCES.map((distance) => <Button key={distance} size="sm" variant={targetDistance === distance ? 'default' : 'outline'} onClick={() => {
              if (targetDistance === distance) return
              setTargetDistance(distance)
              void generate(distance, routeType)
            }}>{distanceLabel(distance)}</Button>)}
          </div>
        </div>
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        <Button onClick={() => void generate()} disabled={mutations.propose.isPending}>{mutations.propose.isPending ? 'Calcul en cours…' : 'Proposer des itinéraires'}</Button>
        {proposals.map((proposal) => <article key={proposal.name} className="space-y-3 rounded-[18px] border p-4">
          <div><h4 className="font-semibold">{proposal.name}</h4><p className="text-sm text-muted-foreground">{distanceLabel(proposal.distance_meters)} · environ {durationLabel(proposal.duration_seconds)}</p></div>
          <WalkPlanMap points={proposal.points} />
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
