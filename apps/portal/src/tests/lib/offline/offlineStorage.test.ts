/**
 * Tests for src/lib/offline/offlineStorage.ts
 * OfflineStorage class — PWA portal offline layer, used by useOfflineQuery
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), warn: vi.fn(), error: vi.fn() },
}));

// ------------------------------------------------------------------ IDB mock helpers
function buildIDBMock() {
  const stores: Record<string, Map<string, any>> = {};

  function getStoreMap(name: string) {
    if (!stores[name]) stores[name] = new Map();
    return stores[name];
  }

  function makeReq<T>(result: T): any {
    const req: any = { result, error: null, onsuccess: null, onerror: null };
    setTimeout(() => req.onsuccess?.(), 0);
    return req;
  }

  function makeStore(name: string) {
    const map = getStoreMap(name);
    return {
      get: (key: string) => makeReq(map.get(key) ?? null),
      getAll: () => makeReq(Array.from(map.values())),
      put: (value: any) => { map.set(value.id, value); return makeReq(value.id); },
      delete: (key: string) => { map.delete(key); return makeReq(undefined); },
      clear: () => { map.clear(); return makeReq(undefined); },
      createIndex: vi.fn(),
      index: (_name: string) => ({
        getAll: (val?: any) => {
          const items = Array.from(map.values());
          if (val === false) {
            return makeReq(items.filter((i: any) => i.synced === false));
          }
          if (val !== undefined) {
            const keyPathForIndex = _name === 'tenant_id' ? 'tenant_id' : _name;
            return makeReq(items.filter((i: any) => i[keyPathForIndex] === val));
          }
          return makeReq(items);
        },
      }),
    };
  }

  const storeNames = ['students', 'grades', 'attendance', 'invoices', 'courses', 'classes', 'teachers', 'metadata'];
  const db: any = {
    transaction: (_names: string[], _mode: string) => {
      const name = Array.isArray(_names) ? _names[0] : _names;
      return { objectStore: () => makeStore(name) };
    },
    objectStoreNames: {
      contains: (name: string) => storeNames.includes(name),
    },
    createObjectStore: vi.fn(() => ({
      createIndex: vi.fn(),
    })),
  };

  return { db, stores };
}

function stubIDB(db: any) {
  vi.stubGlobal('indexedDB', {
    open: vi.fn().mockReturnValue({
      get result() { return db; },
      get error() { return null; },
      set onsuccess(fn: any) { setTimeout(() => fn?.(), 0); },
      set onerror(_fn: any) {},
      set onupgradeneeded(_fn: any) {},
    }),
  });
}

// ------------------------------------------------------------------ tests

import { STORES } from '@/lib/offline/offlineStorage';

describe('STORES constants', () => {
  it('contains expected store names', () => {
    expect(STORES.STUDENTS).toBe('students');
    expect(STORES.GRADES).toBe('grades');
    expect(STORES.ATTENDANCE).toBe('attendance');
    expect(STORES.METADATA).toBe('metadata');
  });
});

describe('OfflineStorage singleton (offlineStorage)', () => {
  let idb: ReturnType<typeof buildIDBMock>;

  beforeEach(() => {
    vi.clearAllMocks();
    idb = buildIDBMock();
    stubIDB(idb.db);
  });

  it('is exported as a singleton', async () => {
    const { offlineStorage } = await import('@/lib/offline/offlineStorage');
    expect(offlineStorage).toBeDefined();
  });

  it('has get, getAll, set, setMany, delete, clear, clearAll methods', async () => {
    const { offlineStorage } = await import('@/lib/offline/offlineStorage');
    expect(typeof offlineStorage.get).toBe('function');
    expect(typeof offlineStorage.getAll).toBe('function');
    expect(typeof offlineStorage.set).toBe('function');
    expect(typeof offlineStorage.setMany).toBe('function');
    expect(typeof offlineStorage.delete).toBe('function');
    expect(typeof offlineStorage.clear).toBe('function');
    expect(typeof offlineStorage.clearAll).toBe('function');
    expect(typeof offlineStorage.getUnsynced).toBe('function');
    expect(typeof offlineStorage.markSynced).toBe('function');
  });
});

describe('OfflineStorage methods (via spies on internal db)', () => {
  let idb: ReturnType<typeof buildIDBMock>;

  beforeEach(() => {
    vi.clearAllMocks();
    idb = buildIDBMock();
    stubIDB(idb.db);
  });

  it('get returns null when item not found', async () => {
    const { offlineStorage } = await import('@/lib/offline/offlineStorage');
    // Spy on init to inject our db
    vi.spyOn(offlineStorage as any, 'init').mockResolvedValue(undefined);
    (offlineStorage as any).db = idb.db;

    const result = await offlineStorage.get('students', 'nonexistent');
    expect(result).toBeNull();
  });

  it('set stores item with updated_at and synced=false', async () => {
    const { offlineStorage } = await import('@/lib/offline/offlineStorage');
    vi.spyOn(offlineStorage as any, 'init').mockResolvedValue(undefined);
    (offlineStorage as any).db = idb.db;

    await offlineStorage.set('students', { id: 's1', name: 'Alice' } as any);

    // Unconditional: setInStore writes through the mocked transaction, so the
    // record MUST be there. An `if (stored)` guard here would let a silent
    // write failure pass as green.
    const stored = idb.stores.students?.get('s1');
    expect(stored).toBeDefined();
    expect(stored.id).toBe('s1');
    expect(stored.name).toBe('Alice');
    // synced=false is what marks the row for the sync queue; updated_at is the
    // conflict-resolution timestamp. Both are added by the storage layer.
    expect(stored.synced).toBe(false);
    expect(typeof stored.updated_at).toBe('string');
    expect(Number.isNaN(Date.parse(stored.updated_at))).toBe(false);
  });

  it('getAll returns array', async () => {
    const { offlineStorage } = await import('@/lib/offline/offlineStorage');
    vi.spyOn(offlineStorage as any, 'init').mockResolvedValue(undefined);
    (offlineStorage as any).db = idb.db;

    const results = await offlineStorage.getAll('students');
    expect(Array.isArray(results)).toBe(true);
  });

  it('clear does not throw', async () => {
    const { offlineStorage } = await import('@/lib/offline/offlineStorage');
    vi.spyOn(offlineStorage as any, 'init').mockResolvedValue(undefined);
    (offlineStorage as any).db = idb.db;

    await expect(offlineStorage.clear('grades')).resolves.toBeUndefined();
  });

  it('delete does not throw', async () => {
    const { offlineStorage } = await import('@/lib/offline/offlineStorage');
    vi.spyOn(offlineStorage as any, 'init').mockResolvedValue(undefined);
    (offlineStorage as any).db = idb.db;

    await expect(offlineStorage.delete('students', 's1')).resolves.toBeUndefined();
  });

  it('clearAll calls clear for all stores', async () => {
    const { offlineStorage } = await import('@/lib/offline/offlineStorage');
    vi.spyOn(offlineStorage as any, 'init').mockResolvedValue(undefined);
    (offlineStorage as any).db = idb.db;

    const clearSpy = vi.spyOn(offlineStorage, 'clear').mockResolvedValue(undefined);
    await offlineStorage.clearAll();
    expect(clearSpy).toHaveBeenCalledTimes(Object.keys(STORES).length);
    clearSpy.mockRestore();
  });

  it('getUnsynced returns array', async () => {
    const { offlineStorage } = await import('@/lib/offline/offlineStorage');
    vi.spyOn(offlineStorage as any, 'init').mockResolvedValue(undefined);
    (offlineStorage as any).db = idb.db;

    const results = await offlineStorage.getUnsynced('students');
    expect(Array.isArray(results)).toBe(true);
  });

  it('markSynced is a function', async () => {
    const { offlineStorage } = await import('@/lib/offline/offlineStorage');
    expect(typeof offlineStorage.markSynced).toBe('function');
  });

  it('setMany resolves for array of items', async () => {
    const { offlineStorage } = await import('@/lib/offline/offlineStorage');
    vi.spyOn(offlineStorage as any, 'init').mockResolvedValue(undefined);
    (offlineStorage as any).db = idb.db;

    const items = [
      { id: 'm1', name: 'Alice' },
      { id: 'm2', name: 'Bob' },
    ];
    await expect(offlineStorage.setMany('students', items as any)).resolves.toBeUndefined();
  });
});
