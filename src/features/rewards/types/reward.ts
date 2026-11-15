import { z } from 'zod';
import {
  rewardActionSchema,
  rewardBoostPeriodSchema,
  rewardBoostSchema,
  rewardLevelKeySchema,
  rewardLevelSchema,
  rewardOpportunitySchema,
  rewardSummarySchema,
  rewardTransactionSchema,
} from '../schemas/reward';

export type RewardAction = z.infer<typeof rewardActionSchema>;
export type RewardBoostPeriod = z.infer<typeof rewardBoostPeriodSchema>;
export type RewardBoost = z.infer<typeof rewardBoostSchema>;
export type RewardLevelKey = z.infer<typeof rewardLevelKeySchema>;
export type RewardLevel = z.infer<typeof rewardLevelSchema>;
export type RewardOpportunity = z.infer<typeof rewardOpportunitySchema>;
export type RewardSummary = z.infer<typeof rewardSummarySchema>;
export type RewardTransaction = z.infer<typeof rewardTransactionSchema>;
