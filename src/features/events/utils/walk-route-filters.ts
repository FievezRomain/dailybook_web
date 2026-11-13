import type { GenerateWalkRouteProposalsInput } from '../types/event'

export type WalkRouteFilterState = {
  mode: GenerateWalkRouteProposalsInput['filter_mode']
  minDistanceMeters: number
  maxDistanceMeters: number
  minDurationSeconds: number
  maxDurationSeconds: number
  sortBy: GenerateWalkRouteProposalsInput['sort_by']
  sortOrder: GenerateWalkRouteProposalsInput['sort_order']
}

export const DEFAULT_WALK_ROUTE_FILTERS: WalkRouteFilterState = {
  mode: 'distance',
  minDistanceMeters: 3_000,
  maxDistanceMeters: 5_000,
  minDurationSeconds: 2_700,
  maxDurationSeconds: 5_400,
  sortBy: 'recommended',
  sortOrder: 'asc',
}

export function validateWalkRouteFilters(filters: WalkRouteFilterState) {
  if (filters.mode === 'distance' && (
    filters.minDistanceMeters < 1_000 || filters.maxDistanceMeters > 30_000
  )) {
    return 'La distance doit rester comprise entre 1 et 30 km.'
  }
  if (filters.mode === 'distance' && filters.minDistanceMeters > filters.maxDistanceMeters) {
    return 'La distance minimale doit être inférieure ou égale à la distance maximale.'
  }
  if (filters.mode === 'duration' && filters.minDurationSeconds > filters.maxDurationSeconds) {
    return 'La durée minimale doit être inférieure ou égale à la durée maximale.'
  }
  return undefined
}

export function buildWalkRouteFilterPayload(filters: WalkRouteFilterState) {
  const targetDistance = filters.mode === 'distance'
    ? Math.round((filters.minDistanceMeters + filters.maxDistanceMeters) / 2)
    : Math.min(30_000, Math.max(1_000,
      Math.round(((filters.minDurationSeconds + filters.maxDurationSeconds) / 2) * 1.2)))
  return {
    target_distance_meters: targetDistance,
    filter_mode: filters.mode,
    min_distance_meters: filters.mode === 'distance' ? filters.minDistanceMeters : undefined,
    max_distance_meters: filters.mode === 'distance' ? filters.maxDistanceMeters : undefined,
    min_duration_seconds: filters.mode === 'duration' ? filters.minDurationSeconds : undefined,
    max_duration_seconds: filters.mode === 'duration' ? filters.maxDurationSeconds : undefined,
    sort_by: filters.sortBy,
    sort_order: filters.sortOrder,
  } satisfies Pick<GenerateWalkRouteProposalsInput,
    | 'target_distance_meters'
    | 'filter_mode'
    | 'min_distance_meters'
    | 'max_distance_meters'
    | 'min_duration_seconds'
    | 'max_duration_seconds'
    | 'sort_by'
    | 'sort_order'
  >
}

export function walkRouteSortHasOrder(sortBy: WalkRouteFilterState['sortBy']) {
  return sortBy !== 'recommended'
}
