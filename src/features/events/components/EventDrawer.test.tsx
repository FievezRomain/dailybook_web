import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import type { Animal } from '@/features/animals/types/animal'
import type { MappedEvent } from '@/features/events/types/event'

import { EventDrawer } from './EventDrawer'

vi.mock('@/features/animals/components/AnimalAvatar', () => ({
  AnimalAvatar: ({ animal }: { animal: Animal }) => <span>{animal.nom}</span>,
}))
vi.mock('@/shared/components/feedback/MediaViewer', () => ({ MediaViewer: () => null }))
vi.mock('./WalkPlanMap', () => ({ WalkPlanMap: () => <div aria-label="Carte IGN" /> }))
const eventHooks = vi.hoisted(() => ({
  walkSession: { isPending: false, data: undefined as unknown },
  walkRoutePlan: { isPending: false, isError: false, data: undefined as unknown },
  walkRouteLibrary: { isPending: false, isError: false, data: [] },
  deleteWalk: vi.fn(async () => undefined),
  proposeWalkRoute: vi.fn(async () => []),
  saveWalkRoute: vi.fn(async () => undefined),
  deleteWalkRoute: vi.fn(async () => undefined),
}))

vi.mock('@/features/events/hooks/use-events', () => ({
  useWalkSession: () => eventHooks.walkSession,
  useDeleteWalkSession: () => ({ isPending: false, mutateAsync: eventHooks.deleteWalk }),
  useWalkRoutePlan: () => eventHooks.walkRoutePlan,
  useWalkRouteLibrary: () => eventHooks.walkRouteLibrary,
  useWalkRoutePlanMutations: () => ({
    propose: { isPending: false, mutateAsync: eventHooks.proposeWalkRoute },
    save: { isPending: false, mutateAsync: eventHooks.saveWalkRoute },
    remove: { isPending: false, mutateAsync: eventHooks.deleteWalkRoute },
  }),
}))

const animal = { id: 2, nom: 'Aria', espece: 'Chat', provenance: 'owner' } as Animal
const event = {
  id: 8,
  nom: 'Vaccin annuel',
  dateevent: '2026-09-10',
  animaux: [2],
  eventtype: 'soins',
  state: 'completed',
  heuredebutevent: '14:00',
  lieu: 'Clinique des Tilleuls',
  specialiste: 'Dr Martin',
  traitement: 'Rappel annuel',
  note: 4,
  frequencetype: 'recurring',
  frequencevalue: 'weekly',
  rappelnotification: '1d',
  depense: 25,
  categoriedepense: 'equipement',
  commentaire: 'Apporter le carnet de santé.',
  documents: [],
  shared_groups: [{ id: 4, name: 'Famille' }],
  todisplay: true,
  icon: 'stethoscope',
  color: 'var(--event-soins)',
  titleType: 'Soins',
} as MappedEvent

