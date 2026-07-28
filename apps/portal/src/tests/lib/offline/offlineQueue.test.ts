/**
 * Tests for src/lib/offline/offlineQueue.ts
 * OfflineQueueManager — addOperation, getPendingOperations, updateOperationStatus,
 * removeOperation, clearAll, getPendingCount, getOperationsByStatus
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), warn: vi.fn(), error: vi.fn() },
}));

// ------------------------------------------------------------------ IDB mock
function buildIDBMock() {
  const store = new Map<string, any>();

  function makeReq<T>(result: T): any {
    const req: any = { result, error: null, onsuccess: null, onerror: null };
    setTimeout(() => req.onsuccess?.(), 0);
    return req;
  }

  function makeErrReq(error: Error): any {
    const req: any = { result: undefined, error, onsuccess: null, onerror: null };
    setTimeout(() => req.onerror?.(), 0);
    return req;
  }

  const mockStore = {
    add: vi.fn((item: any) => { store.set(item.id, item); return makeReq(item.id); }),
    put: vi.fn((item: any) => { store.set(item.id, item); return makeReq(item.id); }),
    get: vi.fn((id: string) => makeReq(store.get(id))),
    getAll: vi.fn(() => makeReq(Array.from(store.values()))),
    delete: vi.fn((id: string) => { store.delete(id); return makeReq(undefined); }),
    clear: vi.fn(() => { store.clear(); return makeReq(undefined); }),
    index: vi.fn((_name: string) => ({
      getAll: vi.fn((val?: string) => {
        const items = Array.from(store.values());
        const filtered = val !== undefined ? items.filter((i: any) => i.status === val || i.table === val) : items;
        return makeReq(filtered);
      }),
    })),
    createIndex: vi.fn(),
  };

  const db: any = {
    transaction: vi.fn((_stores: string[], _mode: string) => ({
      objectStore: vi.fn(() => mockStore),
    })),
    objectStoreNames: { contains: vi.fn().mockReturnValue(false) },
    createObjectStore: vi.fn(() => mockStore),
  };

  return { db, store, mockStore };
}

// Stub indexedDB.open
function stubIndexedDB(db: any) {
  const openReq: any = {
    result: db,
    error: null,
    onsuccess: null,
    onerror: null,
    onupgradeneeded: null,
  };

  vi.stubGlobal('indexedDB', {
    open: vi.fn().mockReturnValue({
      get result() { return db; },
      get error() { return null; },
      set onsuccess(fn: any) { setTimeout(() => fn?.({ target: { result: db } }), 0); },
      set onerror(_fn: any) {},
      set onupgradeneeded(_fn: any) {},
    }),
  });
}

describe('OfflineQueueManager', () => {
  let idb: ReturnType<typeof buildIDBMock>;

  beforeEach(async () => {
    vi.clearAllMocks();
    idb = buildIDBMock();
    stubIndexedDB(idb.db);

    // Force re-initialization by reimporting with cleared module cache
    // (Vitest caches modules; we just clear the instance via the mock)
  });

  // We test by importing the singleton and spying/mocking its internal db
  it('offlineQueue is exported as a singleton', async () => {
    const { offlineQueue } = await import('@/lib/offline/offlineQueue');
    expect(offlineQueue).toBeDefined();
  });

  it('addOperation returns a string id', async () => {
    const { offlineQueue } = await import('@/lib/offline/offlineQueue');
    // Mock the init to return our mock db
    vi.spyOn(offlineQueue as any, 'init').mockResolvedValue(idb.db);

    const id = await offlineQueue.addOperation({
      type: 'create',
      table: 'students',
      data: { name: 'Alice' },
    });

    expect(typeof id).toBe('string');
    expect(id.length).toBeGreaterThan(0);
  });

  it('getPendingOperations returns array', async () => {
    const { offlineQueue } = await import('@/lib/offline/offlineQueue');
    vi.spyOn(offlineQueue as any, 'init').mockResolvedValue(idb.db);

    const ops = await offlineQueue.getPendingOperations();
    expect(Array.isArray(ops)).toBe(true);
  });

  it('getOperationsByStatus returns array', async () => {
    const { offlineQueue } = await import('@/lib/offline/offlineQueue');
    vi.spyOn(offlineQueue as any, 'init').mockResolvedValue(idb.db);

    const ops = await offlineQueue.getOperationsByStatus('pending');
    expect(Array.isArray(ops)).toBe(true);
  });

  it('getAllOperations returns array', async () => {
    const { offlineQueue } = await import('@/lib/offline/offlineQueue');
    vi.spyOn(offlineQueue as any, 'init').mockResolvedValue(idb.db);

    const ops = await offlineQueue.getAllOperations();
    expect(Array.isArray(ops)).toBe(true);
  });

  it('removeOperation resolves without throwing', async () => {
    const { offlineQueue } = await import('@/lib/offline/offlineQueue');
    vi.spyOn(offlineQueue as any, 'init').mockResolvedValue(idb.db);

    await expect(offlineQueue.removeOperation('op-1')).resolves.toBeUndefined();
  });

  it('removeOperations is a function', async () => {
    const { offlineQueue } = await import('@/lib/offline/offlineQueue');
    expect(typeof offlineQueue.removeOperations).toBe('function');
  });

  it('clearAll without tenantId clears store', async () => {
    const { offlineQueue } = await import('@/lib/offline/offlineQueue');
    vi.spyOn(offlineQueue as any, 'init').mockResolvedValue(idb.db);

    await expect(offlineQueue.clearAll()).resolves.toBeUndefined();
  });

  it('getPendingCount returns a number', async () => {
    const { offlineQueue } = await import('@/lib/offline/offlineQueue');
    vi.spyOn(offlineQueue as any, 'init').mockResolvedValue(idb.db);

    const count = await offlineQueue.getPendingCount();
    expect(typeof count).toBe('number');
  });

  it('getCountByStatus returns a number', async () => {
    const { offlineQueue } = await import('@/lib/offline/offlineQueue');
    vi.spyOn(offlineQueue as any, 'init').mockResolvedValue(idb.db);

    const count = await offlineQueue.getCountByStatus('failed');
    expect(typeof count).toBe('number');
  });

  it('updateOperationStatus rejects for non-existent id', async () => {
    const { offlineQueue } = await import('@/lib/offline/offlineQueue');
    vi.spyOn(offlineQueue as any, 'init').mockResolvedValue(idb.db);

    await expect(
      offlineQueue.updateOperationStatus('nonexistent-id', 'syncing')
    ).rejects.toThrow();
  });

  it('persists a syncing lease and clears it when the operation leaves syncing', async () => {
    const { offlineQueue } = await import('@/lib/offline/offlineQueue');
    vi.spyOn(offlineQueue as any, 'init').mockResolvedValue(idb.db);
    const now = vi.spyOn(Date, 'now').mockReturnValue(123_456);
    idb.store.set('op-lease', {
      id: 'op-lease',
      type: 'update',
      table: 'students',
      data: { id: 'student-1' },
      timestamp: 1,
      retries: 0,
      status: 'pending',
    });

    await offlineQueue.updateOperationStatus('op-lease', 'syncing');
    expect(idb.store.get('op-lease')).toMatchObject({
      status: 'syncing',
      retries: 1,
      syncStartedAt: 123_456,
    });

    await offlineQueue.updateOperationStatus('op-lease', 'pending');
    expect(idb.store.get('op-lease').syncStartedAt).toBeUndefined();
    now.mockRestore();
  });

  it('updateOperation read-modify-writes the record, merging the patch', async () => {
    const { offlineQueue } = await import('@/lib/offline/offlineQueue');
    vi.spyOn(offlineQueue as any, 'init').mockResolvedValue(idb.db);

    // Seed an existing operation directly in the mock store.
    idb.store.set('op-rmw', {
      id: 'op-rmw',
      type: 'update',
      table: 'students',
      data: { id: 'rec1', name: 'Old' },
      timestamp: 1,
      retries: 0,
      status: 'conflicted',
    });

    await expect(
      offlineQueue.updateOperation('op-rmw', { data: { id: 'rec1', name: 'Resolved' } })
    ).resolves.toBeUndefined();

    const stored = idb.store.get('op-rmw');
    expect(stored.data).toEqual({ id: 'rec1', name: 'Resolved' });
    // Untouched fields are preserved.
    expect(stored.table).toBe('students');
    expect(stored.status).toBe('conflicted');
  });

  it('updateOperation cannot change the primary key', async () => {
    const { offlineQueue } = await import('@/lib/offline/offlineQueue');
    vi.spyOn(offlineQueue as any, 'init').mockResolvedValue(idb.db);

    idb.store.set('op-key', {
      id: 'op-key',
      type: 'update',
      table: 'grades',
      data: { id: 'g1' },
      timestamp: 1,
      retries: 0,
      status: 'pending',
    });

    await offlineQueue.updateOperation('op-key', { id: 'hacked' } as any);

    expect(idb.store.get('op-key').id).toBe('op-key');
    expect(idb.store.get('hacked')).toBeUndefined();
  });

  it('updateOperation rejects for non-existent id', async () => {
    const { offlineQueue } = await import('@/lib/offline/offlineQueue');
    vi.spyOn(offlineQueue as any, 'init').mockResolvedValue(idb.db);

    await expect(
      offlineQueue.updateOperation('nope', { data: {} })
    ).rejects.toThrow();
  });
});

// ------------------------------------------------------------------ QueuedOperation shape
describe('QueuedOperation type', () => {
  it('operation added via addOperation has correct shape', async () => {
    const { offlineQueue } = await import('@/lib/offline/offlineQueue');
    const idb2 = buildIDBMock();
    vi.spyOn(offlineQueue as any, 'init').mockResolvedValue(idb2.db);

    const id = await offlineQueue.addOperation({
      type: 'update',
      table: 'grades',
      data: { id: 'g1', score: 95 },
      metadata: { tenant_id: 't1', user_id: 'u1' },
    });

    // id format: timestamp-randomStr
    expect(id).toMatch(/^\d+-[a-z0-9]+$/);
  });
});
