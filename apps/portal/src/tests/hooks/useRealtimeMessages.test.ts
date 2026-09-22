import { act, renderHook } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { EventFeedListener } from '@/lib/api/realtime';

const realtime = vi.hoisted(() => ({
  listener: undefined as EventFeedListener | undefined,
  unsubscribe: vi.fn(),
}));

vi.mock('@/lib/api/realtime', () => ({
  subscribeToEventFeed: vi.fn((next: EventFeedListener) => {
    realtime.listener = next;
    return { unsubscribe: realtime.unsubscribe, refresh: vi.fn() };
  }),
}));

import { useRealtimeMessages } from '@/hooks/useRealtimeMessages';
import { subscribeToEventFeed } from '@/lib/api/realtime';

function wrapperFor(client: QueryClient) {
  return ({ children }: { children: React.ReactNode }) =>
    React.createElement(QueryClientProvider, { client }, children);
}

const messageEvent = (conversationId: string) => ({
  id: 'event-1',
  type: 'new_message' as const,
  entity_type: 'conversation_message',
  entity_id: 'message-1',
  payload: { conversationId },
  occurred_at: '2026-09-04T00:00:00.000Z',
});

describe('useRealtimeMessages', () => {
  let client: QueryClient;

  beforeEach(() => {
    vi.clearAllMocks();
    realtime.listener = undefined;
    client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  });

  it('does not subscribe without a conversation', () => {
    renderHook(() => useRealtimeMessages(undefined), {
      wrapper: wrapperFor(client),
    });
    expect(subscribeToEventFeed).not.toHaveBeenCalled();
  });

  it('invalidates message and conversation REST caches for its conversation', async () => {
    const invalidate = vi.spyOn(client, 'invalidateQueries');
    renderHook(() => useRealtimeMessages('conversation-1'), {
      wrapper: wrapperFor(client),
    });

    await act(async () =>
      realtime.listener?.onEvent(messageEvent('conversation-1')),
    );

    expect(invalidate).toHaveBeenCalledWith({
      queryKey: ['messages', 'conversation-1'],
    });
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ['conversations'] });
    expect(client.getQueryData(['messages', 'conversation-1'])).toBeUndefined();
  });

  it('ignores another conversation and non-conversation message hints', async () => {
    const invalidate = vi.spyOn(client, 'invalidateQueries');
    renderHook(() => useRealtimeMessages('conversation-1'), {
      wrapper: wrapperFor(client),
    });
    await act(async () =>
      realtime.listener?.onEvent(messageEvent('conversation-2')),
    );
    await act(async () =>
      realtime.listener?.onEvent({
        ...messageEvent('conversation-1'),
        entity_type: 'message',
      }),
    );
    expect(invalidate).not.toHaveBeenCalled();
  });

  it('authoritatively refreshes on bootstrap/resync and unsubscribes', async () => {
    const invalidate = vi.spyOn(client, 'invalidateQueries');
    const rendered = renderHook(() => useRealtimeMessages('conversation-1'), {
      wrapper: wrapperFor(client),
    });
    await act(async () => realtime.listener?.onResync?.());
    expect(invalidate).toHaveBeenCalledTimes(2);
    rendered.unmount();
    expect(realtime.unsubscribe).toHaveBeenCalledTimes(1);
  });
});
