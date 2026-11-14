import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  get: vi.fn(),
  post: vi.fn(),
  put: vi.fn(),
  patch: vi.fn(),
  delete: vi.fn(),
  validatePresignedUrl: vi.fn((value: unknown) => String(value)),
}));

vi.mock("@/shared/api/web-api-client", () => ({
  webApiClient: { get: mocks.get, post: mocks.post, put: mocks.put, patch: mocks.patch, delete: mocks.delete },
}));
vi.mock("@/shared/security/presigned-url", () => ({
  validatePresignedUrl: mocks.validatePresignedUrl,
}));

import {
  attachEventDocument, createEvent, customizeWalkRoute, deleteEvent, deleteEventDocument, getEventDocumentUrl,
  deleteWalkRoutePlan, generateWalkRouteProposals, getEventHighlights, getEvents,
  getWalkRouteLibrary, getWalkRoutePlan, patchEvent, saveWalkRoutePlan, updateEvent,
} from "./events-api";

const event = { id: 8, nom: 'Vaccin', dateevent: '2026-09-20', animaux: [3], eventtype: 'soins', state: 'À faire', documents: [], shared_groups: [], todisplay: true };

describe("getEventDocumentUrl", () => {
  beforeEach(() => vi.clearAllMocks());

  it("utilise le flux de fichiers authentifié avec le contexte de l’événement", async () => {
    mocks.get.mockResolvedValue({
      data: { url: "https://storage.example/document.pdf?signature=test" },
    });

    await expect(getEventDocumentUrl(42, "ordonnance cheval.pdf")).resolves.toBe(
      "https://storage.example/document.pdf?signature=test",
    );

    expect(mocks.get).toHaveBeenCalledWith(
      "/files/ordonnance%20cheval.pdf?resourceType=event&resourceId=42",
    );
    expect(mocks.validatePresignedUrl).toHaveBeenCalledOnce();
  });

  it('valide les lectures et toutes les mutations événement', async () => {
    mocks.get.mockResolvedValueOnce({ data: [event] }).mockResolvedValueOnce({
      data: [{
        id: 'animal-birthday-3-2026',
        date: '2026-09-20',
        kind: 'animal_birthday',
        title: 'Anniversaire de Vasco',
        animal_ids: [3],
      }],
    });
    mocks.post.mockResolvedValue({ data: [event] });
    mocks.put.mockResolvedValue({ data: [event] });
    mocks.patch.mockResolvedValue({ data: [event] });
    mocks.delete.mockResolvedValue({ data: [event] });

    await expect(getEvents()).resolves.toEqual([event]);
    await expect(getEventHighlights(2026)).resolves.toHaveLength(1);
    await expect(createEvent(event as never)).resolves.toEqual([event]);
    await expect(updateEvent(8, event as never)).resolves.toEqual([event]);
    await expect(patchEvent(8, { state: 'TerminÃ©' })).resolves.toEqual([event]);
    await expect(deleteEvent(8, 'series')).resolves.toEqual([event]);

    expect(mocks.get).toHaveBeenNthCalledWith(2, '/events/highlights?year=2026');
    expect(mocks.delete).toHaveBeenCalledWith('/events/8?scope=series');
  });

  it('attache et retire un document en encodant son nom', async () => {
    mocks.post.mockResolvedValue({});
    mocks.delete.mockResolvedValue({});
    await attachEventDocument(8, 'bilan été.pdf');
    await deleteEventDocument(8, 'bilan été.pdf');
    expect(mocks.post).toHaveBeenCalledWith('/events/8/documents/bilan%20%C3%A9t%C3%A9.pdf');
    expect(mocks.delete).toHaveBeenCalledWith('/events/8/documents/bilan%20%C3%A9t%C3%A9.pdf');
  });

  it('encode les filtres de collection sans envoyer de données inutiles', async () => {
    mocks.get.mockResolvedValueOnce({ data: [event] });

    await getEvents({
      dateFrom: '2026-09-01', dateTo: '2026-09-30', animalIds: [3],
      eventTypes: ['soins', 'rdv'], includeOverdueOpen: true, limit: 100,
    });

    expect(mocks.get).toHaveBeenCalledWith(
      '/events?date_from=2026-09-01&date_to=2026-09-30&animal_ids=3&event_types=soins&event_types=rdv&include_overdue_open=true&limit=100',
    );
  });

  it('valide la génération, la sélection et la suppression d’un itinéraire préparé', async () => {
    const proposal = {
      provider: 'ign-geoplateforme',
      resource: 'bdtopo-pgr',
      name: 'Boucle nature',
      route_type: 'loop' as const,
    avoid_roads: true,
    avoid_water: false,
    prefer_scenic: true,
    destination_label: null,
    highlights: [
      { name: 'les Barons', category: 'lieu-dit habité', latitude: 46.7675, longitude: 2.7338 },
    ],
      points: [
        { latitude: 48.8566, longitude: 2.3522 },
        { latitude: 48.8576, longitude: 2.3622 },
      ],
      distance_meters: 4_100,
      duration_seconds: 3_600,
      target_distance_meters: 4_000,
    };
    const plan = { ...proposal, id: 2, event_id: 8, owner_id: 4 };
    mocks.post.mockResolvedValueOnce({ data: [proposal] }).mockResolvedValueOnce({ data: proposal });
    mocks.get.mockResolvedValue({ data: plan });
    mocks.put.mockResolvedValue({ data: plan });
    mocks.delete.mockResolvedValue({});

    await expect(generateWalkRouteProposals(8, {
      start_latitude: 48.8566,
      start_longitude: 2.3522,
      target_distance_meters: 4_000,
      filter_mode: 'distance',
      min_distance_meters: 3_000,
      max_distance_meters: 5_000,
      sort_by: 'recommended',
      sort_order: 'asc',
      route_type: 'loop',
      avoid_roads: true,
      avoid_water: false,
      prefer_scenic: true,
    })).resolves.toEqual([proposal]);
    await expect(customizeWalkRoute(8, {
      points: proposal.points,
      via_point: { latitude: 48.858, longitude: 2.36 },
      route_type: 'loop',
      avoid_roads: true,
      avoid_water: false,
      prefer_scenic: true,
    })).resolves.toEqual(proposal);
    await expect(getWalkRoutePlan(8)).resolves.toEqual(plan);
    await expect(saveWalkRoutePlan(8, proposal)).resolves.toEqual(plan);
    await deleteWalkRoutePlan(8);

    expect(mocks.post).toHaveBeenCalledWith('/events/8/walk-route-proposals', expect.any(Object));
    expect(mocks.post).toHaveBeenCalledWith('/events/8/walk-route-customization', expect.any(Object));
    expect(mocks.get).toHaveBeenCalledWith('/events/8/walk-route-plan');
    expect(mocks.put).toHaveBeenCalledWith('/events/8/walk-route-plan', proposal);
    expect(mocks.delete).toHaveBeenCalledWith('/events/8/walk-route-plan');
  });

  it('charge la bibliothèque des parcours déjà enregistrés', async () => {
    const route = {
      provider: 'vasco-user',
      name: 'Mon parcours · Canal',
      route_type: 'loop' as const,
      avoid_roads: true,
      avoid_water: false,
      prefer_scenic: true,
      highlights: [],
      points: [
        { latitude: 46.77, longitude: 2.72 },
        { latitude: 46.78, longitude: 2.73 },
      ],
      distance_meters: 4_100,
      duration_seconds: 3_600,
      target_distance_meters: 4_000,
      attribution: 'Mes parcours · IGN — Géoplateforme',
    };
    mocks.get.mockResolvedValueOnce({ data: [route] });

    await expect(getWalkRouteLibrary(8)).resolves.toEqual([route]);
    expect(mocks.get).toHaveBeenCalledWith('/events/8/walk-route-library');
  });
});