describe('EventDrawer', () => {
  beforeEach(() => {
    eventHooks.walkSession = { isPending: false, data: undefined }
    eventHooks.deleteWalk.mockClear()
  })

  it('hiérarchise les informations générales, métier et relationnelles', () => {
    render(<EventDrawer open onClose={vi.fn()} event={event} animals={[animal]} onEdit={vi.fn()} onDelete={vi.fn()} onUpdateAnimalImage={vi.fn()} />)

    const dialog = screen.getByRole('dialog')
    expect(dialog).toHaveClass('event-tone-soins')
    expect(screen.getByRole('heading', { name: 'Vaccin annuel' })).toBeVisible()
    expect(screen.getByText('Terminé')).toBeVisible()
    expect(screen.queryByText('completed')).not.toBeInTheDocument()
    expect(screen.queryByText('Tous les éléments utiles de cet événement, sans quitter votre agenda.')).not.toBeInTheDocument()
    expect(screen.getByText('Clinique des Tilleuls')).toBeVisible()
    expect(screen.getByText('Dr Martin')).toBeVisible()
    expect(screen.getByText('Rappel annuel')).toBeVisible()
    expect(screen.getByText('Toutes les semaines')).toBeVisible()
    expect(screen.getByText('1 jour avant')).toBeVisible()
    expect(screen.getByText('Équipement')).toBeVisible()
    expect(screen.queryByText('equipement')).not.toBeInTheDocument()
    expect(screen.getByRole('img', { name: '4 étoiles sur 5' })).toBeVisible()
    expect(screen.queryByText('4/5')).not.toBeInTheDocument()
    expect(screen.getByText('Apporter le carnet de santé.')).toBeVisible()
    expect(screen.getAllByText('Aria')).toHaveLength(2)
    expect(screen.getByText('Famille')).toBeVisible()
  })

  it('conserve les actions modifier, supprimer et fermer', async () => {
    const user = userEvent.setup()
    const onEdit = vi.fn()
    const onDelete = vi.fn()
    const onClose = vi.fn()
    render(<EventDrawer open onClose={onClose} event={event} animals={[animal]} onEdit={onEdit} onDelete={onDelete} onUpdateAnimalImage={vi.fn()} />)

    await user.click(screen.getByRole('button', { name: 'Modifier l’événement' }))
    await user.click(screen.getByRole('button', { name: 'Supprimer' }))
    await user.click(screen.getByRole('button', { name: 'Fermer le détail' }))

    expect(onEdit).toHaveBeenCalledOnce()
    expect(onDelete).toHaveBeenCalledOnce()
    expect(onClose).toHaveBeenCalledOnce()
  })

  it('propose de supprimer un tracé GPS après confirmation', async () => {
    const user = userEvent.setup()
    eventHooks.walkSession = {
      isPending: false,
      data: {
        id: 12,
        event_id: 8,
        owner_id: 3,
        status: 'finalized',
        started_at: '2026-09-10T14:15:00Z',
        ended_at: '2026-09-10T15:15:00Z',
        points: [
          { latitude: 48.8566, longitude: 2.3522, recorded_at: '2026-09-10T14:15:00Z', accuracy_m: 5 },
          { latitude: 48.8576, longitude: 2.3532, recorded_at: '2026-09-10T15:15:00Z', accuracy_m: 5 },
        ],
        last_sequence: 0,
        distance_meters: 1400,
        duration_seconds: 3600,
        moving_duration_seconds: 3300,
        average_speed_mps: 0.42,
      },
    }

    render(<EventDrawer
      open
      onClose={vi.fn()}
      event={{ ...event, eventtype: 'balade', titleType: 'Balade' }}
      animals={[animal]}
      onEdit={vi.fn()}
      onDelete={vi.fn()}
      onUpdateAnimalImage={vi.fn()}
    />)

    expect(screen.queryByRole('button', { name: /Proposer des itinéraires/i })).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Supprimer le tracé' }))
    expect(screen.getByRole('heading', { name: 'Supprimer le tracé GPS ?' })).toBeVisible()
    await user.click(screen.getByRole('button', { name: 'Supprimer définitivement' }))

    expect(eventHooks.deleteWalk).toHaveBeenCalledOnce()
  })

  it('calcule la durée d’une balade à partir des heures de début et de fin', () => {
    render(<EventDrawer
      open
      onClose={vi.fn()}
      event={{ ...event, eventtype: 'balade', titleType: 'Balade', dateevent: '2026-09-10', heuredebutevent: '14:15', datefinbalade: '2026-09-10', heurefinbalade: '16:00' }}
      animals={[animal]}
      onEdit={vi.fn()}
      onDelete={vi.fn()}
      onUpdateAnimalImage={vi.fn()}
    />)

    expect(screen.getByText('Durée de la balade')).toBeVisible()
    expect(screen.getByText('1 h 45 min')).toBeVisible()
    expect(screen.getByText('Aucun tracé GPS enregistré')).toBeVisible()
    expect(screen.queryByRole('button', { name: /démarrer.*GPS/i })).not.toBeInTheDocument()
  })
})
