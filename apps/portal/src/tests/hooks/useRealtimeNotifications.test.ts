import { act, renderHook } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const realtime = vi.hoisted(() => ({
  onEvent: undefined as (() => void) | undefined,
  onResync: undefined as (() => void) | undefined,
  unsubscribe: vi.fn(),
}));

vi.mock('@/lib/api/realtime', () => ({
  subscribeToNotifications: vi.fn(
    (_userId: string, event: () => void, resync?: () => void) => {
      realtime.onEvent = event;
      realtime.onResync = resync;
      return { unsubscribe: realtime.unsubscribe, refresh: vi.fn() };
    },
  ),
}));

import { useRealtimeNotifications } from '@/hooks/useRealtimeNotifications';
import { subscribeToNotifications } from '@/lib/api/realtime';

const wrapperFor = (client: QueryClient) =>
  ({ children }: { children: React.ReactNode }) =>
    React.createElement(QueryClientProvider, { client }, children);

describe('useRealtimeNotifications', () => {
  let client: QueryClient;

  beforeEach(() => {
    vi.clearAllMocks();
    realtime.onEvent = undefined;
    realtime.onResync = undefined;
    client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  });

  it('does not subscribe without an authenticated user', () => {
    renderHook(() => useRealtimeNotifications(undefined), {
      wrapper: wrapperFor(client),
    });
    expect(subscribeToNotifications).not.toHaveBeenCalled();
  });

  it('authoritatively refreshes for hints and resync, then unsubscribes', async () => {
    const invalidate = vi.spyOn(client, 'invalidateQueries');
    const rendered = renderHook(() => useRealtimeNotifications('user-1'), {
      wrapper: wrapperFor(client),
    });
    expect(subscribeToNotifications).toHaveBeenCalledWith(
      'user-1',
      expect.any(Function),
      expect.any(Function),
    );

    await act(async () => realtime.onEvent?.());
    await act(async () => realtime.onResync?.());
    expect(invalidate).toHaveBeenCalledTimes(2);
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ['notifications'] });
    rendered.unmount();
    expect(realtime.unsubscribe).toHaveBeenCalledTimes(1);
  });
});
