import { z } from 'zod';
import { storedFilenameSchema } from '@/shared/schemas/file';
import { STORAGE_TEXT_LIMITS } from '@/shared/constants/storage-limits';

const dateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const optionalDate = dateSchema.nullable().transform((value) => value ?? undefined).optional();
const optionalText = z.string().nullable().transform((value) => value ?? undefined).optional();
const optionalLimitedText = (maximum: number) => z.string().max(maximum).nullable().transform((value) => value ?? undefined).optional();
const optionalNumber = z.number().nullable().transform((value) => value ?? undefined).optional();
const optionalRating = z.preprocess(
  (value) => value === 0 ? undefined : value,
  z.number().min(1).max(5).nullable().optional(),
).transform((value) => value ?? undefined).optional();
const requiredText = z.string().nullable().optional().transform((value) => value ?? '');
const positiveId = z.number().int().positive();

export const eventFileNameSchema = z.string().regex(/^[a-f0-9]{32}\.(?:jpg|png|pdf)$/);
export const recurrenceScopeSchema = z.enum(['occurrence', 'following', 'series']);

const userRefSchema = z.object({ id: positiveId, name: optionalText, email: z.string().email() });
const groupRefSchema = z.union([
  positiveId.transform((id) => ({ id, name: undefined })),
  z.object({ id: positiveId, name: optionalText }),
]);
const documentSchema = z.union([
  storedFilenameSchema.transform((name) => ({ name })),
  z.object({ name: storedFilenameSchema }),
]);

export const eventSchema = z.object({
  id: positiveId,
  nom: requiredText,
  dateevent: dateSchema,
  calendar_end: optionalDate,
  animaux: z.array(positiveId).default([]),
  eventtype: requiredText,
  state: requiredText,
  is_completed: z.boolean(),
  heuredebutevent: optionalText,
  lieu: optionalText,
  specialiste: optionalText,
  depense: optionalNumber,
  categoriedepense: optionalText,
  heuredebutbalade: optionalText,
  datefinbalade: optionalDate,
  heurefinbalade: optionalText,
  discipline: optionalText,
  note: optionalRating,
  epreuve: optionalText,
  dossart: optionalText,
  placement: optionalText,
  traitement: optionalText,
  datefinsoins: optionalDate,
  commentaire: optionalText,
  frequencetype: optionalText,
  frequencevalue: optionalText,
  idparent: positiveId.nullable().transform((value) => value ?? undefined).optional(),
  optionnotification: optionalText,
  rappelnotification: optionalText,
  documents: z.array(documentSchema).default([]),
  shared_groups: z.array(groupRefSchema).nullable().optional().transform((value) => value ?? []),
  created_by: userRefSchema.nullable().transform((value) => value ?? undefined).optional(),
  made_by: userRefSchema.nullable().transform((value) => value ?? undefined).optional(),
  todisplay: z.boolean().nullable().optional().transform((value) => value ?? true),
});
export const eventListSchema = z.array(eventSchema);
export const eventChangesSchema = z.object({
  event_id: positiveId,
  upserted: eventListSchema,
  removed_ids: z.array(positiveId),
});
export const eventListQuerySchema = z.object({
  date_from: dateSchema.optional(),
  date_to: dateSchema.optional(),
  animal_ids: z.array(z.coerce.number().int().positive()).max(100).default([]),
  event_types: z.array(z.string().trim().min(1).max(100)).max(20).default([]),
  states: z.array(z.string().trim().min(1).max(100)).max(20).default([]),
  include_overdue_open: z.enum(['true', 'false']).default('false').transform((value) => value === 'true'),
  limit: z.coerce.number().int().min(1).max(500).optional(),
  offset: z.coerce.number().int().min(0).default(0),
}).strict().refine(
  ({ date_from, date_to }) => !date_from || !date_to || date_from <= date_to,
  { message: 'La date de début doit précéder la date de fin.', path: ['date_to'] },
);

const eventMutationFields = {
  nom: z.string().trim().min(1).max(STORAGE_TEXT_LIMITS.eventName),
  dateevent: dateSchema,
  animaux: z.array(positiveId).min(1),
  eventtype: z.string().trim().min(1).max(100),
  state: z.string().trim().min(1).max(STORAGE_TEXT_LIMITS.eventState).optional(),
  heuredebutevent: optionalLimitedText(STORAGE_TEXT_LIMITS.eventTime),
  lieu: optionalLimitedText(STORAGE_TEXT_LIMITS.eventText),
  specialiste: optionalLimitedText(STORAGE_TEXT_LIMITS.eventText),
  depense: z.number().nonnegative().nullable().optional(),
  categoriedepense: optionalLimitedText(STORAGE_TEXT_LIMITS.eventCategory),
  notif: optionalText,
  optionnotif: optionalText,
  timezone: optionalText,
  rappelnotification: z.string().nullable().optional(),
  heuredebutbalade: optionalLimitedText(STORAGE_TEXT_LIMITS.eventText),
  datefinbalade: optionalDate,
  heurefinbalade: optionalLimitedText(STORAGE_TEXT_LIMITS.eventText),
  discipline: optionalLimitedText(STORAGE_TEXT_LIMITS.eventText),
  note: z.number().min(1).max(5).nullable().optional(),
  epreuve: optionalLimitedText(STORAGE_TEXT_LIMITS.eventText),
  dossart: optionalLimitedText(STORAGE_TEXT_LIMITS.eventText),
  placement: optionalLimitedText(STORAGE_TEXT_LIMITS.eventText),
  traitement: optionalLimitedText(STORAGE_TEXT_LIMITS.eventText),
  datefinsoins: optionalDate,
  commentaire: z.string().max(STORAGE_TEXT_LIMITS.eventComment).nullable().optional(),
  todisplay: z.boolean().optional(),
  frequencetype: optionalLimitedText(STORAGE_TEXT_LIMITS.eventState),
  frequencevalue: optionalLimitedText(STORAGE_TEXT_LIMITS.eventState),
  idparent: positiveId.nullable().optional(),
  documents: z.array(eventFileNameSchema).default([]),
  shared_groups: z.array(positiveId).default([]),
} as const;

export const createEventSchema = z.object(eventMutationFields).strict();
export const updateEventSchema = z.object({
  ...eventMutationFields, notif: z.string().nullable().optional(), update_scope: recurrenceScopeSchema,
}).strict();
export const patchEventSchema = z.object({
  state: optionalLimitedText(STORAGE_TEXT_LIMITS.eventState),
  commentaire: z.string().max(STORAGE_TEXT_LIMITS.eventComment).nullable().optional(),
  note: z.number().min(1).max(5).nullable().optional(),
  depense: z.number().nonnegative().nullable().optional(),
  placement: optionalLimitedText(STORAGE_TEXT_LIMITS.eventText),
  animaux: z.array(positiveId).optional(),
}).strict().refine((value) => Object.keys(value).length > 0, { message: 'Au moins une modification est requise.' });

export const eventHighlightSchema = z.object({
  id: z.string().min(1),
  date: dateSchema,
  kind: z.enum(['animal_birthday', 'annual_reminder']),
  title: z.string().min(1),
  animal_ids: z.array(positiveId),
  source_event_id: positiveId.optional(),
});
export const eventHighlightListSchema = z.array(eventHighlightSchema);
export const highlightYearSchema = z.coerce.number().int().min(2000).max(2100);
export const eventIdSchema = z.coerce.number().int().positive();
