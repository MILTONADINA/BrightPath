/**
 * Tests for src/lib/offline/offline-storage.ts
 * OfflineStorage class (used by api-offline.ts Axios caching layer)
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';

// Build a minimal IDB mock factory
function createIDBMock() {
  const dbStores: Record<string, Map<any, any>> = {
    students: new Map(),
    grades: new Map(),
    attendance: new Map(),
    guardians: new Map(),
    apiCache: new Map(),
    pendingOps: new Map(),
  };

  let autoId = 1;

  function makeRequest<T>(result: T, isError = false, error?: any) {
    const req: any = {
      result,
      error: error || null,
      onsuccess: null,
      onerror: null,
    };
    setTimeout(() => {
      if (isError) req.onerror?.();
      else req.onsuccess?.();
    }, 0);
    return req;
  }

  function makeStore(storeName: string, hasAutoIncrement = false) {
    const map = dbStores[storeName];
    return {
      put: (data: any) => {
        const key = data.id ?? (hasAutoIncrement ? autoId++ : 'key');
        map.set(key, data);
        return makeRequest(key);
      },
      get: (key: any) => makeRequest(map.get(key)),
      getAll: () => makeRequest(Array.from(map.values())),
      delete: (key: any) => { map.delete(key); return makeRequest(undefined); },
      index: (_name: string) => ({ getAll: () => makeRequest(Array.from(map.values())) }),
    };
  }

  const mockDb: any = {
    transaction: (storeNames: string[], _mode: string) => {
      const storeName = Array.isArray(storeNames) ? storeNames[0] : storeNames;
      const hasAuto = storeName === 'pendingOps';
      return { objectStore: (_n: string) => makeStore(storeName, hasAuto) };
    },
    objectStoreNames: { contains: () => true },
    createObjectStore: vi.fn(() => ({ createIndex: vi.fn() })),
  };

  return { mockDb, dbStores };
}

// Mock indexedDB global
function setupIndexedDB(mockDb: any) {
  const openRequest: any = {
    result: mockDb,
    error: null,
    onsuccess: null,
    onerror: null,
    onupgradeneeded: null,
  };

  vi.stubGlobal('indexedDB', {
    open: vi.fn().mockReturnValue({
      ...openRequest,
      set onsuccess(fn: any) { setTimeout(() => fn?.(), 0); },
      set onerror(_fn: any) {},
      set onupgradeneeded(_fn: any) {},
      result: mockDb,
      error: null,
    }),
  });
}

describe('offline-storage (OfflineStorage)', () => {
  let mockDb: any;
  let dbStores: Record<string, Map<any, any>>;

  beforeEach(() => {
    vi.clearAllMocks();
    const setup = createIDBMock();
    mockDb = setup.mockDb;
    dbStores = setup.dbStores;
    setupIndexedDB(mockDb);
  });

  // We test the module's public API indirectly via the exported offlineStorage instance.
  // Because the IDB mock uses the native IDB callback pattern, we test that the
  // exported singleton is created and has the expected methods.

  it('offlineStorage is exported as a singleton', async () => {
    const mod = await import('@/lib/offline/offline-storage');
    expect(mod.offlineStorage).toBeDefined();
  });

  it('has cacheApiResponse method', async () => {
    const { offlineStorage } = await import('@/lib/offline/offline-storage');
    expect(typeof offlineStorage.cacheApiResponse).toBe('function');
  });

  it('has getCachedApiResponse method', async () => {
    const { offlineStorage } = await import('@/lib/offline/offline-storage');
    expect(typeof offlineStorage.getCachedApiResponse).toBe('function');
  });

  it('has queueOperation method', async () => {
    const { offlineStorage } = await import('@/lib/offline/offline-storage');
    expect(typeof offlineStorage.queueOperation).toBe('function');
  });

  it('has getPendingOperations method', async () => {
    const { offlineStorage } = await import('@/lib/offline/offline-storage');
    expect(typeof offlineStorage.getPendingOperations).toBe('function');
  });

  it('has clearPendingOperation method', async () => {
    const { offlineStorage } = await import('@/lib/offline/offline-storage');
    expect(typeof offlineStorage.clearPendingOperation).toBe('function');
  });

  it('has set, get, getAll, delete methods', async () => {
    const { offlineStorage } = await import('@/lib/offline/offline-storage');
    expect(typeof offlineStorage.set).toBe('function');
    expect(typeof offlineStorage.get).toBe('function');
    expect(typeof offlineStorage.getAll).toBe('function');
    expect(typeof offlineStorage.delete).toBe('function');
  });
});

// ------------------------------------------------------------------ cacheApiResponse TTL logic
describe('getCachedApiResponse expiry logic', () => {
  it('returns null for non-existent key', async () => {
    // We test the class logic directly by constructing a fresh instance
    // with a mocked db.
    const { offlineStorage } = await import('@/lib/offline/offline-storage');

    // Spy on get to return undefined (cache miss)
    const getSpy = vi.spyOn(offlineStorage as any, 'get').mockResolvedValue(undefined);
    const result = await offlineStorage.getCachedApiResponse('/api/nonexistent');
    expect(result).toBeNull();
    getSpy.mockRestore();
  });

  it('returns null for expired cache entry', async () => {
    const { offlineStorage } = await import('@/lib/offline/offline-storage');

    const expired = {
      key: '/api/stale',
      data: { students: [] },
      timestamp: Date.now() - 10000,
      expiresAt: Date.now() - 5000, // already expired
    };

    const getSpy = vi.spyOn(offlineStorage as any, 'get').mockResolvedValue(expired);
    const deleteSpy = vi.spyOn(offlineStorage as any, 'delete').mockResolvedValue(undefined);

    const result = await offlineStorage.getCachedApiResponse('/api/stale');
    expect(result).toBeNull();
    expect(deleteSpy).toHaveBeenCalledWith('apiCache', '/api/stale');

    getSpy.mockRestore();
    deleteSpy.mockRestore();
  });

  it('returns data for a fresh cache entry', async () => {
    const { offlineStorage } = await import('@/lib/offline/offline-storage');

    const fresh = {
      key: '/api/fresh',
      data: { students: [{ id: 's1' }] },
      timestamp: Date.now(),
      expiresAt: Date.now() + 60000, // 1 min from now
    };

    const getSpy = vi.spyOn(offlineStorage as any, 'get').mockResolvedValue(fresh);

    const result = await offlineStorage.getCachedApiResponse('/api/fresh');
    expect(result).toEqual(fresh.data);

    getSpy.mockRestore();
  });
});
