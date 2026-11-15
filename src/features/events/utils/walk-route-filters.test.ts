import { describe, expect, it } from 'vitest'

import {
  DEFAULT_WALK_ROUTE_FILTERS,
  buildWalkRouteFilterPayload,
  validateWalkRouteFilters,
} from './walk-route-filters'

describe('walk route filters', () => {
  it('sends only the selected distance range', () => {
    expect(buildWalkRouteFilterPayload(DEFAULT_WALK_ROUTE_FILTERS)).toMatchObject({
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
      min_duration_seconds: 3_600,
      max_duration_seconds: 5_400,
    })
  })
})
