import { describe, expect, it } from 'vitest'

import {
  DEFAULT_WALK_ROUTE_FILTERS,
  buildWalkRouteFilterPayload,
  validateWalkRouteFilters,
} from './walk-route-filters'

describe('walk route filters', () => {
  it('keeps target_distance_meters for distance range compatibility', () => {
    expect(buildWalkRouteFilterPayload(DEFAULT_WALK_ROUTE_FILTERS)).toMatchObject({
      target_distance_meters: 4_000,
      filter_mode: 'distance',
      min_distance_meters: 3_000,
      max_distance_meters: 5_000,
    })
  })

  it('builds and validates duration ranges', () => {
    const filters = {
      ...DEFAULT_WALK_ROUTE_FILTERS,
      mode: 'duration' as const,
      minDurationSeconds: 3_600,
      maxDurationSeconds: 1_800,
    }
    expect(validateWalkRouteFilters(filters)).toContain('durée minimale')
    expect(buildWalkRouteFilterPayload({ ...filters, maxDurationSeconds: 5_400 })).toMatchObject({
      target_distance_meters: 5_400,
      min_duration_seconds: 3_600,
      max_duration_seconds: 5_400,
    })
  })
})
