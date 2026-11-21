import { describe, expect, it } from 'vitest';

import { customizeWalkRouteSchema, walkRouteProposalSchema } from './event';

const point = (index: number) => ({ latitude: 46.77 + index * 0.0001, longitude: 2.72 });

describe('customizeWalkRouteSchema', () => {
  it('accepte une boucle de 19 étapes plus son départ et son retour', () => {
    const start = point(0);
    const controlPoints = [start, ...Array.from({ length: 19 }, (_, index) => point(index + 1)), start];

    const result = customizeWalkRouteSchema.parse({
      points: [],
      control_points: controlPoints,
      start_point: point(2),
      start_label: '12 Rue de la Mairie 18000 Bourges',
      route_type: 'loop',
      avoid_roads: true,
      avoid_water: false,
      prefer_scenic: true,
    });

    expect(result.control_points).toHaveLength(21);
    expect(result.start_label).toBe('12 Rue de la Mairie 18000 Bourges');
  });

  it('garde une borne défensive à cent points de contrôle', () => {
    expect(() => customizeWalkRouteSchema.parse({
      points: [],
      control_points: Array.from({ length: 101 }, (_, index) => point(index)),
      route_type: 'one_way',
      avoid_roads: false,
      avoid_water: false,
      prefer_scenic: false,
      start_label: '12 Rue de la Mairie 18000 Bourges',
    })).toThrow();
  });
});

describe('walkRouteProposalSchema', () => {
  it('conserve le diagnostic du segment manuel renvoyé par FastAPI', () => {
    const result = walkRouteProposalSchema.parse({
      provider: 'vasco-custom',
      name: 'Tracé personnalisé',
      route_type: 'loop',
      avoid_roads: true,
      avoid_water: false,
      prefer_scenic: false,
      start_label: '12 Rue de la Mairie 18000 Bourges',
      highlights: [],
      points: [point(0), point(1)],
      distance_meters: 1_200,
      duration_seconds: 1_000,
      target_distance_meters: 1_200,
      manual_geometry: true,
      manual_geometry_segment_index: 7,
      manual_geometry_warning: 'IGN s’écarte du passage demandé entre l’étape 7 et l’étape 8.',
    });

    expect(result.manual_geometry_segment_index).toBe(7);
    expect(result.start_label).toBe('12 Rue de la Mairie 18000 Bourges');
    expect(result.manual_geometry_warning).toContain('étape 7');
  });
});
