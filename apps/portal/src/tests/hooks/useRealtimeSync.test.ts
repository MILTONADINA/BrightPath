import { act, renderHook } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocked = vi.hoisted(() => ({
  useAuth: vi.fn(),
  onEvent: undefined as (() => void) | undefined,
  onResync: undefined as (() => void) | undefined,
  unsubscribe: vi.fn(),
}));

vi.mock('@/contexts/AuthContext', () => ({ useAuth: mocked.useAuth }));
vi.mock('@/lib/api/realtime', () => ({
  subscribeToTableChanges: vi.fn(
    (
      _table: string,
      _filter: unknown,
      event: () => void,
      resync?: () => void,
    ) => {
      mocked.onEvent = event;
      mocked.onResync = resync;
      return { unsubscribe: mocked.unsubscribe, refresh: vi.fn() };
    },
  ),
}));

import { useRealtimeSync } from '@/hooks/useRealtimeSync';
import { subscribeToTableChanges } from '@/lib/api/realtime';

const wrapperFor = (client: QueryClient) =>
  ({ children }: { children: React.ReactNode }) =>
    React.createElement(QueryClientProvider, { client }, children);

describe('useRealtimeSync', () => {
  let client: QueryClient;

  beforeEach(() => {
    vi.clearAllMocks();
    mocked.onEvent = undefined;
    mocked.onResync = undefined;
    client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    mocked.useAuth.mockReturnValue({ profile: { tenant_id: 'tenant-1' } });
  });

  it('does not subscribe without a tenant-bound profile', () => {
    mocked.useAuth.mockReturnValue({ profile: null });
    renderHook(() => useRealtimeSync('grades', ['grades']), {
      wrapper: wrapperFor(client),
    });
    expect(subscribeToTableChanges).not.toHaveBeenCalled();
  });

  it('invalidates only the authoritative query on event and resync', async () => {
    const invalidate = vi.spyOn(client, 'invalidateQueries');
    const rendered = renderHook(
      ({ queryKey }) => useRealtimeSync('grades', queryKey),
      {
        initialProps: { queryKey: ['grades', 'class-1'] },
        wrapper: wrapperFor(client),
      },
    );
    expect(subscribeToTableChanges).toHaveBeenCalledWith(
      'grades',
      undefined,
      expect.any(Function),
      expect.any(Function),
    );
    await act(async () => mocked.onEvent?.());
    await act(async () => mocked.onResync?.());
    expect(invalidate).toHaveBeenCalledTimes(2);
    expect(invalidate).toHaveBeenLastCalledWith({
      queryKey: ['grades', 'class-1'],
    });

    rendered.rerender({ queryKey: ['grades', 'class-1'] });
    expect(subscribeToTableChanges).toHaveBeenCalledTimes(1);
    rendered.unmount();
    expect(mocked.unsubscribe).toHaveBeenCalledTimes(1);
  });
});
