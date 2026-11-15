import { describe, expect, it } from 'vitest'

import { walkSessionSchema } from './event'

describe('walkSessionSchema', () => {
  it('valide le contrat GPS calculé par FastAPI', () => {
    const session = walkSessionSchema.parse({
      id: 12,
      event_id: 8,
      owner_id: 3,
      status: 'finalized',
      started_at: '2026-10-27T09:00:00+01:00',
      ended_at: '2026-10-27T09:30:00+01:00',
      points: [{
        latitude: 48.8566,
        longitude: 2.3522,
        recorded_at: '2026-10-27T09:00:00+01:00',
        accuracy_m: 8,
        altitude_m: 35,
        speed_mps: 1.2,
      }],
      last_sequence: 0,
      distance_meters: 2400,
      duration_seconds: 1800,
      moving_duration_seconds: 1650,
      average_speed_mps: 1.45,
    })

    expect(session.points[0].accuracy_m).toBe(8)
    expect(session.distance_meters).toBe(2400)
  })
})
