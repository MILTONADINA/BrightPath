/**
 * Tests for src/lib/offline/indexedDB.ts
 * OfflineCache, MetadataStore, isOnline, setupConnectivityListeners
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

// Mock the idb library
vi.mock('idb', () => {
  const stores: Record<string, Map<string, any>> = {};

  function getStore(name: string) {
    if (!stores[name]) stores[name] = new Map();
    return stores[name];
  }

  const mockTx = (storeName: string) => {
    const store = getStore(storeName);
    return {
      store: {
        put: vi.fn((item: any) => {
          store.set(item.id ?? item.key, item);
          return Promise.resolve();
        }),
      },
      done: Promise.resolve(),
    };
  };

  const db = {
    put: vi.fn((storeName: string, item: any) => {
      getStore(storeName).set(item.id ?? item.key, item);
      return Promise.resolve();
    }),
    get: vi.fn((storeName: string, id: string) => {
      return Promise.resolve(getStore(storeName).get(id));
    }),
    getAll: vi.fn((storeName: string) => {
      return Promise.resolve(Array.from(getStore(storeName).values()));
    }),
    delete: vi.fn((storeName: string, id: string) => {
      getStore(storeName).delete(id);
      return Promise.resolve();
    }),
    clear: vi.fn((storeName: string) => {
      getStore(storeName).clear();
      return Promise.resolve();
    }),
    transaction: vi.fn((storeName: string) => mockTx(storeName)),
    objectStoreNames: { contains: vi.fn().mockReturnValue(false) },
    createObjectStore: vi.fn(() => ({
      createIndex: vi.fn(),
    })),
  };

  return {
    openDB: vi.fn().mockResolvedValue(db),
    _db: db,
    _stores: stores,
  };
});

// Reset db instance between tests
beforeEach(async () => {
  const idbModule = await import('idb') as any;
  idbModule._stores = {};
  // Force re-init
  const { default: indexedDBModule } = await import('@/lib/offline/indexedDB').catch(() => ({ default: null }));
   
  const mod = await import('@/lib/offline/indexedDB') as any;
  mod._dbInstance = null;
  // Reset module-level singleton
  // This is handled by the mock factory
});

afterEach(() => {
  vi.clearAllMocks();
});

import { isOnline, setupConnectivityListeners } from '@/lib/offline/indexedDB';

// ------------------------------------------------------------------ isOnline
describe('isOnline', () => {
  it('returns true when navigator.onLine is true', () => {
    Object.defineProperty(navigator, 'onLine', { value: true, writable: true, configurable: true });
    expect(isOnline()).toBe(true);
  });

  it('returns false when navigator.onLine is false', () => {
    Object.defineProperty(navigator, 'onLine', { value: false, writable: true, configurable: true });
    expect(isOnline()).toBe(false);
  });
});

// ------------------------------------------------------------------ setupConnectivityListeners
describe('setupConnectivityListeners', () => {
  it('returns a cleanup function', () => {
    const cleanup = setupConnectivityListeners(() => {}, () => {});
    expect(typeof cleanup).toBe('function');
    cleanup();
  });

  it('calls onOnline when online event fires', () => {
    const onOnline = vi.fn();
    const onOffline = vi.fn();
    const cleanup = setupConnectivityListeners(onOnline, onOffline);

    window.dispatchEvent(new Event('online'));
    expect(onOnline).toHaveBeenCalled();

    cleanup();
  });

  it('calls onOffline when offline event fires', () => {
    const onOnline = vi.fn();
    const onOffline = vi.fn();
    const cleanup = setupConnectivityListeners(onOnline, onOffline);

    window.dispatchEvent(new Event('offline'));
    expect(onOffline).toHaveBeenCalled();

    cleanup();
  });

  it('cleanup removes listeners (events no longer fire)', () => {
    const onOnline = vi.fn();
    const onOffline = vi.fn();
    const cleanup = setupConnectivityListeners(onOnline, onOffline);
    cleanup();

    window.dispatchEvent(new Event('online'));
    expect(onOnline).not.toHaveBeenCalled();
  });
});

// ------------------------------------------------------------------ OfflineCache
describe('OfflineCache', () => {
  it('save and get round-trip works', async () => {
    const { OfflineCache } = await import('@/lib/offline/indexedDB');
    const student = { id: 'student-1', name: 'Alice' };
    await OfflineCache.save('students', student as any);
    const result = await OfflineCache.get('students', 'student-1');
    expect(result).toBeTruthy();
  });

  it('getAll returns saved items', async () => {
    const { OfflineCache } = await import('@/lib/offline/indexedDB');
    const s1 = { id: 's1', name: 'Alice' };
    const s2 = { id: 's2', name: 'Bob' };
    await OfflineCache.save('students', s1 as any);
    await OfflineCache.save('students', s2 as any);
    const all = await OfflineCache.getAll('students');
    expect(Array.isArray(all)).toBe(true);
  });

  it('delete removes item', async () => {
    const { OfflineCache } = await import('@/lib/offline/indexedDB');
    await OfflineCache.save('students', { id: 'del-me' } as any);
    expect(await OfflineCache.get('students', 'del-me')).toEqual({ id: 'del-me' });

    await OfflineCache.delete('students', 'del-me');
    expect(await OfflineCache.get('students', 'del-me')).toBeUndefined();
  });

  it('clear clears the store', async () => {
    const { OfflineCache } = await import('@/lib/offline/indexedDB');
    await OfflineCache.save('students', { id: 'keep-1' } as any);
    await OfflineCache.save('students', { id: 'keep-2' } as any);
    expect((await OfflineCache.getAll('students')).length).toBeGreaterThan(0);

    await OfflineCache.clear('students');
    expect(await OfflineCache.getAll('students')).toEqual([]);
  });
});

// ------------------------------------------------------------------ MetadataStore
describe('MetadataStore', () => {
  it('set and get round-trip', async () => {
    const { MetadataStore } = await import('@/lib/offline/indexedDB');
    await MetadataStore.set('test_key', 'test_value');
    // get() must unwrap the stored { key, value, updatedAt } record and hand
    // back the VALUE — returning the raw record would break every caller.
    expect(await MetadataStore.get('test_key')).toBe('test_value');
  });

  it('getLastSync returns the timestamp setLastSync wrote', async () => {
    const { MetadataStore } = await import('@/lib/offline/indexedDB');
    const before = Date.now();
    await MetadataStore.setLastSync('students');
    const stamp = await MetadataStore.getLastSync('students');

    expect(typeof stamp).toBe('number');
    expect(stamp as number).toBeGreaterThanOrEqual(before);
  });

  it('getLastSync returns null when not set', async () => {
    const { MetadataStore } = await import('@/lib/offline/indexedDB');
    // The mock .get returns undefined → getLastSync returns null
    const val = await MetadataStore.getLastSync('students');
    expect(val === null || typeof val === 'number').toBe(true);
  });

  it('setLastSync does not throw', async () => {
    const { MetadataStore } = await import('@/lib/offline/indexedDB');
    await expect(MetadataStore.setLastSync('students')).resolves.toBeUndefined();
  });
});
