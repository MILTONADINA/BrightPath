/**
 * Extended tests for offlineStorage.ts
 *
 * Tests the OfflineStorage class with IndexedDB mock:
 * init, get, getAll, set, setMany, delete, clear, clearAll, getUnsynced, markSynced
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';

// Mock production logger
vi.mock('@/lib/production-logger', () => ({
  prodConsole: { error: vi.fn(), warn: vi.fn(), log: vi.fn() },
}));

// Create a proper IDB mock
function createMockIDB() {
  const stores: Record<string, Map<string, any>> = {};

  const createMockStore = (name: string) => {
    if (!stores[name]) stores[name] = new Map();
    const store = stores[name];

    const indexes: Record<string, { keyPath: string }> = {
      tenant_id: { keyPath: 'tenant_id' },
      updated_at: { keyPath: 'updated_at' },
      synced: { keyPath: 'synced' },
    };

    return {
      get: (key: string) => {
        const req = { result: store.get(key), onsuccess: null as any, onerror: null as any, error: null };
        setTimeout(() => req.onsuccess?.(), 0);
        return req;
      },
      getAll: () => {
        const req = { result: Array.from(store.values()), onsuccess: null as any, onerror: null as any, error: null };
        setTimeout(() => req.onsuccess?.(), 0);
        return req;
      },
      put: (value: any) => {
        store.set(value.id, value);
        const req = { onsuccess: null as any, onerror: null as any, error: null };
        setTimeout(() => req.onsuccess?.(), 0);
        return req;
      },
      delete: (key: string) => {
        store.delete(key);
        const req = { onsuccess: null as any, onerror: null as any, error: null };
        setTimeout(() => req.onsuccess?.(), 0);
        return req;
      },
      clear: () => {
        store.clear();
        const req = { onsuccess: null as any, onerror: null as any, error: null };
        setTimeout(() => req.onsuccess?.(), 0);
        return req;
      },
      index: (indexName: string) => ({
        getAll: (value?: any) => {
          const keyPath = indexes[indexName]?.keyPath;
          let results: any[];
          if (value !== undefined && keyPath) {
            results = Array.from(store.values()).filter(item => item[keyPath] === value);
          } else {
            results = Array.from(store.values());
          }
          const req = { result: results, onsuccess: null as any, onerror: null as any, error: null };
          setTimeout(() => req.onsuccess?.(), 0);
          return req;
        },
      }),
      createIndex: vi.fn(),
    };
  };

  const objectStoreNames = { contains: (name: string) => !!stores[name] };

  const mockDB = {
    transaction: (storeNames: string[], _mode?: string) => ({
      objectStore: (name: string) => createMockStore(name),
    }),
    objectStoreNames,
    createObjectStore: (name: string, _options: any) => {
      stores[name] = new Map();
      return createMockStore(name);
    },
  };

  return { mockDB, stores };
}

describe('OfflineStorage', () => {
  let offlineStorage: any;

  beforeEach(async () => {
    vi.resetModules();

    const { mockDB } = createMockIDB();

    // Mock indexedDB.open
    const mockRequest = {
      result: mockDB,
      onsuccess: null as any,
      onerror: null as any,
      onupgradeneeded: null as any,
      error: null,
    };

    vi.stubGlobal('indexedDB', {
      open: vi.fn(() => {
        setTimeout(() => {
          if (mockRequest.onupgradeneeded) {
            mockRequest.onupgradeneeded({ target: mockRequest } as any);
          }
          if (mockRequest.onsuccess) {
            mockRequest.onsuccess();
          }
        }, 0);
        return mockRequest;
      }),
    });

    const mod = await import('@/lib/offline/offlineStorage');
    offlineStorage = mod.offlineStorage;
    // Reset internal state
    (offlineStorage as any).db = null;
    (offlineStorage as any).initPromise = null;
  });

  it('should initialize IndexedDB', async () => {
    await offlineStorage.init();
    expect(indexedDB.open).toHaveBeenCalled();
  });

  it('should not re-initialize if already initialized', async () => {
    await offlineStorage.init();
    await offlineStorage.init();
    // open should only be called once
    expect(indexedDB.open).toHaveBeenCalledTimes(1);
  });

  it('should set and get a value', async () => {
    await offlineStorage.init();
    await offlineStorage.set('students', { id: 's1', name: 'John', tenant_id: 't1' });
    const result = await offlineStorage.get('students', 's1');
    expect(result).toBeDefined();
    expect(result.id).toBe('s1');
  });

  it('should return null for missing key', async () => {
    await offlineStorage.init();
    const result = await offlineStorage.get('students', 'nonexistent');
    expect(result).toBeNull();
  });

  it('should getAll values from store', async () => {
    await offlineStorage.init();
    await offlineStorage.set('students', { id: 's1', name: 'John', tenant_id: 't1' });
    await offlineStorage.set('students', { id: 's2', name: 'Jane', tenant_id: 't1' });
    const result = await offlineStorage.getAll('students');
    expect(result).toHaveLength(2);
  });

  it('should getAll with tenant filter', async () => {
    await offlineStorage.init();
    await offlineStorage.set('students', { id: 's1', name: 'John', tenant_id: 't1' });
    await offlineStorage.set('students', { id: 's2', name: 'Jane', tenant_id: 't2' });
    const result = await offlineStorage.getAll('students', 't1');
    expect(result).toHaveLength(1);
  });

  it('should setMany values', async () => {
    await offlineStorage.init();
    await offlineStorage.setMany('grades', [
      { id: 'g1', score: 85, tenant_id: 't1' },
      { id: 'g2', score: 90, tenant_id: 't1' },
    ]);
    const result = await offlineStorage.getAll('grades');
    expect(result).toHaveLength(2);
  });

  it('should delete a value', async () => {
    await offlineStorage.init();
    await offlineStorage.set('students', { id: 's1', name: 'John' });
    await offlineStorage.delete('students', 's1');
    const result = await offlineStorage.get('students', 's1');
    expect(result).toBeNull();
  });

  it('should clear a store', async () => {
    await offlineStorage.init();
    await offlineStorage.set('students', { id: 's1', name: 'John' });
    await offlineStorage.clear('students');
    const result = await offlineStorage.getAll('students');
    expect(result).toHaveLength(0);
  });

  it('should clearAll stores', async () => {
    await offlineStorage.init();
    await offlineStorage.set('students', { id: 's1', name: 'John' });
    await offlineStorage.set('grades', { id: 'g1', score: 85 });
    await offlineStorage.clearAll();
    const students = await offlineStorage.getAll('students');
    const grades = await offlineStorage.getAll('grades');
    expect(students).toHaveLength(0);
    expect(grades).toHaveLength(0);
  });

  it('should get unsynced items', async () => {
    await offlineStorage.init();
    await offlineStorage.set('students', { id: 's1', name: 'John' });
    // After set, synced=false by default
    const unsynced = await offlineStorage.getUnsynced('students');
    expect(unsynced).toHaveLength(1);
  });

  it('should mark items as synced', async () => {
    await offlineStorage.init();
    await offlineStorage.set('students', { id: 's1', name: 'John' });
    await offlineStorage.markSynced('students', ['s1']);
    const item = await offlineStorage.get('students', 's1');
    expect(item.synced).toBe(true);
    expect(item.synced_at).toBeDefined();
  });

  it('should handle markSynced for missing items', async () => {
    await offlineStorage.init();
    // Should not throw
    await offlineStorage.markSynced('students', ['nonexistent']);
  });

  it('should export STORES constant', async () => {
    const { STORES } = await import('@/lib/offline/offlineStorage');
    expect(STORES.STUDENTS).toBe('students');
    expect(STORES.GRADES).toBe('grades');
    expect(STORES.ATTENDANCE).toBe('attendance');
    expect(STORES.INVOICES).toBe('invoices');
    expect(STORES.COURSES).toBe('courses');
    expect(STORES.CLASSES).toBe('classes');
    expect(STORES.TEACHERS).toBe('teachers');
    expect(STORES.METADATA).toBe('metadata');
  });
});
