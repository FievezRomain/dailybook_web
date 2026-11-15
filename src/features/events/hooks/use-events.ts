'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  createEvent, customizeWalkRoute, deleteEvent, deleteWalkRoutePlan, deleteWalkSession, generateWalkRouteProposals,
  getEventHighlights, getEvents, getWalkRouteLibrary, getWalkRoutePlan, getWalkSession, patchEvent, saveWalkRoutePlan, updateEvent,
} from '../api/events-api';
import type { EventListQuery } from '../api/events-api';
import type {
  CreateEventInput, CustomizeWalkRouteInput, GenerateWalkRouteProposalsInput, PatchEventInput, RecurrenceScope,
  UpdateEventInput, WalkRouteProposal,
} from '../types/event';
import { invalidateRewardQueries } from '@/features/rewards/hooks/use-rewards';

export const eventsQueryKey = ['events'] as const;
export const eventListQueryKey = (filters: EventListQuery = {}) => [...eventsQueryKey, 'list', filters] as const;
export const eventHighlightsQueryKey = (year: number) => ['events', 'highlights', year] as const;
export const walkSessionQueryKey = (eventId: number) => ['events', eventId, 'walk-session'] as const;
export const walkRoutePlanQueryKey = (eventId: number) => ['events', eventId, 'walk-route-plan'] as const;
export const walkRouteLibraryQueryKey = (eventId: number) => ['events', eventId, 'walk-route-library'] as const;

export function useEventsQuery(filters: EventListQuery = {}, enabled = true) {
  const queryClient = useQueryClient();
  const queryKey = eventListQueryKey(filters);
  const query = useQuery({ queryKey, queryFn: () => getEvents(filters), staleTime: 30_000, enabled });
  const refreshEventLists = () => queryClient.invalidateQueries({ queryKey: eventsQueryKey });
  const refreshEventsAndRewards = () => Promise.all([refreshEventLists(), invalidateRewardQueries(queryClient)]);
  const create = useMutation({ mutationFn: createEvent, onSuccess: refreshEventsAndRewards });
  const update = useMutation({
    mutationFn: ({ id, input }: { id: number; input: UpdateEventInput }) => updateEvent(id, input), onSuccess: refreshEventLists,
  });
  const patch = useMutation({
    mutationFn: ({ id, input }: { id: number; input: PatchEventInput }) => patchEvent(id, input), onSuccess: refreshEventsAndRewards,
  });
  const remove = useMutation({
    mutationFn: ({ id, scope }: { id: number; scope?: RecurrenceScope }) => deleteEvent(id, scope), onSuccess: refreshEventLists,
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
    refreshEventLists,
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

export function useWalkSession(eventId: number, enabled: boolean) {
  return useQuery({
    queryKey: walkSessionQueryKey(eventId),
    queryFn: () => getWalkSession(eventId),
    enabled,
    staleTime: 30_000,
    retry: false,
  });
}

export function useDeleteWalkSession(eventId: number) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => deleteWalkSession(eventId),
    onSuccess: async () => {
      queryClient.removeQueries({ queryKey: walkSessionQueryKey(eventId) });
      await queryClient.invalidateQueries({ queryKey: eventsQueryKey });
    },
  });
}

export function useWalkRoutePlan(eventId: number, enabled: boolean) {
  return useQuery({
    queryKey: walkRoutePlanQueryKey(eventId),
    queryFn: () => getWalkRoutePlan(eventId),
    enabled,
    staleTime: 30_000,
    retry: false,
  });
}

export function useWalkRouteLibrary(eventId: number, enabled: boolean) {
  return useQuery({
    queryKey: walkRouteLibraryQueryKey(eventId),
    queryFn: () => getWalkRouteLibrary(eventId),
    enabled,
    staleTime: 30_000,
    retry: false,
  });
}

export function useWalkRoutePlanMutations(eventId: number) {
  const queryClient = useQueryClient();
  const propose = useMutation({
    mutationFn: (input: GenerateWalkRouteProposalsInput) => generateWalkRouteProposals(eventId, input),
  });
  const customize = useMutation({
    mutationFn: (input: CustomizeWalkRouteInput) => customizeWalkRoute(eventId, input),
  });
  const save = useMutation({
    mutationFn: (plan: WalkRouteProposal) => saveWalkRoutePlan(eventId, plan),
    onSuccess: (plan) => {
      queryClient.setQueryData(walkRoutePlanQueryKey(eventId), plan);
      void queryClient.invalidateQueries({ queryKey: walkRouteLibraryQueryKey(eventId) });
    },
  });
  const remove = useMutation({
    mutationFn: () => deleteWalkRoutePlan(eventId),
    onSuccess: () => queryClient.removeQueries({ queryKey: walkRoutePlanQueryKey(eventId) }),
  });
  return { propose, customize, save, remove };
}
