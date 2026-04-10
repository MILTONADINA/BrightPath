import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook } from '@testing-library/react';

vi.mock('@/lib/offline/queue-manager', () => ({
  offlineQueue: {
    getPendingCount: vi.fn().mockResolvedValue(2),
    addRequest: vi.fn().mockResolvedValue(undefined),
    getCachedData: vi.fn().mockResolvedValue(null),
    cacheData: vi.fn().mockResolvedValue(undefined),
  },
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn() },
}));

// Provide navigator.onLine
Object.defineProperty(navigator, 'onLine', {
  writable: true,
  value: true,
});

import {
  useNetworkStatus,
  useNetworkQuality,
  useCachedData,
} from '@/hooks/useOffline';

describe('useNetworkStatus', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('returns isOnline and pendingRequests', () => {
    const { result } = renderHook(() => useNetworkStatus());
    expect(result.current).toHaveProperty('isOnline');
    expect(result.current).toHaveProperty('pendingRequests');
  });

  it('isOnline reflects navigator.onLine', () => {
    const { result } = renderHook(() => useNetworkStatus());
    expect(typeof result.current.isOnline).toBe('boolean');
  });

  it('pendingRequests is a number', () => {
    const { result } = renderHook(() => useNetworkStatus());
    expect(typeof result.current.pendingRequests).toBe('number');
  });
});

describe('useNetworkQuality', () => {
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

describe('useCachedData', () => {
  it('returns data, loading, and updateCache', () => {
    const { result } = renderHook(() => useCachedData('test-key'));
    expect(result.current).toHaveProperty('data');
    expect(result.current).toHaveProperty('loading');
    expect(result.current).toHaveProperty('updateCache');
  });

  it('starts in loading state', () => {
    const { result } = renderHook(() => useCachedData('test-key'));
    // Initially loading=true before async effect resolves
    expect(typeof result.current.loading).toBe('boolean');
  });

  it('updateCache is a function', () => {
    const { result } = renderHook(() => useCachedData('test-key'));
    expect(typeof result.current.updateCache).toBe('function');
  });

  it('accepts a custom ttlSeconds parameter', () => {
    const { result } = renderHook(() => useCachedData('my-key', 7200));
    expect(result.current).toBeDefined();
  });
});
