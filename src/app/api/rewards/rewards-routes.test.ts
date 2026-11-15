import { beforeEach, describe, expect, it, vi } from 'vitest';

const backendApiClient = vi.hoisted(() => vi.fn());
vi.mock('@/shared/api/backend-api-client', () => ({ backendApiClient }));

import { GET as getSummary } from './summary/route';
import { GET as getHistory } from './history/route';
import { POST as dailyCheckIn } from './check-ins/daily/route';

const summary = {
  balance: 80,
  lifetime_earned: 120,
  level: { key: 'companion', minimum: 0, next_key: 'attentive', next_minimum: 500 },
  levels: [{ key: 'companion', minimum: 0 }],
  opportunities: [],
  boosts: [],
  is_premium: false,
  premium_bonus_percent: 10,
};

function mutationRequest() {
  return new Request('http://localhost/api/rewards/check-ins/daily', {
    method: 'POST',
    headers: { origin: 'http://localhost', cookie: 'vasco-csrf=t', 'x-csrf-token': 't' },
  });
}

describe('reward BFF routes', () => {
  beforeEach(() => vi.clearAllMocks());

  it('expose le résumé validé', async () => {
    backendApiClient.mockResolvedValue(summary);
    const response = await getSummary();
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual(summary);
    expect(backendApiClient).toHaveBeenCalledWith('api/v1/rewards/summary');
  });

  it('transmet une pagination bornée et refuse les paramètres inconnus', async () => {
    backendApiClient.mockResolvedValue([]);
    expect((await getHistory(new Request('http://localhost/api/rewards/history?limit=20&offset=5'))).status).toBe(200);
    expect(backendApiClient).toHaveBeenCalledWith('api/v1/rewards/history?limit=20&offset=5');
    expect((await getHistory(new Request('http://localhost/api/rewards/history?sort=desc'))).status).toBe(422);
  });

  it('protège le check-in par CSRF puis appelle le backend', async () => {
    backendApiClient.mockResolvedValue(summary);
    expect((await dailyCheckIn(new Request('http://localhost/api/rewards/check-ins/daily', { method: 'POST' }))).status).toBe(403);
    expect((await dailyCheckIn(mutationRequest())).status).toBe(200);
    expect(backendApiClient).toHaveBeenCalledWith('api/v1/rewards/check-ins/daily', 'POST');
  });
});
