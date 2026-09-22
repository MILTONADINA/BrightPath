import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { prodConsole } from '@/lib/production-logger';
import {
  EventFeedMultiplexer,
  type EventFeedEvent,
} from '@/lib/api/realtime';

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { warn: vi.fn() },
}));

const event: EventFeedEvent = {
  id: 'event-1',
  type: 'new_message',
  entity_type: 'conversation_message',
  entity_id: 'message-1',
  payload: { conversationId: 'conversation-1' },
  occurred_at: '2026-09-04T12:00:00.000Z',
};

const page = (overrides: Record<string, unknown> = {}) => ({
  events: [],
  next_cursor: 'cursor-1',
  has_more: false,
  resync_required: false,
  retry_after_ms: 10_000,
  ...overrides,
});

describe('EventFeedMultiplexer', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('shares one cursor poll, bootstraps via resync, and dispatches hints', async () => {
    const request = vi.fn().mockResolvedValue(page({ events: [event] }));
    const multiplexer = new EventFeedMultiplexer(request);
    const first = { onEvent: vi.fn(), onResync: vi.fn(), onState: vi.fn() };
    const second = { onEvent: vi.fn(), onResync: vi.fn(), onState: vi.fn() };

    const a = multiplexer.subscribe(first);
    const b = multiplexer.subscribe(second);
    await vi.advanceTimersByTimeAsync(0);

    expect(request).toHaveBeenCalledTimes(1);
    expect(request).toHaveBeenCalledWith(undefined, expect.any(AbortSignal));
    expect(first.onResync).toHaveBeenCalledTimes(1);
    expect(second.onResync).toHaveBeenCalledTimes(1);
    expect(first.onEvent).toHaveBeenCalledWith(event);
    expect(first.onState).toHaveBeenLastCalledWith({
      connected: true,
      degraded: false,
    });

    a.unsubscribe();
    b.unsubscribe();
  });

  it('uses the returned cursor and bounded immediate-drain interval', async () => {
    const request = vi
      .fn()
      .mockResolvedValueOnce(page({ has_more: true, retry_after_ms: 99_999 }))
      .mockResolvedValueOnce(page({ next_cursor: 'cursor-2' }));
    const multiplexer = new EventFeedMultiplexer(request);
    const subscription = multiplexer.subscribe({ onEvent: vi.fn() });
    await vi.advanceTimersByTimeAsync(0);
    expect(request).toHaveBeenCalledTimes(1);

    await vi.advanceTimersByTimeAsync(999);
    expect(request).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(1);
    expect(request).toHaveBeenLastCalledWith(
      'cursor-1',
      expect.any(AbortSignal),
    );
    subscription.unsubscribe();
  });

  it('marks failures degraded and recovers with bounded backoff', async () => {
    vi.spyOn(Math, 'random').mockReturnValue(0);
    const request = vi
      .fn()
      .mockRejectedValueOnce(new Error('offline'))
      .mockResolvedValueOnce(page());
    const onState = vi.fn();
    const multiplexer = new EventFeedMultiplexer(request);
    const subscription = multiplexer.subscribe({ onEvent: vi.fn(), onState });

    await vi.advanceTimersByTimeAsync(0);
    expect(onState).toHaveBeenLastCalledWith({
      connected: false,
      degraded: true,
    });
    expect(prodConsole.warn).toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1_000);
    expect(onState).toHaveBeenLastCalledWith({
      connected: true,
      degraded: false,
    });
    subscription.unsubscribe();
  });

  it('pauses offline and wakes immediately on reconnect', async () => {
    Object.defineProperty(navigator, 'onLine', {
      configurable: true,
      value: false,
    });
    const request = vi.fn().mockResolvedValue(page());
    const onState = vi.fn();
    const multiplexer = new EventFeedMultiplexer(request);
    const subscription = multiplexer.subscribe({ onEvent: vi.fn(), onState });
    await vi.advanceTimersByTimeAsync(0);
    expect(request).not.toHaveBeenCalled();
    expect(onState).toHaveBeenLastCalledWith({
      connected: false,
      degraded: false,
    });

    Object.defineProperty(navigator, 'onLine', {
      configurable: true,
      value: true,
    });
    window.dispatchEvent(new Event('online'));
    await vi.advanceTimersByTimeAsync(0);
    expect(request).toHaveBeenCalledTimes(1);
    subscription.unsubscribe();
  });

  it('aborts the last listener and ignores stale responses after restart', async () => {
    let resolveFirst!: (value: unknown) => void;
    const firstPage = new Promise<unknown>((resolve) => {
      resolveFirst = resolve;
    });
    const request = vi
      .fn()
      .mockReturnValueOnce(firstPage)
      .mockResolvedValueOnce(page({ events: [event] }));
    const multiplexer = new EventFeedMultiplexer(request);
    const oldHandler = vi.fn();
    const first = multiplexer.subscribe({ onEvent: oldHandler });
    const firstSignal = request.mock.calls[0][1] as AbortSignal;
    first.unsubscribe();
    expect(firstSignal.aborted).toBe(true);

    const newHandler = vi.fn();
    const second = multiplexer.subscribe({ onEvent: newHandler });
    await vi.advanceTimersByTimeAsync(0);
    expect(newHandler).toHaveBeenCalledTimes(1);
    resolveFirst(page({ events: [event], next_cursor: 'stale' }));
    await vi.advanceTimersByTimeAsync(0);
    expect(oldHandler).not.toHaveBeenCalled();
    expect(newHandler).toHaveBeenCalledTimes(1);
    second.unsubscribe();
  });

  it('isolates consumer exceptions from cursor health', async () => {
    const request = vi.fn().mockResolvedValue(page({ events: [event] }));
    const good = vi.fn();
    const multiplexer = new EventFeedMultiplexer(request);
    const badSubscription = multiplexer.subscribe({
      onEvent: () => {
        throw new Error('consumer failed');
      },
    });
    const goodSubscription = multiplexer.subscribe({ onEvent: good });
    await vi.advanceTimersByTimeAsync(0);

    expect(good).toHaveBeenCalledWith(event);
    expect(prodConsole.warn).toHaveBeenCalledWith(
      '[EventFeed] Listener failed',
      expect.any(Error),
    );
    badSubscription.unsubscribe();
    goodSubscription.unsubscribe();
  });
});
