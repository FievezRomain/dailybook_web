import type { Event, MappedEvent } from '@/features/events/types/event';
import { differenceInCalendarDays, format, isAfter, isBefore, parseISO, startOfDay } from 'date-fns';
import type { IconName } from '@/shared/components/ui/icons';

export function supportsEventRecurrence(eventType?: string) {
  return eventType === 'soins' || eventType === 'balade';
}

export function getEventTypeRecurrenceDefaults(eventType: string) {
  return supportsEventRecurrence(eventType)
    ? { frequencetype: 'recurring', frequencevalue: 'daily' }
    : { frequencetype: undefined, frequencevalue: undefined };
}

export function getEventFormInitialValues(event: Partial<Event> = {}) {
  if (
    event.id ||
    !event.eventtype ||
    event.frequencevalue !== undefined ||
    event.frequencetype !== undefined
  ) {
    return event;
  }

  return { ...event, ...getEventTypeRecurrenceDefaults(event.eventtype) };
}

export function isRecurringEvent(event: Partial<Event>) {
  if (!supportsEventRecurrence(event.eventtype)) return false;

  const recurrence = event.frequencevalue?.trim().toLocaleLowerCase('fr-FR');
  if (recurrence === 'none') return false;

  return Boolean(
    event.idparent ||
    recurrence ||
    event.frequencetype?.trim().toLocaleLowerCase('fr-FR') === 'recurring',
  );
}

const eventDate = (event: Event) => startOfDay(parseISO(event.dateevent));
export const eventCalendarEnd = (event: Event) => event.calendar_end ?? event.dateevent;
export const eventCoversDay = (event: Event, day: string) => event.dateevent <= day && eventCalendarEnd(event) >= day;
export const hasCompletedState = (event: Event) => event.is_completed;

export const filterToday = (events: Event[], referenceDate = new Date()) => {
  const day = format(referenceDate, 'yyyy-MM-dd');
  return events.filter((event) => eventCoversDay(event, day));
};

export const filterUpcoming = (events: Event[], referenceDate = new Date()) => {
  const today = startOfDay(referenceDate);
  return events.filter((event) => isAfter(eventDate(event), today));
};

export const filterLate = (events: Event[], referenceDate = new Date()) => {
  const today = format(referenceDate, 'yyyy-MM-dd');
  return events
    .filter((event) => eventCalendarEnd(event) < today && !hasCompletedState(event))
    .sort((left, right) => eventDate(left).getTime() - eventDate(right).getTime());
};

function parseDateParts(value: string) {
  const [year, month, day] = value.slice(0, 10).split('-').map(Number);
  return year && month && day ? Date.UTC(year, month - 1, day) : undefined;
}

function parseTimeParts(value?: string) {
  if (!value) return undefined;
  const [hours, minutes] = value.split(':').map(Number);
  if (!Number.isInteger(hours) || !Number.isInteger(minutes) || hours < 0 || hours > 23 || minutes < 0 || minutes > 59) return undefined;
  return hours * 60 + minutes;
}

export function formatWalkDuration(event: Pick<Event, 'dateevent' | 'heuredebutevent' | 'heuredebutbalade' | 'datefinbalade' | 'heurefinbalade'>) {
  const startTime = parseTimeParts(event.heuredebutbalade || event.heuredebutevent);
  const endTime = parseTimeParts(event.heurefinbalade);
  const startDate = parseDateParts(event.dateevent);
  const endDate = parseDateParts(event.datefinbalade || event.dateevent);
  if (startTime === undefined || endTime === undefined || startDate === undefined || endDate === undefined) return undefined;

  const durationMinutes = Math.round((endDate - startDate) / 86_400_000) * 1_440 + endTime - startTime;
  if (durationMinutes <= 0) return undefined;

  const hours = Math.floor(durationMinutes / 60);
  const minutes = durationMinutes % 60;
  return [hours ? `${hours} h` : '', minutes ? `${minutes} min` : ''].filter(Boolean).join(' ');
}

export const eventTypeOptions = [
  { value: 'soins', label: 'Soins', icon: 'medical' },
  { value: 'rdv', label: 'Rendez-vous médical', icon: 'stethoscope' },
  { value: 'balade', label: 'Balade', icon: 'compass' },
  { value: 'entrainement', label: 'Entraînement', icon: 'tracking' },
  { value: 'concours', label: 'Concours', icon: 'trophy' },
  { value: 'depense', label: 'Dépense', icon: 'expense' },
  { value: 'autre', label: 'Autre', icon: 'circleCheck' },
] as const;

export const iconsMap: Record<string, IconName> =
  Object.fromEntries(eventTypeOptions.map(({ value, icon }) => [value, icon]));

export const colorsMap: Record<string, string> = {
    depense: "var(--event-depense)",
    balade: "var(--event-balade)",
    soins: "var(--event-soins)",
    concours: "var(--event-concours)",
    entrainement: "var(--event-entrainement)",
    autre: "var(--event-autre)",
    rdv: "var(--event-rdv)",
};

export const eventToneClasses: Record<string, string> = {
  depense: "event-tone-depense",
  balade: "event-tone-balade",
  soins: "event-tone-soins",
  concours: "event-tone-concours",
  entrainement: "event-tone-entrainement",
  autre: "event-tone-autre",
  rdv: "event-tone-rdv",
};

export const titleMap: Record<string, string> = Object.fromEntries(
  eventTypeOptions.map(({ value, label }) => [value, label]),
);

export const mapEventData = (event: Event): MappedEvent => {

  let delay;
  const datedEvent = parseISO(eventCalendarEnd(event));
  if (isBefore(datedEvent, startOfDay(new Date())) && !hasCompletedState(event)) {
    delay = differenceInCalendarDays(startOfDay(new Date()), datedEvent);
  }

  return {
    ...event,
    color: colorsMap[event.eventtype] || "var(--event-autre)",
    icon: iconsMap[event.eventtype] || 'circleCheck',
    delay,
    titleType: titleMap[event.eventtype] || "Autre",
  };
};

export const mapEvents = (events: Event[]) => events.map(mapEventData);

export function isEventComplete(event: Partial<Event>): event is Event {
  return (
    typeof event.id === "number" &&
    typeof event.nom === "string" &&
    typeof event.dateevent === "string" &&
    typeof event.eventtype === "string" &&
    Array.isArray(event.animaux) &&
    typeof event.state === "string"
  );
}
