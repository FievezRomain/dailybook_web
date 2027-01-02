import type { EventListQuery } from '../api/events-api';
import type { Event, EventChanges } from '../types/event';
import { eventCalendarEnd } from './events';

function matchesList(event: Event, filters: EventListQuery) {
  return (!filters.dateTo || event.dateevent <= filters.dateTo)
    && (!filters.dateFrom || eventCalendarEnd(event) >= filters.dateFrom
      || (filters.includeOverdueOpen && !event.is_completed))
    && (!filters.animalIds?.length || filters.animalIds.some((id) => event.animaux.includes(id)))
    && (!filters.eventTypes?.length || filters.eventTypes.includes(event.eventtype))
    && (!filters.states?.length || filters.states.includes(event.state));
}

export function updateEventList(events: Event[], filters: EventListQuery, changes: EventChanges) {
  const removed = new Set([...changes.removed_ids, ...changes.upserted.map((event) => event.id)]);
  const retained = events.filter((event) => !removed.has(event.id));
  const added = changes.upserted.filter((event) => matchesList(event, filters));
  if (retained.length === events.length && added.length === 0) return events;
  return [...retained, ...added].sort(
    (left, right) => right.dateevent.localeCompare(left.dateevent) || right.id - left.id,
  );
}

