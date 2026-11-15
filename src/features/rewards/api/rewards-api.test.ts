import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock('@/shared/api/web-api-client', () => ({ webApiClient: mocks }));

import { dailyRewardCheckIn, getRewardHistory, getRewardSummary } from './rewards-api';

const summary = {
  balance: 80,
  lifetime_earned: 120,
  level: { key: 'companion', minimum: 0, next_key: 'attentive', next_minimum: 500 },
  levels: [{ key: 'companion', minimum: 0 }, { key: 'attentive', minimum: 500 }],
  opportunities: [{ action: 'daily_check_in', amount: 2, remaining: 1, status: 'available' }],
  boosts: [{ period: 'daily', action: 'event_created', base_amount: 5, bonus_amount: 5, premium_only: false, status: 'available', expires_at: '2026-10-27T23:59:59+01:00' }],
  is_premium: false,
  premium_bonus_percent: 10,
};

describe('rewards-api', () => {
  beforeEach(() => vi.clearAllMocks());

  it('valide le résumé, l’historique et le check-in', async () => {
    mocks.get.mockResolvedValueOnce({ data: summary }).mockResolvedValueOnce({ data: [{ transaction_id: 1, action: 'daily_check_in', amount: 2, rule_version: 2, source_type: 'daily', source_id: 27, created_at: '2026-10-27T08:00:00+01:00' }] });
    mocks.post.mockResolvedValue({ data: summary });

    await expect(getRewardSummary()).resolves.toEqual(summary);
    await expect(getRewardHistory()).resolves.toMatchObject([{ source_id: '27' }]);
    await expect(dailyRewardCheckIn()).resolves.toEqual(summary);
    expect(mocks.get).toHaveBeenNthCalledWith(2, '/rewards/history?limit=30&offset=0');
    expect(mocks.post).toHaveBeenCalledWith('/rewards/check-ins/daily');
  });
});
