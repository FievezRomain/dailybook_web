import { z } from 'zod';

export const rewardActionSchema = z.enum([
  'daily_check_in',
  'animal_profile_completed',
  'event_created',
  'event_completed',
  'care_follow_up',
  'measurement_recorded',
  'body_picture_added',
  'objective_step_completed',
  'objective_completed',
]);

export const rewardLevelKeySchema = z.enum(['companion', 'attentive', 'protector', 'guardian']);
export const rewardStatusSchema = z.enum(['available', 'completed', 'locked']);
export const rewardBoostPeriodSchema = z.enum(['daily', 'weekly', 'monthly']);

export const rewardLevelSchema = z.object({
  key: rewardLevelKeySchema,
  minimum: z.number().int().nonnegative(),
  next_key: rewardLevelKeySchema.nullable(),
  next_minimum: z.number().int().nonnegative().nullable(),
});

export const rewardThresholdSchema = rewardLevelSchema.pick({ key: true, minimum: true });

export const rewardOpportunitySchema = z.object({
  action: rewardActionSchema,
  amount: z.number().int().nonnegative(),
  remaining: z.number().int().nonnegative(),
  status: rewardStatusSchema,
});

export const rewardBoostSchema = z.object({
  period: rewardBoostPeriodSchema,
  action: rewardActionSchema,
  base_amount: z.number().int().nonnegative(),
  bonus_amount: z.number().int().nonnegative(),
  premium_only: z.boolean(),
  status: rewardStatusSchema,
  expires_at: z.string().datetime({ offset: true }),
});

export const rewardSummarySchema = z.object({
  balance: z.number().int().nonnegative(),
  lifetime_earned: z.number().int().nonnegative(),
  level: rewardLevelSchema,
  levels: z.array(rewardThresholdSchema),
  opportunities: z.array(rewardOpportunitySchema),
  boosts: z.array(rewardBoostSchema),
  is_premium: z.boolean(),
  premium_bonus_percent: z.number().int().nonnegative(),
});

export const rewardTransactionSchema = z.object({
  transaction_id: z.number().int().positive(),
  action: rewardActionSchema,
  amount: z.number().int(),
  rule_version: z.number().int().positive(),
  source_type: z.string().min(1),
  source_id: z.union([z.string(), z.number()]).transform(String),
  created_at: z.string().datetime({ offset: true }),
});

export const rewardHistorySchema = z.array(rewardTransactionSchema);
export const rewardHistoryQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(30),
  offset: z.coerce.number().int().nonnegative().default(0),
});
