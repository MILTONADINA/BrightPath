import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn() },
}));

import { useNetworkStatus, useNetworkQuality } from '@/hooks/useOffline';

describe('useNetworkStatus (LB-18: online-only, no queue)', () => {
  beforeEach(() => {
    Object.defineProperty(navigator, 'onLine', { configurable: true, writable: true, value: true });
  });

  it('reports connectivity only: no pending-queue fields', () => {
    const { result } = renderHook(() => useNetworkStatus());
    expect(typeof result.current.isOnline).toBe('boolean');
    expect(result.current).not.toHaveProperty('pendingRequests');
  });

  it('tracks online and offline events', () => {
    const { result } = renderHook(() => useNetworkStatus());
    act(() => {
      window.dispatchEvent(new Event('offline'));
    });
    expect(result.current.isOnline).toBe(false);
    act(() => {
      window.dispatchEvent(new Event('online'));
    });
    expect(result.current.isOnline).toBe(true);
  });

  it('sends no request when connectivity returns', () => {
    const fetchSpy = vi.fn();
    vi.stubGlobal('fetch', fetchSpy);
    try {
      renderHook(() => useNetworkStatus());
      act(() => {
        window.dispatchEvent(new Event('offline'));
      });
      act(() => {
        window.dispatchEvent(new Event('online'));
      });
      expect(fetchSpy).not.toHaveBeenCalled();
    } finally {
      vi.unstubAllGlobals();
    }
  });
});

describe('useNetworkQuality', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('returns quality state', () => {
    const { result } = renderHook(() => useNetworkQuality());
    expect(['slow', 'fast', 'unknown']).toContain(result.current);
  });

  it('defaults to unknown when connection API is not available', () => {
    const { result } = renderHook(() => useNetworkQuality());
    // In jsdom, navigator.connection is not available
    expect(result.current).toBe('unknown');
  });
});
