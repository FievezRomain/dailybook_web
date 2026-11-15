'use client';

import { useQuery, type QueryClient } from '@tanstack/react-query';
import { getRewardHistory, getRewardSummary } from '../api/rewards-api';

export const rewardSummaryQueryKey = ['rewards', 'summary'] as const;
export const rewardHistoryQueryKey = ['rewards', 'history'] as const;

export function useRewardSummaryQuery() {
  return useQuery({
    queryKey: rewardSummaryQueryKey,
    queryFn: getRewardSummary,
    staleTime: 30_000,
    refetchOnWindowFocus: true,
  });
}

export function useRewardHistoryQuery(enabled = true) {
  return useQuery({
    queryKey: rewardHistoryQueryKey,
    queryFn: () => getRewardHistory(),
    staleTime: 30_000,
    enabled,
  });
}

export async function invalidateRewardQueries(queryClient: QueryClient) {
  await Promise.all([
    queryClient.invalidateQueries({ queryKey: rewardSummaryQueryKey }),
    queryClient.invalidateQueries({ queryKey: rewardHistoryQueryKey }),
  ]);
}
