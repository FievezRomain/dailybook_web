import { webApiClient } from '@/shared/api/web-api-client';
import { rewardHistorySchema, rewardSummarySchema } from '../schemas/reward';

export async function getRewardSummary() {
  return rewardSummarySchema.parse((await webApiClient.get('/rewards/summary')).data);
}

export async function getRewardHistory(limit = 30, offset = 0) {
  const query = new URLSearchParams({ limit: String(limit), offset: String(offset) });
  return rewardHistorySchema.parse((await webApiClient.get(`/rewards/history?${query}`)).data);
}

export async function dailyRewardCheckIn() {
  return rewardSummarySchema.parse((await webApiClient.post('/rewards/check-ins/daily')).data);
}
