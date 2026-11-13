import type { z } from 'zod';
import type { IconName } from '@/shared/components/ui/icons';
import type {
  createEventSchema, eventHighlightSchema, eventSchema, patchEventSchema, recurrenceScopeSchema, updateEventSchema,
  generateWalkRouteProposalsSchema, walkPointSchema, walkRouteHighlightSchema, walkRoutePlanSchema, walkRoutePointSchema,
  customizeWalkRouteSchema, walkRouteProposalSchema, walkSessionSchema,
} from '../schemas/event';

export type Event = z.infer<typeof eventSchema>;
export type CreateEventInput = z.input<typeof createEventSchema>;
export type UpdateEventInput = z.input<typeof updateEventSchema>;
export type PatchEventInput = z.input<typeof patchEventSchema>;
export type RecurrenceScope = z.infer<typeof recurrenceScopeSchema>;
export type EventHighlight = z.infer<typeof eventHighlightSchema>;
export type WalkPoint = z.infer<typeof walkPointSchema>;
export type WalkSession = z.infer<typeof walkSessionSchema>;
export type WalkRoutePoint = z.infer<typeof walkRoutePointSchema>;
export type WalkRouteHighlight = z.infer<typeof walkRouteHighlightSchema>;
export type WalkRouteProposal = z.infer<typeof walkRouteProposalSchema>;
export type WalkRoutePlan = z.infer<typeof walkRoutePlanSchema>;
export type GenerateWalkRouteProposalsInput = z.infer<typeof generateWalkRouteProposalsSchema>;
export type CustomizeWalkRouteInput = z.infer<typeof customizeWalkRouteSchema>;
export type MappedEvent = Event & {
  icon: IconName;
  color: string;
  titleType: string;
  delay?: number;
};
