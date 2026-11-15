import { describe, expect, it } from 'vitest'

import type { WalkPoint } from '@/features/events/types/event'
import { protectWalkRouteForShare } from './walk-share-privacy'

function point(latitude: number): WalkPoint {
  return {
    latitude,
    longitude: 2,
    recorded_at: '2026-11-01T10:00:00Z',
    accuracy_m: 5,
  }
}

describe('protectWalkRouteForShare', () => {
  it('retire la distance de confidentialité aux deux extrémités', () => {
    const points = Array.from({ length: 11 }, (_, index) => point(index * 0.001))

    expect(protectWalkRouteForShare(points, 150)).toEqual(points.slice(2, 9))
  })

  it('masque entièrement un trajet trop court', () => {
    const points = [point(0), point(0.0005), point(0.001)]

    expect(protectWalkRouteForShare(points, 150)).toEqual([])
  })

  it('conserve le trajet complet quand la protection est désactivée', () => {
    const points = [point(0), point(0.001)]

    expect(protectWalkRouteForShare(points, 0)).toBe(points)
  })
})
