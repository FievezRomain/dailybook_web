'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  createEvent, deleteEvent, getEvent, getEventHighlights, getEvents, patchEvent, updateEvent,
} from '../api/events-api';
import type { EventListQuery } from '../api/events-api';
import type {
  CreateEventInput, Event, EventChanges, EventHighlight, PatchEventInput, RecurrenceScope, UpdateEventInput,
} from '../types/event';
import { updateEventList } from '../utils/event-cache';
import { isAnnualEventReminder } from '../utils/event-reminder';
import { isRecurringEvent } from '../utils/events';

export const eventsQueryKey = ['events'] as const;
export const eventListQueryKey = (filters: EventListQuery = {}) => [...eventsQueryKey, 'list', filters] as const;
export const eventHighlightsQueryKey = (year: number) => ['events', 'highlights', year] as const;

export function useEventsQuery(filters: EventListQuery = {}, enabled = true) {
  const queryClient = useQueryClient();
  const queryKey = eventListQueryKey(filters);
  const query = useQuery({ queryKey, queryFn: () => getEvents(filters), staleTime: 30_000, enabled });
  const applyChanges = async (changes: EventChanges) => {
    const touched = new Set([...changes.removed_ids, ...changes.upserted.map(({ id }) => id)]);
    if (!touched.size) return;
    const refreshes = [];
    for (const [key, list] of queryClient.getQueriesData<Event[]>({ queryKey: [...eventsQueryKey, 'list'] })) {
      const filters = key[2] as EventListQuery;
      const pending = queryClient.getQueryState(key)?.fetchStatus === 'fetching';
      if (!list) {
        if (pending) {
          await queryClient.cancelQueries({ queryKey: key, exact: true });
          refreshes.push(queryClient.invalidateQueries({ queryKey: key, exact: true }));
        }
        continue;
      }
      const next = updateEventList(list, filters, changes);
      if (next === list) continue;
      const needsPage = filters.offset || (filters.limit && list.length >= filters.limit);
      if (pending || needsPage) {
        refreshes.push(queryClient.invalidateQueries({ queryKey: key, exact: true }));
      } else {
        queryClient.setQueryData(key, filters.limit ? next.slice(0, filters.limit) : next);
      }
    }

    for (const [key, highlights] of queryClient.getQueriesData<EventHighlight[]>({
      queryKey: [...eventsQueryKey, 'highlights'],
    })) {
      const year = key[2] as number;
      if (highlights?.some(({ source_event_id }) => source_event_id && touched.has(source_event_id))
        || changes.upserted.some((event) => isAnnualEventReminder(event.rappelnotification)
          && ((event.eventtype === 'soins' && isRecurringEvent(event)) || Number(event.dateevent.slice(0, 4)) + 1 === year))) {
        refreshes.push(queryClient.invalidateQueries({ queryKey: key, exact: true }));
      }
    }
    await Promise.all(refreshes);
  };
  const create = useMutation({ mutationFn: createEvent, onSuccess: applyChanges });
  const update = useMutation({
    mutationFn: ({ id, input }: { id: number; input: UpdateEventInput }) => updateEvent(id, input), onSuccess: applyChanges,
  });
  const patch = useMutation({
    mutationFn: ({ id, input }: { id: number; input: PatchEventInput }) => patchEvent(id, input), onSuccess: applyChanges,
  });
  const remove = useMutation({
    mutationFn: ({ id, scope }: { id: number; scope?: RecurrenceScope }) => deleteEvent(id, scope), onSuccess: applyChanges,
  });

  return {
    events: query.data,
    isLoading: query.isPending,
    isError: query.isError,
    isRefetchError: query.isRefetchError,
    error: query.error,
    createEvent: (input: CreateEventInput) => create.mutateAsync(input),
    updateEvent: (id: number, input: UpdateEventInput) => update.mutateAsync({ id, input }),
    patchEvent: (id: number, input: PatchEventInput) => patch.mutateAsync({ id, input }),
    deleteEvent: (id: number, scope?: RecurrenceScope) => remove.mutateAsync({ id, scope }),
    refetch: query.refetch,
    refreshEvent: async (id: number) => {
      const event = await getEvent(id);
      await applyChanges({ event_id: id, upserted: [event], removed_ids: [] });
    },
    isMutating: create.isPending || update.isPending || patch.isPending || remove.isPending,
  };
}

export function useEventHighlights(year: number) {
  return useQuery({
    queryKey: eventHighlightsQueryKey(year),
    queryFn: () => getEventHighlights(year),
    staleTime: 5 * 60_000,
  });
}
