'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import Link from 'next/link';
import * as React from 'react';
import { dailyRewardCheckIn } from '../api/rewards-api';
import {
  rewardHistoryQueryKey,
  rewardSummaryQueryKey,
  useRewardSummaryQuery,
} from '../hooks/use-rewards';
import { getRewardProgress } from '../reward-progress';
import type { RewardSummary } from '../types/reward';
import { VascorMark } from './VascorMark';

const checkInSessionKey = 'vasco:reward-check-in';

export function VascorBalanceAction() {
  const queryClient = useQueryClient();
  const summary = useRewardSummaryQuery();
  const [displayedBalance, setDisplayedBalance] = React.useState<number | null>(null);
  const [targetBalance, setTargetBalance] = React.useState<number | null>(null);
  const [gain, setGain] = React.useState(0);
  const displayedRef = React.useRef(0);
  const initializedRef = React.useRef(false);
  const animating = targetBalance !== null;

  const checkIn = useMutation({
    mutationFn: dailyRewardCheckIn,
    onSuccess: (value) => {
      queryClient.setQueryData<RewardSummary>(rewardSummaryQueryKey, value);
      void queryClient.invalidateQueries({ queryKey: rewardHistoryQueryKey });
    },
    onError: () => window.sessionStorage.removeItem(checkInSessionKey),
  });
  const { isPending: checkInPending, mutate: runCheckIn } = checkIn;

  React.useEffect(() => {
    if (!summary.data) return;
    if (!initializedRef.current) {
      initializedRef.current = true;
      displayedRef.current = summary.data.balance;
      setDisplayedBalance(summary.data.balance);
      return;
    }
    if (summary.data.balance > displayedRef.current) {
      setGain(summary.data.balance - displayedRef.current);
      setTargetBalance(summary.data.balance);
    } else if (!animating && summary.data.balance !== displayedRef.current) {
      displayedRef.current = summary.data.balance;
      setDisplayedBalance(summary.data.balance);
    }
  }, [animating, summary.data]);

  React.useEffect(() => {
    if (!summary.data || !initializedRef.current || checkInPending) return;
    if (window.sessionStorage.getItem(checkInSessionKey)) return;
    window.sessionStorage.setItem(checkInSessionKey, 'pending');
    runCheckIn();
  }, [checkInPending, runCheckIn, summary.data]);

  React.useEffect(() => {
    if (targetBalance === null) return;
    const from = displayedRef.current;
    const to = targetBalance;
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let frame = 0;
    let settleTimer = 0;
    if (reducedMotion) {
      frame = window.requestAnimationFrame(() => {
        displayedRef.current = to;
        setDisplayedBalance(to);
        settleTimer = window.setTimeout(() => {
          setTargetBalance(null);
          setGain(0);
        }, 100);
      });
      return () => {
        window.cancelAnimationFrame(frame);
        window.clearTimeout(settleTimer);
      };
    }

    const startedAt = performance.now();
    const tick = (now: number) => {
      const ratio = Math.min(1, (now - startedAt) / 700);
      const eased = 1 - (1 - ratio) ** 3;
      const value = Math.round(from + (to - from) * eased);
      displayedRef.current = value;
      setDisplayedBalance(value);
      if (ratio < 1) {
        frame = window.requestAnimationFrame(tick);
      } else {
        settleTimer = window.setTimeout(() => {
          setTargetBalance(null);
          setGain(0);
        }, 260);
      }
    };
    frame = window.requestAnimationFrame(tick);
    return () => {
      window.cancelAnimationFrame(frame);
      window.clearTimeout(settleTimer);
    };
  }, [targetBalance]);

  const progress = summary.data
    ? getRewardProgress(summary.data.lifetime_earned, summary.data.level).progress
    : 0;
  const balance = displayedBalance ?? summary.data?.balance;
  const label = balance === undefined
    ? 'Ouvrir votre espace Vascor'
    : `Ouvrir votre espace Vascor, solde ${balance} Vascor`;

  return (
    <Link
      href="/rewards"
      aria-label={label}
      className="relative flex min-h-10 items-center gap-2 rounded-control px-1.5 text-sm font-semibold text-foreground outline-none transition-colors hover:bg-muted focus-visible:ring-[3px] focus-visible:ring-ring/50"
    >
      <VascorMark active={animating} progress={progress} />
      <span className="tabular-nums">{balance ?? '—'}</span>
      {animating && gain > 0 ? (
        <span className="vascor-gain-pop absolute -top-3 right-0 rounded-full bg-success px-1.5 py-0.5 text-[10px] font-bold text-success-foreground shadow-surface">
          +{gain}
        </span>
      ) : null}
    </Link>
  );
}
