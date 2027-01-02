import type { z } from 'zod';
import type { IconName } from '@/shared/components/ui/icons';
import type {
  createEventSchema, eventChangesSchema, eventHighlightSchema, eventSchema, patchEventSchema, recurrenceScopeSchema, updateEventSchema,
} from '../schemas/event';

export type Event = z.infer<typeof eventSchema>;
export type EventChanges = z.infer<typeof eventChangesSchema>;
export type CreateEventInput = z.input<typeof createEventSchema>;
export type UpdateEventInput = z.input<typeof updateEventSchema>;
export type PatchEventInput = z.input<typeof patchEventSchema>;
export type RecurrenceScope = z.infer<typeof recurrenceScopeSchema>;
export type EventHighlight = z.infer<typeof eventHighlightSchema>;
export type MappedEvent = Event & {
  icon: IconName;
  color: string;
  titleType: string;
  delay?: number;
};
