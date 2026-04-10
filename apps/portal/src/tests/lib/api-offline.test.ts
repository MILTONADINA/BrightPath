/**
 * Tests for lib/api-offline.ts
 *
 * Mocks axios, supabase client, and offline-storage to test
 * the offline-aware API client behaviour.
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';

// Mock offline-storage
const mockGetCachedApiResponse = vi.fn();
const mockCacheApiResponse = vi.fn();
const mockQueueOperation = vi.fn();

vi.mock('@/lib/offline/offline-storage', () => ({
  offlineStorage: {
    getCachedApiResponse: (...args: unknown[]) => mockGetCachedApiResponse(...args),
    cacheApiResponse: (...args: unknown[]) => mockCacheApiResponse(...args),
    queueOperation: (...args: unknown[]) => mockQueueOperation(...args),
  },
}));

// Mock supabase client
vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    auth: {
      getSession: vi.fn().mockResolvedValue({ data: { session: { access_token: 'test-token' } } }),
    },
  },
}));

// Capture interceptor handlers via hoistable arrays
// These are populated when the axios mock intercepts .use() calls
const _requestHandlers: Function[] = [];
const _responseHandlers: { onFulfilled: Function; onRejected: Function }[] = [];

vi.mock('axios', () => {
  const requestHandlers: Function[] = [];
  const responseHandlers: { onFulfilled: Function; onRejected: Function }[] = [];

  const instance = {
    interceptors: {
      request: {
        use: (onFulfilled: Function) => {
          requestHandlers.push(onFulfilled);
        },
      },
      response: {
        use: (onFulfilled: Function, onRejected: Function) => {
          responseHandlers.push({ onFulfilled, onRejected });
        },
      },
    },
    // Expose collected handlers via a sentinel property
    __handlers: { requestHandlers, responseHandlers },
  };

  return {
    default: {
      create: () => instance,
    },
  };
});

import api from '@/lib/api-offline';

// Access handlers via the sentinel property on the instance
const instance = api as unknown as {
  __handlers: {
    requestHandlers: Function[];
    responseHandlers: { onFulfilled: Function; onRejected: Function }[];
  };
};

describe('api-offline', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('exports a default api object', () => {
    expect(api).toBeDefined();
  });

  it('has interceptors registered on the instance', () => {
    // The api instance should have the __handlers property from our mock
    expect(instance.__handlers).toBeDefined();
    expect(instance.__handlers.requestHandlers.length).toBeGreaterThan(0);
    expect(instance.__handlers.responseHandlers.length).toBeGreaterThan(0);
  });

  describe('request interceptor', () => {
    it('adds Authorization header when session exists and online', async () => {
      const handler = instance.__handlers.requestHandlers[0];
      const config = {
        headers: {} as Record<string, string>,
        method: 'get',
        url: '/test',
      };
      Object.defineProperty(navigator, 'onLine', { value: true, configurable: true });
      const result = await handler(config);
      expect(result.headers.Authorization).toBe('Bearer test-token');
    });

    it('serves cached response when offline for GET', async () => {
      const handler = instance.__handlers.requestHandlers[0];
      Object.defineProperty(navigator, 'onLine', { value: false, configurable: true });
      mockGetCachedApiResponse.mockResolvedValue({ students: [] });
      const config = { headers: {}, method: 'get', url: '/students' };
      await expect(handler(config)).rejects.toMatchObject({ isFromCache: true });
    });

    it('queues mutation when offline', async () => {
      const handler = instance.__handlers.requestHandlers[0];
      Object.defineProperty(navigator, 'onLine', { value: false, configurable: true });
      mockQueueOperation.mockResolvedValue(undefined);
      const config = { headers: {}, method: 'post', url: '/students', data: { name: 'Alice' } };
      await expect(handler(config)).rejects.toMatchObject({ isQueued: true });
      expect(mockQueueOperation).toHaveBeenCalledWith(
        expect.objectContaining({ type: 'POST', url: '/students' })
      );
    });
  });

  describe('response interceptor', () => {
    it('caches successful GET responses', async () => {
      const { onFulfilled } = instance.__handlers.responseHandlers[0];
      mockCacheApiResponse.mockResolvedValue(undefined);
      const response = {
        config: { method: 'get', url: '/classes', cacheEnabled: true },
        status: 200,
        data: [{ id: 'c1' }],
      };
      const result = await onFulfilled(response);
      expect(result).toBe(response);
      expect(mockCacheApiResponse).toHaveBeenCalledWith('/classes', [{ id: 'c1' }]);
    });

    it('does not cache non-200 responses', async () => {
      const { onFulfilled } = instance.__handlers.responseHandlers[0];
      const response = {
        config: { method: 'get', url: '/classes' },
        status: 204,
        data: null,
      };
      await onFulfilled(response);
      expect(mockCacheApiResponse).not.toHaveBeenCalled();
    });

    it('resolves cached response when isFromCache', async () => {
      const { onRejected } = instance.__handlers.responseHandlers[0];
      const error = {
        isFromCache: true,
        response: { data: { cached: true }, status: 200 },
      };
      const result = await onRejected(error);
      expect(result.data).toEqual({ cached: true });
    });

    it('resolves queued response when isQueued', async () => {
      const { onRejected } = instance.__handlers.responseHandlers[0];
      const error = { isQueued: true };
      const result = await onRejected(error);
      expect(result.status).toBe(202);
      expect(result.data.queued).toBe(true);
    });

    it('falls back to cache on network error for GET', async () => {
      const { onRejected } = instance.__handlers.responseHandlers[0];
      mockGetCachedApiResponse.mockResolvedValue({ fallback: true });
      const error = {
        response: undefined,
        config: { method: 'get', url: '/fallback' },
      };
      const result = await onRejected(error);
      expect(result.data).toEqual({ fallback: true });
    });
  });
});
