import { describe, it, expect, beforeEach, vi } from 'vitest';
import { renderHook, act } from '@testing-library/react';

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { warn: vi.fn(), error: vi.fn(), log: vi.fn() },
}));

const { mockGetSession } = vi.hoisted(() => ({
  mockGetSession: vi.fn().mockResolvedValue({
    data: { session: { access_token: 'test-token-abc' } },
  }),
}));

vi.mock('@/lib/auth/supabase-client', () => ({
  supabase: {
    auth: { getSession: mockGetSession },
  },
}));

// EventSource mock
class MockEventSource {
  static instances: MockEventSource[] = [];
  url: string;
  onopen: (() => void) | null = null;
  onmessage: ((e: { data: string }) => void) | null = null;
  onerror: (() => void) | null = null;
  private _closed = false;

  constructor(url: string) {
    this.url = url;
    MockEventSource.instances.push(this);
  }

  close() {
    this._closed = true;
  }

  get closed() {
    return this._closed;
  }

  triggerOpen() {
    this.onopen?.();
  }

  triggerMessage(data: object) {
    this.onmessage?.({ data: JSON.stringify(data) });
  }

  triggerError() {
    this.onerror?.();
  }
}

// Replace global EventSource
(globalThis as unknown as Record<string, unknown>).EventSource = MockEventSource;

import { useRealtimeEvents } from '@/hooks/useRealtimeEvents';
import { prodConsole } from '@/lib/production-logger';

describe('useRealtimeEvents', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    MockEventSource.instances = [];
    mockGetSession.mockResolvedValue({
      data: { session: { access_token: 'test-token-abc' } },
      error: null,
    });
  });

  describe('initialization', () => {
    it('returns connected state', async () => {
      const { result } = renderHook(() => useRealtimeEvents());
      expect(result.current).toHaveProperty('connected');
      expect(result.current.connected).toBe(false);
    });

    it('starts disconnected before session resolves', () => {
      mockGetSession.mockReturnValue(new Promise(() => {}));
      const { result } = renderHook(() => useRealtimeEvents());
      expect(result.current.connected).toBe(false);
    });
  });

  describe('enabled flag', () => {
    it('does not connect when enabled=false', async () => {
      const { result } = renderHook(() =>
        useRealtimeEvents({ enabled: false })
      );

      await act(async () => {});
      expect(result.current.connected).toBe(false);
      expect(MockEventSource.instances).toHaveLength(0);
    });

    it('connects when enabled=true (default)', async () => {
      const { result: _ } = renderHook(() =>
        useRealtimeEvents({ enabled: true })
      );

      await act(async () => {});
      expect(MockEventSource.instances.length).toBeGreaterThanOrEqual(1);
    });
  });

  describe('session handling', () => {
    it('skips connect when no session token', async () => {
      mockGetSession.mockResolvedValue({ data: { session: null } });

      const { result } = renderHook(() => useRealtimeEvents());
      await act(async () => {});

      expect(result.current.connected).toBe(false);
      expect(MockEventSource.instances).toHaveLength(0);
    });

    it('uses access_token in EventSource URL', async () => {
      mockGetSession.mockResolvedValue({
        data: { session: { access_token: 'my-jwt-token' } },
      });

      renderHook(() => useRealtimeEvents());
      await act(async () => {});

      const es = MockEventSource.instances[0];
      expect(es?.url).toContain('my-jwt-token');
    });

    it('does not open a stream when the session lookup resolves an error', async () => {
      const sessionError = new Error('auth unavailable');
      mockGetSession.mockResolvedValue({ data: { session: null }, error: sessionError });

      renderHook(() => useRealtimeEvents());
      await act(async () => {});

      expect(MockEventSource.instances).toHaveLength(0);
      expect(prodConsole.warn).toHaveBeenCalledWith('[SSE] Failed to establish connection:', sessionError);
    });
  });

  describe('connection state', () => {
    it('sets connected to true on open', async () => {
      const { result } = renderHook(() => useRealtimeEvents());
      await act(async () => {});

      const es = MockEventSource.instances[0];
      await act(async () => {
        es?.triggerOpen();
      });

      expect(result.current.connected).toBe(true);
    });

    it('sets connected to false on error', async () => {
      const { result } = renderHook(() => useRealtimeEvents());
      await act(async () => {});

      const es = MockEventSource.instances[0];
      await act(async () => {
        es?.triggerOpen();
      });

      await act(async () => {
        es?.triggerError();
      });

      expect(result.current.connected).toBe(false);
    });
  });

  describe('event handlers', () => {
    it('dispatches new_notification event to handler', async () => {
      const handler = vi.fn();

      renderHook(() =>
        useRealtimeEvents({
          handlers: { new_notification: handler },
        })
      );

      await act(async () => {});
      const es = MockEventSource.instances[0];

      await act(async () => {
        es?.triggerMessage({
          type: 'new_notification',
          payload: { id: 'n1' },
          timestamp: new Date().toISOString(),
        });
      });

      expect(handler).toHaveBeenCalledWith(
        expect.objectContaining({ type: 'new_notification' })
      );
    });

    it('skips heartbeat events from handlers', async () => {
      const handler = vi.fn();

      renderHook(() =>
        useRealtimeEvents({
          handlers: { heartbeat: handler },
        })
      );

      await act(async () => {});
      const es = MockEventSource.instances[0];

      await act(async () => {
        es?.triggerMessage({
          type: 'heartbeat',
          timestamp: new Date().toISOString(),
        });
      });

      expect(handler).not.toHaveBeenCalled();
    });

    it('does not crash on malformed JSON message', async () => {
      renderHook(() => useRealtimeEvents());
      await act(async () => {});

      const es = MockEventSource.instances[0];
      // Should not throw
      expect(() => {
        es?.onmessage?.({ data: 'NOT_JSON' });
      }).not.toThrow();
    });
  });

  describe('cleanup', () => {
    it('closes EventSource on unmount', async () => {
      const { unmount } = renderHook(() => useRealtimeEvents());
      await act(async () => {});

      const es = MockEventSource.instances[0];
      unmount();

      expect(es?.closed).toBe(true);
    });
  });
});
