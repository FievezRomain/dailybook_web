import { describe, expect, it } from 'vitest';

import { customizeWalkRouteSchema } from './event';

const point = (index: number) => ({ latitude: 46.77 + index * 0.0001, longitude: 2.72 });

describe('customizeWalkRouteSchema', () => {
  it('accepte une boucle de 19 étapes plus son départ et son retour', () => {
    const start = point(0);
    const controlPoints = [start, ...Array.from({ length: 19 }, (_, index) => point(index + 1)), start];

    const result = customizeWalkRouteSchema.parse({
      points: [],
      control_points: controlPoints,
      route_type: 'loop',
      avoid_roads: true,
      avoid_water: false,
      prefer_scenic: true,
    });

    expect(result.control_points).toHaveLength(21);
  });

  it('garde une borne défensive à cent points de contrôle', () => {
    expect(() => customizeWalkRouteSchema.parse({
      points: [],
      control_points: Array.from({ length: 101 }, (_, index) => point(index)),
      route_type: 'one_way',
      avoid_roads: false,
      avoid_water: false,
      prefer_scenic: false,
    })).toThrow();
  });
});
