import type { PropsWithChildren } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const api = vi.hoisted(() => ({
  getEvents: vi.fn(),
  getEventHighlights: vi.fn(),
  createEvent: vi.fn(),
  updateEvent: vi.fn(),
  patchEvent: vi.fn(),
  deleteEvent: vi.fn(),
}));

vi.mock('../api/events-api', () => api);

import { eventListQueryKey, useEventHighlights, useEventsQuery } from './use-events';

function setup() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  const wrapper = ({ children }: PropsWithChildren) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  return { client, wrapper };
}

describe('use-events', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    api.getEvents.mockResolvedValue([]);
  });

  it('réconcilie les périodes en cache sans relire la liste', async () => {
    const { client, wrapper } = setup();
    const event = { id: 8, nom: 'Sortie', dateevent: '2026-09-30', calendar_end: '2026-10-04' };
    const october = { dateFrom: '2026-10-02', dateTo: '2026-10-04' };
    client.setQueryData(eventListQueryKey(october), []);
    const unrelatedKey = eventListQueryKey({ dateFrom: '2026-11-01' });
    const unrelated = [{ id: 10, dateevent: '2026-11-30' }];
    client.setQueryData(unrelatedKey, unrelated);
    api.createEvent.mockResolvedValue({ event_id: 8, upserted: [event], removed_ids: [] });
    api.updateEvent.mockResolvedValue({
      event_id: 8, upserted: [{ ...event, calendar_end: '2026-10-01' }], removed_ids: [],
    });
    api.patchEvent.mockResolvedValue({
      event_id: 8, upserted: [{ ...event, calendar_end: '2026-10-01', state: 'Terminé' }], removed_ids: [],
    });
    api.deleteEvent.mockResolvedValue({ event_id: 8, upserted: [], removed_ids: [8] });
    const { result } = renderHook(() => useEventsQuery({ dateTo: '2026-09-30' }), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    await act(async () => { await result.current.createEvent({ nom: 'Vaccin' } as never); });
    expect(client.getQueryData(eventListQueryKey(october))).toEqual([event]);
    await act(async () => { await result.current.updateEvent(8, { nom: 'Rappel' } as never); });
    expect(client.getQueryData(eventListQueryKey(october))).toEqual([]);
    await act(async () => { await result.current.patchEvent(8, { state: 'Terminé' } as never); });
    await act(async () => { await result.current.deleteEvent(8, 'series'); });

    expect(api.updateEvent).toHaveBeenCalledWith(8, { nom: 'Rappel' });
    expect(api.patchEvent).toHaveBeenCalledWith(8, { state: 'Terminé' });
    expect(api.deleteEvent).toHaveBeenCalledWith(8, 'series');
    expect(client.getQueryData(eventListQueryKey({ dateTo: '2026-09-30' }))).toEqual([]);
    await waitFor(() => expect(result.current.events).toEqual([]));
    expect(client.getQueryData(unrelatedKey)).toBe(unrelated);
    expect(api.getEvents).toHaveBeenCalledTimes(1);
  });

  it('charge les temps forts pour l’année demandée', async () => {
    api.getEventHighlights.mockResolvedValue([{ id: 'birthday' }]);
    const { wrapper } = setup();
    const { result } = renderHook(() => useEventHighlights(2026), { wrapper });

    await waitFor(() => expect(result.current.data).toEqual([{ id: 'birthday' }]));
    expect(api.getEventHighlights).toHaveBeenCalledWith(2026);
  });
});
