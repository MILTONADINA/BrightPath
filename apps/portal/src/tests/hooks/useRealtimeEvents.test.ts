import { act, renderHook } from '@testing-library/react';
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

import { useRealtimeEvents } from '@/hooks/useRealtimeEvents';
import { subscribeToEventFeed } from '@/lib/api/realtime';

const event = {
  id: 'event-1',
  type: 'new_notification' as const,
  entity_type: 'notification',
  entity_id: 'notification-1',
  payload: { notificationId: 'notification-1' },
  occurred_at: '2026-09-04T00:00:00.000Z',
};

describe('useRealtimeEvents', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    realtime.listener = undefined;
  });

  it('stays disconnected and does not subscribe when disabled', () => {
    const { result } = renderHook(() => useRealtimeEvents({ enabled: false }));
    expect(result.current).toEqual({ connected: false, degraded: false });
    expect(subscribeToEventFeed).not.toHaveBeenCalled();
  });

  it('reflects feed health and translates a durable hint for existing consumers', () => {
    const handler = vi.fn();
    const { result } = renderHook(() =>
      useRealtimeEvents({ handlers: { new_notification: handler } }),
    );

    act(() =>
      realtime.listener?.onState?.({ connected: false, degraded: true }),
    );
    expect(result.current).toEqual({ connected: false, degraded: true });
    act(() =>
      realtime.listener?.onState?.({ connected: true, degraded: false }),
    );
    act(() => realtime.listener?.onEvent(event));
    expect(result.current).toEqual({ connected: true, degraded: false });
    expect(handler).toHaveBeenCalledWith({
      type: 'new_notification',
      payload: event.payload,
      timestamp: event.occurred_at,
      entityType: 'notification',
      entityId: 'notification-1',
    });
  });

  it('uses the latest handler without creating another poller and cleans up', () => {
    const first = vi.fn();
    const second = vi.fn();
    const rendered = renderHook(
      ({ handler }) =>
        useRealtimeEvents({ handlers: { new_notification: handler } }),
      { initialProps: { handler: first } },
    );
    rendered.rerender({ handler: second });
    act(() => realtime.listener?.onEvent(event));

    expect(subscribeToEventFeed).toHaveBeenCalledTimes(1);
    expect(first).not.toHaveBeenCalled();
    expect(second).toHaveBeenCalledTimes(1);
    rendered.unmount();
    expect(realtime.unsubscribe).toHaveBeenCalledTimes(1);
  });
});
