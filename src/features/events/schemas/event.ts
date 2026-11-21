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
  animaux: z.array(positiveId).default([]),
  eventtype: requiredText,
  state: requiredText,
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
  rappelnotification: optionalText,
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
  commentaire: optionalText,
  todisplay: z.boolean().optional(),
  frequencetype: optionalLimitedText(STORAGE_TEXT_LIMITS.eventState),
  frequencevalue: optionalLimitedText(STORAGE_TEXT_LIMITS.eventState),
  idparent: positiveId.nullable().optional(),
  documents: z.array(eventFileNameSchema).default([]),
  shared_groups: z.array(positiveId).default([]),
} as const;

export const createEventSchema = z.object(eventMutationFields).strict();
export const updateEventSchema = z.object({ ...eventMutationFields, update_scope: recurrenceScopeSchema }).strict();
export const patchEventSchema = z.object({
  state: optionalLimitedText(STORAGE_TEXT_LIMITS.eventState),
  commentaire: optionalText,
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

export const walkPointSchema = z.object({
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
  recorded_at: z.string().datetime({ offset: true }),
  accuracy_m: z.number().min(0).max(1000),
  altitude_m: z.number().min(-500).max(10000).optional(),
  speed_mps: z.number().min(0).max(100).optional(),
});

export const walkSessionSchema = z.object({
  id: positiveId,
  event_id: positiveId,
  owner_id: positiveId,
  status: z.enum(['recording', 'finalized']),
  started_at: z.string().datetime({ offset: true }),
  ended_at: z.string().datetime({ offset: true }).nullable(),
  points: z.array(walkPointSchema),
  last_sequence: z.number().int().min(-1),
  distance_meters: z.number().nonnegative(),
  duration_seconds: z.number().int().nonnegative(),
  moving_duration_seconds: z.number().int().nonnegative(),
  average_speed_mps: z.number().nonnegative(),
});

export const walkRoutePointSchema = z.object({
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
});

export const walkRouteHighlightSchema = z.object({
  name: z.string().min(1).max(150),
  category: z.string().min(1).max(100),
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
});

export const walkRouteProposalSchema = z.object({
  provider: z.string().min(1).max(50),
  resource: z.string().min(1).optional(),
  name: z.string().min(1).max(100),
  route_type: z.enum(['loop', 'one_way', 'out_and_back']),
  avoid_roads: z.boolean(),
  avoid_water: z.boolean(),
  prefer_scenic: z.boolean(),
  start_label: z.string().max(250).nullable().optional(),
  destination_label: z.string().max(250).nullable().optional(),
  highlights: z.array(walkRouteHighlightSchema).max(20),
  points: z.array(walkRoutePointSchema).min(2).max(10_000),
  distance_meters: z.number().min(0).max(100_000),
  duration_seconds: z.number().int().min(0).max(172_800),
  target_distance_meters: z.number().int().min(1_000).max(30_000),
  road_percentage: z.number().min(0).max(100).nullable().optional(),
  attribution: z.string().max(500).nullable().optional(),
  license: z.string().max(150).nullable().optional(),
  source_url: z.string().url().max(2_000).nullable().optional(),
  official: z.boolean().optional(),
  manual_geometry: z.boolean().optional(),
  manual_geometry_segment_index: z.number().int().min(0).max(99).nullable().optional(),
  manual_geometry_warning: z.string().max(300).nullable().optional(),
});

export const walkRouteProposalListSchema = z.array(walkRouteProposalSchema).min(1).max(6);
export const walkRouteLibrarySchema = z.array(walkRouteProposalSchema).max(12);

export const walkRoutePlanSchema = walkRouteProposalSchema.extend({
  id: positiveId,
  event_id: positiveId,
  owner_id: positiveId,
  created_at: z.string().datetime({ offset: true }).optional(),
  updated_at: z.string().datetime({ offset: true }).optional(),
});

export const generateWalkRouteProposalsSchema = z.object({
  start_latitude: z.number().min(-90).max(90),
  start_longitude: z.number().min(-180).max(180),
  start_label: z.string().min(1).max(250).optional(),
  filter_mode: z.enum(['distance', 'duration']),
  min_distance_meters: z.number().int().min(1_000).max(30_000).optional(),
  max_distance_meters: z.number().int().min(1_000).max(30_000).optional(),
  min_duration_seconds: z.number().int().min(600).max(43_200).optional(),
  max_duration_seconds: z.number().int().min(600).max(43_200).optional(),
  sort_by: z.enum(['recommended', 'distance', 'duration', 'less_roads', 'highlights']),
  sort_order: z.enum(['asc', 'desc']),
  route_type: z.enum(['loop', 'one_way']),
  avoid_roads: z.boolean(),
  avoid_water: z.boolean(),
  prefer_scenic: z.boolean(),
}).strict().superRefine((value, context) => {
  if (value.filter_mode === 'distance') {
    if (value.min_distance_meters === undefined || value.max_distance_meters === undefined) {
      context.addIssue({ code: 'custom', message: 'Une plage de distances complète est requise.' });
    } else if (value.min_distance_meters > value.max_distance_meters) {
      context.addIssue({ code: 'custom', message: 'La distance minimale doit précéder la distance maximale.' });
    }
  } else if (value.min_duration_seconds === undefined || value.max_duration_seconds === undefined) {
    context.addIssue({ code: 'custom', message: 'Une plage de durées complète est requise.' });
  } else if (value.min_duration_seconds > value.max_duration_seconds) {
    context.addIssue({ code: 'custom', message: 'La durée minimale doit précéder la durée maximale.' });
  }
});

export const customizeWalkRouteSchema = z.object({
  points: z.array(walkRoutePointSchema).max(10_000).default([]),
  control_points: z.array(walkRoutePointSchema).max(100).optional(),
  start_point: walkRoutePointSchema.optional(),
  start_label: z.string().min(1).max(250).optional(),
  via_point: walkRoutePointSchema.optional(),
  avoid_point: walkRoutePointSchema.optional(),
  route_type: z.enum(['loop', 'one_way', 'out_and_back']),
  avoid_roads: z.boolean(),
  avoid_water: z.boolean(),
  prefer_scenic: z.boolean(),
  target_distance_meters: z.number().int().min(1_000).max(30_000).optional(),
  attribution: z.string().max(500).nullable().optional(),
  license: z.string().max(150).nullable().optional(),
  source_url: z.string().url().max(2_000).nullable().optional(),
}).strict().superRefine((value, context) => {
  if (value.points.length < 2 && (value.control_points?.length ?? 0) < 2) {
    context.addIssue({ code: 'custom', message: 'Un tracé ou au moins deux points de contrôle sont requis.' });
  }
  if (value.via_point && value.avoid_point) {
    context.addIssue({ code: 'custom', message: 'Un seul passage peut être ajouté ou évité à la fois.' });
  }
});
