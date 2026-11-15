import { beforeEach, describe, expect, it, vi } from 'vitest'

const backendApiClient = vi.hoisted(() => vi.fn())
vi.mock('@/shared/api/backend-api-client', () => ({ backendApiClient }))

import { DELETE } from './route'

const context = { params: Promise.resolve({ id: '4' }) }

describe('/api/events/[id]/walk-session', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('protège et relaie la suppression du tracé GPS', async () => {
    const request = new Request('http://localhost/api/events/4/walk-session', {
      method: 'DELETE',
      headers: { origin: 'http://localhost', cookie: 'vasco-csrf=t', 'x-csrf-token': 't' },
    })

    const response = await DELETE(request, context)

    expect(response.status).toBe(204)
    expect(backendApiClient).toHaveBeenCalledWith('api/v1/events/4/walk-session', 'DELETE')
  })
})
