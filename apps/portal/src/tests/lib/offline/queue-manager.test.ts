/**
 * Tests for src/lib/offline/queue-manager.ts
 * OfflineQueueManager — addRequest, processQueue, getPendingCount,
 * clearQueue, cacheData, getCachedData, cleanupCache, startCacheCleanup, destroy
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), warn: vi.fn(), error: vi.fn() },
}));

// Supabase session mock — replay resolves a fresh token from here (F-037).
const mockGetSession = vi.fn();
const mockRefreshSession = vi.fn();
vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    auth: {
      getSession: (...a: unknown[]) => mockGetSession(...a),
      refreshSession: (...a: unknown[]) => mockRefreshSession(...a),
    },
  },
}));

// ------------------------------------------------------------------ IDB mock
function buildIDBMock() {
  const requests = new Map<string, any>();
  const cache = new Map<string, any>();
  const deadLetter = new Map<string, any>();
  const pick = (storeName: string) =>
    storeName === 'requests'
      ? requests
      : storeName === 'deadLetter'
        ? deadLetter
        : cache;

  function makeReq<T>(result: T): any {
    const req: any = { result, error: null };
    setTimeout(() => req.onsuccess?.({ target: req }), 0);
    return req;
  }

  function makeStoreFor(map: Map<string, any>) {
    return {
      put: vi.fn((item: any) => { map.set(item.id ?? item.key, item); return makeReq(item.id ?? item.key); }),
      get: vi.fn((key: string) => makeReq(map.get(key))),
      getAll: vi.fn(() => makeReq(Array.from(map.values()))),
      delete: vi.fn((key: string) => { map.delete(key); return makeReq(undefined); }),
      clear: vi.fn(() => { map.clear(); return makeReq(undefined); }),
    };
  }

  const reqStore = makeStoreFor(requests);
  const cacheStore = makeStoreFor(cache);

  const mockDB: any = {
    put: vi.fn((storeName: string, item: any) => {
      const m = pick(storeName);
      m.set(item.id ?? item.key, item);
      return Promise.resolve(item.id ?? item.key);
    }),
    get: vi.fn((storeName: string, key: string) => {
      return Promise.resolve(pick(storeName).get(key));
    }),
    getAll: vi.fn((storeName: string) => {
      return Promise.resolve(Array.from(pick(storeName).values()));
    }),
    delete: vi.fn((storeName: string, key: string) => {
      pick(storeName).delete(key);
      return Promise.resolve();
    }),
    clear: vi.fn((storeName: string) => {
      pick(storeName).clear();
      return Promise.resolve();
    }),
    objectStoreNames: { contains: vi.fn().mockReturnValue(true) },
  };

  return { mockDB, requests, cache, deadLetter, reqStore, cacheStore };
}

vi.mock('idb', () => ({
  openDB: vi.fn(),
}));

describe('OfflineQueueManager', () => {
  let idb: ReturnType<typeof buildIDBMock>;
  let openDB: any;

  beforeEach(async () => {
    vi.clearAllMocks();
    vi.useFakeTimers();

    idb = buildIDBMock();

    // Default: a live session with a fresh token so replay attaches Authorization.
    mockGetSession.mockResolvedValue({
      data: { session: { access_token: 'fresh-token' } },
    });
    mockRefreshSession.mockResolvedValue({
      data: { session: { access_token: 'refreshed-token' } },
    });

    // Stub navigator and window
    vi.stubGlobal('navigator', { onLine: true });
    vi.stubGlobal('window', {
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    });
    vi.stubGlobal('CustomEvent', class { constructor(public type: string, public init?: any) {} });
    vi.stubGlobal('crypto', {
      randomUUID: vi.fn().mockReturnValue('test-uuid-1234'),
    });

    const idbModule = await import('idb');
    openDB = idbModule.openDB as any;
    openDB.mockResolvedValue(idb.mockDB);
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
    vi.resetModules();
  });

  describe('addRequest', () => {
    it('creates a request entry with correct shape', async () => {
      const { offlineQueue } = await import('@/lib/offline/queue-manager');
      // Reset state for fresh test
      (offlineQueue as any).db = idb.mockDB;
      (offlineQueue as any).initialized = true;

      const id = await offlineQueue.addRequest('https://api.example.com/data', {
        method: 'POST',
        body: JSON.stringify({ key: 'value' }),
        headers: { 'Content-Type': 'application/json' },
      });

      expect(id).toBe('test-uuid-1234');
      expect(idb.mockDB.put).toHaveBeenCalledWith(
        'requests',
        expect.objectContaining({
          id: 'test-uuid-1234',
          url: 'https://api.example.com/data',
          method: 'POST',
          retryCount: 0,
        })
      );
    });

    it('defaults method to GET when not specified', async () => {
      const { offlineQueue } = await import('@/lib/offline/queue-manager');
      (offlineQueue as any).db = idb.mockDB;
      (offlineQueue as any).initialized = true;

      await offlineQueue.addRequest('https://api.example.com/read');

      expect(idb.mockDB.put).toHaveBeenCalledWith(
        'requests',
        expect.objectContaining({ method: 'GET' })
      );
    });

    it('sets body to null when not provided', async () => {
      const { offlineQueue } = await import('@/lib/offline/queue-manager');
      (offlineQueue as any).db = idb.mockDB;
      (offlineQueue as any).initialized = true;

      await offlineQueue.addRequest('https://api.example.com/read');

      expect(idb.mockDB.put).toHaveBeenCalledWith(
        'requests',
        expect.objectContaining({ body: null })
      );
    });
  });

  describe('getPendingCount', () => {
    it('returns 0 when queue is empty', async () => {
      const { offlineQueue } = await import('@/lib/offline/queue-manager');
      (offlineQueue as any).db = idb.mockDB;
      (offlineQueue as any).initialized = true;
      idb.mockDB.getAll.mockResolvedValue([]);

      const count = await offlineQueue.getPendingCount();
      expect(count).toBe(0);
    });

    it('returns the number of pending requests', async () => {
      const { offlineQueue } = await import('@/lib/offline/queue-manager');
      (offlineQueue as any).db = idb.mockDB;
      (offlineQueue as any).initialized = true;

      idb.mockDB.getAll.mockResolvedValue([
        { id: '1', url: '/a', method: 'GET', retryCount: 0 },
        { id: '2', url: '/b', method: 'POST', retryCount: 1 },
      ]);

      const count = await offlineQueue.getPendingCount();
      expect(count).toBe(2);
    });
  });

  describe('clearQueue', () => {
    it('clears the requests store', async () => {
      const { offlineQueue } = await import('@/lib/offline/queue-manager');
      (offlineQueue as any).db = idb.mockDB;
      (offlineQueue as any).initialized = true;

      await offlineQueue.clearQueue();

      expect(idb.mockDB.clear).toHaveBeenCalledWith('requests');
    });
  });

  describe('cacheData / getCachedData', () => {
    it('stores and retrieves cached data', async () => {
      const { offlineQueue } = await import('@/lib/offline/queue-manager');
      (offlineQueue as any).db = idb.mockDB;
      (offlineQueue as any).initialized = true;

      const data = { students: [{ id: '1', name: 'Alice' }] };

      idb.mockDB.get.mockResolvedValue({
        key: 'students',
        data,
        timestamp: Date.now(),
        expiresAt: Date.now() + 3600_000,
      });

      await offlineQueue.cacheData('students', data);
      const retrieved = await offlineQueue.getCachedData('students');

      expect(retrieved).toEqual(data);
    });

    it('returns null when cache entry does not exist', async () => {
      const { offlineQueue } = await import('@/lib/offline/queue-manager');
      (offlineQueue as any).db = idb.mockDB;
      (offlineQueue as any).initialized = true;

      idb.mockDB.get.mockResolvedValue(undefined);

      const result = await offlineQueue.getCachedData('nonexistent');
      expect(result).toBeNull();
    });

    it('returns null and deletes expired cache entries', async () => {
      const { offlineQueue } = await import('@/lib/offline/queue-manager');
      (offlineQueue as any).db = idb.mockDB;
      (offlineQueue as any).initialized = true;

      idb.mockDB.get.mockResolvedValue({
        key: 'oldData',
        data: { value: 42 },
        timestamp: Date.now() - 7200_000,
        expiresAt: Date.now() - 3600_000, // already expired
      });

      const result = await offlineQueue.getCachedData('oldData');
      expect(result).toBeNull();
      expect(idb.mockDB.delete).toHaveBeenCalledWith('cache', 'oldData');
    });
  });

  describe('cacheData TTL', () => {
    it('uses default TTL of 3600 seconds', async () => {
      const { offlineQueue } = await import('@/lib/offline/queue-manager');
      (offlineQueue as any).db = idb.mockDB;
      (offlineQueue as any).initialized = true;

      const before = Date.now();
      await offlineQueue.cacheData('key1', { x: 1 });
      const after = Date.now();

      expect(idb.mockDB.put).toHaveBeenCalledWith(
        'cache',
        expect.objectContaining({
          key: 'key1',
          expiresAt: expect.any(Number),
        })
      );

      const call = idb.mockDB.put.mock.calls.find(
        (c: any[]) => c[0] === 'cache'
      );
      expect(call[1].expiresAt).toBeGreaterThanOrEqual(before + 3600_000);
      expect(call[1].expiresAt).toBeLessThanOrEqual(after + 3600_000 + 100);
    });

    it('respects a custom TTL', async () => {
      const { offlineQueue } = await import('@/lib/offline/queue-manager');
      (offlineQueue as any).db = idb.mockDB;
      (offlineQueue as any).initialized = true;

      const before = Date.now();
      await offlineQueue.cacheData('key2', { y: 2 }, 60);

      const call = idb.mockDB.put.mock.calls.find(
        (c: any[]) => c[0] === 'cache'
      );
      expect(call[1].expiresAt).toBeGreaterThanOrEqual(before + 60_000);
    });
  });

  describe('cleanupCache', () => {
    it('deletes only expired entries', async () => {
      const { offlineQueue } = await import('@/lib/offline/queue-manager');
      (offlineQueue as any).db = idb.mockDB;
      (offlineQueue as any).initialized = true;

      const now = Date.now();
      idb.mockDB.getAll.mockResolvedValue([
        { key: 'expired1', data: {}, timestamp: now - 7200_000, expiresAt: now - 3600_000 },
        { key: 'valid1', data: {}, timestamp: now, expiresAt: now + 3600_000 },
        { key: 'expired2', data: {}, timestamp: now - 9000_000, expiresAt: now - 1000 },
      ]);

      await offlineQueue.cleanupCache();

      expect(idb.mockDB.delete).toHaveBeenCalledWith('cache', 'expired1');
      expect(idb.mockDB.delete).toHaveBeenCalledWith('cache', 'expired2');
      expect(idb.mockDB.delete).not.toHaveBeenCalledWith('cache', 'valid1');
    });
  });

  describe('startCacheCleanup', () => {
    it('does not create a second interval if already running', async () => {
      const { offlineQueue } = await import('@/lib/offline/queue-manager');
      (offlineQueue as any).db = idb.mockDB;
      (offlineQueue as any).initialized = true;
      (offlineQueue as any).cleanupIntervalId = null;

      offlineQueue.startCacheCleanup();
      offlineQueue.startCacheCleanup(); // second call should be no-op

      // Only one interval should be active
      expect((offlineQueue as any).cleanupIntervalId).not.toBeNull();
    });
  });

  describe('destroy', () => {
    it('removes the online event listener and resets state', async () => {
      const { offlineQueue } = await import('@/lib/offline/queue-manager');

      const mockRemove = vi.fn();
      vi.stubGlobal('window', {
        addEventListener: vi.fn(),
        removeEventListener: mockRemove,
      });

      const handler = vi.fn();
      (offlineQueue as any).onlineHandler = handler;
      (offlineQueue as any).initialized = true;

      offlineQueue.destroy();

      expect(mockRemove).toHaveBeenCalledWith('online', handler);
      expect((offlineQueue as any).initialized).toBe(false);
      expect((offlineQueue as any).onlineHandler).toBeNull();
    });
  });

  describe('processQueue', () => {
    it('skips processing when offline', async () => {
      const { offlineQueue } = await import('@/lib/offline/queue-manager');
      (offlineQueue as any).db = idb.mockDB;
      (offlineQueue as any).initialized = true;
      (offlineQueue as any).processing = false;

      vi.stubGlobal('navigator', { onLine: false });

      await offlineQueue.processQueue();

      // fetch should not be called since we're offline
      expect(fetch).not.toHaveBeenCalled();
    });

    it('skips processing when already in progress', async () => {
      const { offlineQueue } = await import('@/lib/offline/queue-manager');
      (offlineQueue as any).db = idb.mockDB;
      (offlineQueue as any).initialized = true;
      // Force processing = true before calling processQueue
      (offlineQueue as any).processing = true;

      vi.stubGlobal('navigator', { onLine: true });
      vi.stubGlobal('fetch', vi.fn());

      await offlineQueue.processQueue();

      // fetch should not be called since processing is locked
      expect(fetch).not.toHaveBeenCalled();
    });

    it('removes successfully processed requests', async () => {
      const { offlineQueue } = await import('@/lib/offline/queue-manager');
      (offlineQueue as any).db = idb.mockDB;
      (offlineQueue as any).initialized = true;
      (offlineQueue as any).processing = false;

      vi.stubGlobal('navigator', { onLine: true });

      const req = { id: 'req-1', url: '/api/test', method: 'GET', headers: {}, body: null, retryCount: 0 };
      idb.mockDB.getAll.mockResolvedValue([req]);

      vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true }));

      await offlineQueue.processQueue();

      expect(idb.mockDB.delete).toHaveBeenCalledWith('requests', 'req-1');
    });

    it('increments retryCount on server error', async () => {
      const { offlineQueue } = await import('@/lib/offline/queue-manager');
      (offlineQueue as any).db = idb.mockDB;
      (offlineQueue as any).initialized = true;
      (offlineQueue as any).processing = false;

      vi.stubGlobal('navigator', { onLine: true });

      const req = { id: 'req-2', url: '/api/fail', method: 'POST', headers: {}, body: null, retryCount: 0 };
      idb.mockDB.getAll.mockResolvedValue([req]);

      vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false, status: 500 }));

      await offlineQueue.processQueue();

      expect(idb.mockDB.put).toHaveBeenCalledWith(
        'requests',
        expect.objectContaining({ id: 'req-2', retryCount: 1 })
      );
    });

    it('dead-letters (does NOT silently delete) a request after max retries (F-037)', async () => {
      const { offlineQueue } = await import('@/lib/offline/queue-manager');
      (offlineQueue as any).db = idb.mockDB;
      (offlineQueue as any).initialized = true;
      (offlineQueue as any).processing = false;

      vi.stubGlobal('navigator', { onLine: true });

      // retryCount 2 -> this attempt makes it 3 -> exhausted.
      const req = { id: 'req-3', url: '/api/fail', method: 'POST', headers: {}, body: null, retryCount: 2 };
      idb.requests.set('req-3', { ...req });
      idb.mockDB.getAll.mockImplementation((store: string) =>
        Promise.resolve(Array.from(idb[store as 'requests' | 'deadLetter'].values()))
      );

      vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false, status: 500 }));

      await offlineQueue.processQueue();

      // Moved to dead-letter, removed from requests — but NOT lost.
      expect(idb.mockDB.put).toHaveBeenCalledWith(
        'deadLetter',
        expect.objectContaining({ id: 'req-3' })
      );
      expect(idb.deadLetter.has('req-3')).toBe(true);
      expect(idb.requests.has('req-3')).toBe(false);
      // A 'failed to sync' signal was emitted to the UI.
      expect((window as any).dispatchEvent).toHaveBeenCalled();
    });

    it('does NOT burn a retry when the enqueue-time token is stale: 401 then refresh replays (F-037)', async () => {
      const { offlineQueue } = await import('@/lib/offline/queue-manager');
      (offlineQueue as any).db = idb.mockDB;
      (offlineQueue as any).initialized = true;
      (offlineQueue as any).processing = false;

      vi.stubGlobal('navigator', { onLine: true });

      const req = {
        id: 'req-401',
        url: '/api/v1/attendance',
        method: 'POST',
        headers: { Authorization: 'Bearer STALE' },
        body: '{}',
        retryCount: 0,
      };
      idb.requests.set('req-401', { ...req });
      idb.mockDB.getAll.mockImplementation((store: string) =>
        Promise.resolve(Array.from(idb[store as 'requests' | 'deadLetter'].values()))
      );

      // First send (with refreshed-from-getSession token) -> 401; after
      // refreshSession, the retried send succeeds.
      const fetchMock = vi
        .fn()
        .mockResolvedValueOnce({ ok: false, status: 401 })
        .mockResolvedValueOnce({ ok: true, status: 200 });
      vi.stubGlobal('fetch', fetchMock);

      await offlineQueue.processQueue();

      // Replayed and removed cleanly; retry budget untouched (no put back).
      expect(idb.mockDB.delete).toHaveBeenCalledWith('requests', 'req-401');
      expect(idb.mockDB.put).not.toHaveBeenCalledWith(
        'requests',
        expect.objectContaining({ id: 'req-401', retryCount: 1 })
      );
      // The retry send carried the refreshed token, not the stale one.
      const secondCallHeaders = fetchMock.mock.calls[1][1].headers;
      expect(secondCallHeaders.Authorization).toBe('Bearer refreshed-token');
    });

    it('keeps an op pending (no retry burned) when still unauthorized after refresh (F-037)', async () => {
      const { offlineQueue } = await import('@/lib/offline/queue-manager');
      (offlineQueue as any).db = idb.mockDB;
      (offlineQueue as any).initialized = true;
      (offlineQueue as any).processing = false;

      vi.stubGlobal('navigator', { onLine: true });
      mockRefreshSession.mockResolvedValue({ data: { session: null } });

      const req = { id: 'req-401b', url: '/api/v1/x', method: 'POST', headers: {}, body: null, retryCount: 0 };
      idb.requests.set('req-401b', { ...req });
      idb.mockDB.getAll.mockImplementation((store: string) =>
        Promise.resolve(Array.from(idb[store as 'requests' | 'deadLetter'].values()))
      );

      vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false, status: 401 }));

      await offlineQueue.processQueue();

      // Op untouched in requests, never deleted nor dead-lettered.
      expect(idb.requests.has('req-401b')).toBe(true);
      expect(idb.mockDB.delete).not.toHaveBeenCalledWith('requests', 'req-401b');
      expect(idb.mockDB.put).not.toHaveBeenCalledWith('deadLetter', expect.anything());
    });
  });

  describe('retryDeadLettered (F-037)', () => {
    it('re-queues dead-lettered ops and drains them', async () => {
      const { offlineQueue } = await import('@/lib/offline/queue-manager');
      (offlineQueue as any).db = idb.mockDB;
      (offlineQueue as any).initialized = true;
      (offlineQueue as any).processing = false;

      vi.stubGlobal('navigator', { onLine: true });

      idb.deadLetter.set('dead-1', {
        id: 'dead-1', url: '/api/v1/grade', method: 'POST', headers: {}, body: '{}',
        timestamp: Date.now(), retryCount: 3, failedAt: Date.now(), lastError: 'HTTP 500',
      });
      idb.mockDB.getAll.mockImplementation((store: string) =>
        Promise.resolve(Array.from(idb[store as 'requests' | 'deadLetter'].values()))
      );

      // This time the server accepts it.
      vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, status: 200 }));

      await offlineQueue.retryDeadLettered();

      // Dead-letter cleared; the resurrected op drained successfully.
      expect(idb.deadLetter.has('dead-1')).toBe(false);
      expect(idb.requests.has('dead-1')).toBe(false);
    });
  });
});
