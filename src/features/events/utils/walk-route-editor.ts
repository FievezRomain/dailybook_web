import type { WalkRoutePoint } from '@/features/events/types/event'

export function buildDraftRoutePoints(
  start: WalkRoutePoint,
  waypoints: WalkRoutePoint[],
  routeType: 'loop' | 'one_way' | 'out_and_back',
): WalkRoutePoint[] {
  if (!waypoints.length) return [start, { ...start }]
  return routeType === 'loop' ? [start, ...waypoints, start] : [start, ...waypoints]
}

export function removeDraftWaypoint(waypoints: WalkRoutePoint[], indexToRemove: number) {
  return waypoints.filter((_, index) => index !== indexToRemove)
}
