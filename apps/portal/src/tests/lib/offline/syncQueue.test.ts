/**
 * Tests for src/lib/offline/syncQueue.ts
 * queueOperation, getPendingOperations, processSyncQueue,
 * clearCompletedOperations, getSyncQueueStats, retryFailedOperations
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), warn: vi.fn(), error: vi.fn() },
}));

// Mock uuid — the package may not be installed in this project
vi.mock('uuid', () => ({
  v4: () => 'mock-uuid-abc',
}));

// ------------------------------------------------------------------ DB mock
const mockAdd = vi.fn();
const mockPut = vi.fn();
const mockDelete = vi.fn();
const mockGetAllFromIndex = vi.fn();
const mockTransaction = vi.fn();

vi.mock('@/lib/offline/indexedDB', () => ({
  getDB: vi.fn().mockResolvedValue({
    add: (...args: unknown[]) => mockAdd(...args),
    put: (...args: unknown[]) => mockPut(...args),
    delete: (...args: unknown[]) => mockDelete(...args),
    getAllFromIndex: (...args: unknown[]) => mockGetAllFromIndex(...args),
    transaction: (...args: unknown[]) => mockTransaction(...args),
  }),
}));

// Mock backendApi
const mockPost = vi.fn();
const mockPatch = vi.fn();
const mockBackendDelete = vi.fn();
vi.mock('@/lib/api/backendApi', () => ({
  backendApi: {
    post: (...args: unknown[]) => mockPost(...args),
    patch: (...args: unknown[]) => mockPatch(...args),
    delete: (...args: unknown[]) => mockBackendDelete(...args),
  },
}));

describe('SyncQueue', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGetAllFromIndex.mockResolvedValue([]);
    mockAdd.mockResolvedValue(undefined);
    mockPut.mockResolvedValue(undefined);
    mockDelete.mockResolvedValue(undefined);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('queueOperation', () => {
    it('adds an item with correct shape and returns its id', async () => {
      const { queueOperation } = await import('@/lib/offline/syncQueue');

      const id = await queueOperation('create', 'students', { name: 'Alice' });

      expect(id).toBe('mock-uuid-abc');
      expect(mockAdd).toHaveBeenCalledWith(
        'syncQueue',
        expect.objectContaining({
          id: 'mock-uuid-abc',
          operation: 'create',
          table: 'students',
          data: { name: 'Alice' },
          retryCount: 0,
          status: 'pending',
        })
      );
    });

    it('sets a timestamp on the queued item', async () => {
      const before = Date.now();
      const { queueOperation } = await import('@/lib/offline/syncQueue');
      await queueOperation('update', 'classes', { id: 'c1' });

      const call = mockAdd.mock.calls[0][1];
      expect(call.timestamp).toBeGreaterThanOrEqual(before);
    });

    it('supports delete operations', async () => {
      const { queueOperation } = await import('@/lib/offline/syncQueue');
      await queueOperation('delete', 'records', { id: 'r1' });

      expect(mockAdd).toHaveBeenCalledWith(
        'syncQueue',
        expect.objectContaining({ operation: 'delete', table: 'records' })
      );
    });
  });

  describe('getPendingOperations', () => {
    it('returns empty array when no pending operations', async () => {
      mockGetAllFromIndex.mockResolvedValue([]);
      const { getPendingOperations } = await import('@/lib/offline/syncQueue');

      const result = await getPendingOperations();
      expect(result).toEqual([]);
    });

    it('returns operations sorted by timestamp (oldest first)', async () => {
      const now = Date.now();
      const items = [
        { id: '3', timestamp: now + 1000, status: 'pending' },
        { id: '1', timestamp: now - 1000, status: 'pending' },
        { id: '2', timestamp: now, status: 'pending' },
      ];
      mockGetAllFromIndex.mockResolvedValue(items);

      const { getPendingOperations } = await import('@/lib/offline/syncQueue');
      const result = await getPendingOperations();

      expect(result[0].id).toBe('1');
      expect(result[1].id).toBe('2');
      expect(result[2].id).toBe('3');
    });

    it('queries by "pending" status', async () => {
      const { getPendingOperations } = await import('@/lib/offline/syncQueue');
      await getPendingOperations();

      expect(mockGetAllFromIndex).toHaveBeenCalledWith('syncQueue', 'by-status', 'pending');
    });
  });

  describe('processSyncQueue', () => {
    it('returns zero counts when queue is empty', async () => {
      mockGetAllFromIndex.mockResolvedValue([]);
      const { processSyncQueue } = await import('@/lib/offline/syncQueue');

      const result = await processSyncQueue();
      expect(result).toEqual({ processed: 0, failed: 0, errors: [] });
    });

    it('increments processed count on success', async () => {
      const items = [
        { id: 'i1', operation: 'create', table: 'students', data: {}, retryCount: 0, status: 'pending', timestamp: 1 },
        { id: 'i2', operation: 'update', table: 'classes', data: { id: 'c1' }, retryCount: 0, status: 'pending', timestamp: 2 },
      ];
      mockGetAllFromIndex.mockResolvedValue(items);
      mockPost.mockResolvedValue({ data: {} });

      const { processSyncQueue } = await import('@/lib/offline/syncQueue');
      const result = await processSyncQueue();

      expect(result.processed).toBe(2);
      expect(result.failed).toBe(0);
    });

    it('marks items as completed on success', async () => {
      const item = { id: 'i1', operation: 'create', table: 'students', data: {}, retryCount: 0, status: 'pending', timestamp: 1 };
      mockGetAllFromIndex.mockResolvedValue([item]);
      mockPost.mockResolvedValue({ data: {} });

      const { processSyncQueue } = await import('@/lib/offline/syncQueue');
      await processSyncQueue();

      expect(mockPut).toHaveBeenCalledWith(
        'syncQueue',
        expect.objectContaining({ id: 'i1', status: 'completed' })
      );
    });

    it('increments failed count on error', async () => {
      const item = { id: 'i2', operation: 'create', table: 'students', data: {}, retryCount: 0, status: 'pending', timestamp: 1 };
      mockGetAllFromIndex.mockResolvedValue([item]);
      mockPost.mockRejectedValue(new Error('connection refused'));

      const { processSyncQueue } = await import('@/lib/offline/syncQueue');
      const result = await processSyncQueue();

      expect(result.failed).toBe(1);
      expect(result.errors[0].itemId).toBe('i2');
      expect(result.errors[0].error).toContain('connection refused');
    });

    it('resets to pending when retryCount < maxRetries (3)', async () => {
      const item = { id: 'i3', operation: 'create', table: 'students', data: {}, retryCount: 1, status: 'pending', timestamp: 1 };
      mockGetAllFromIndex.mockResolvedValue([item]);
      mockPost.mockRejectedValue(new Error('timeout'));

      const { processSyncQueue } = await import('@/lib/offline/syncQueue');
      await processSyncQueue();

      expect(mockPut).toHaveBeenCalledWith(
        'syncQueue',
        expect.objectContaining({ status: 'pending', retryCount: 2 })
      );
    });

    it('marks as failed when retryCount reaches maxRetries', async () => {
      const item = { id: 'i4', operation: 'create', table: 'students', data: {}, retryCount: 2, status: 'pending', timestamp: 1 };
      mockGetAllFromIndex.mockResolvedValue([item]);
      mockPost.mockRejectedValue(new Error('permanent error'));

      const { processSyncQueue } = await import('@/lib/offline/syncQueue');
      await processSyncQueue();

      expect(mockPut).toHaveBeenCalledWith(
        'syncQueue',
        expect.objectContaining({ status: 'failed', retryCount: 3 })
      );
    });

    it('creates through the validated per-table sync route without a legacy envelope', async () => {
      const item = { id: 'i5', operation: 'create', table: 'attendance_records', data: { id: 'r1' }, retryCount: 0, status: 'pending', timestamp: 1 };
      mockGetAllFromIndex.mockResolvedValue([item]);
      mockPost.mockResolvedValue({ data: {} });

      const { processSyncQueue } = await import('@/lib/offline/syncQueue');
      await processSyncQueue();

      expect(mockPost).toHaveBeenCalledWith('/sync/attendance_records', { id: 'r1' });
    });

    it('updates through the writable record route', async () => {
      const item = { id: 'i6', operation: 'update', table: 'grades', data: { id: 'grade-1', marks_obtained: 70 }, retryCount: 0, status: 'pending', timestamp: 1 };
      mockGetAllFromIndex.mockResolvedValue([item]);
      mockPatch.mockResolvedValue({ data: {} });

      const { processSyncQueue } = await import('@/lib/offline/syncQueue');
      await processSyncQueue();

      expect(mockPatch).toHaveBeenCalledWith('/sync/record/grades/grade-1', item.data);
    });

    it('deletes through the writable record route and requires a record id', async () => {
      const item = { id: 'i7', operation: 'delete', table: 'clinic_visits', data: { id: 'visit-1' }, retryCount: 0, status: 'pending', timestamp: 1 };
      mockGetAllFromIndex.mockResolvedValue([item]);
      mockBackendDelete.mockResolvedValue({ data: {} });

      const { processSyncQueue } = await import('@/lib/offline/syncQueue');
      await processSyncQueue();

      expect(mockBackendDelete).toHaveBeenCalledWith('/sync/record/clinic_visits/visit-1');
    });

    it('retains an update with no record id for retry instead of posting it to a fake route', async () => {
      const item = { id: 'i8', operation: 'update', table: 'grades', data: {}, retryCount: 0, status: 'pending', timestamp: 1 };
      mockGetAllFromIndex.mockResolvedValue([item]);

      const { processSyncQueue } = await import('@/lib/offline/syncQueue');
      const result = await processSyncQueue();

      expect(result.failed).toBe(1);
      expect(mockPut).toHaveBeenCalledWith(
        'syncQueue',
        expect.objectContaining({ id: 'i8', status: 'pending', retryCount: 1 }),
      );
      expect(mockPost).not.toHaveBeenCalled();
      expect(mockPatch).not.toHaveBeenCalled();
    });
  });

  describe('clearCompletedOperations', () => {
    it('returns the number of deleted items', async () => {
      const completed = [{ id: 'c1' }, { id: 'c2' }, { id: 'c3' }];
      mockGetAllFromIndex.mockResolvedValue(completed);

      const doneMock = vi.fn().mockResolvedValue(undefined);
      const storeMock = { delete: vi.fn().mockResolvedValue(undefined) };
      mockTransaction.mockReturnValue({ store: storeMock, done: doneMock });

      const { clearCompletedOperations } = await import('@/lib/offline/syncQueue');
      const count = await clearCompletedOperations();

      expect(count).toBe(3);
    });

    it('returns 0 when no completed operations exist', async () => {
      mockGetAllFromIndex.mockResolvedValue([]);
      const doneMock = vi.fn().mockResolvedValue(undefined);
      const storeMock = { delete: vi.fn().mockResolvedValue(undefined) };
      mockTransaction.mockReturnValue({ store: storeMock, done: doneMock });

      const { clearCompletedOperations } = await import('@/lib/offline/syncQueue');
      const count = await clearCompletedOperations();

      expect(count).toBe(0);
    });
  });

  describe('getSyncQueueStats', () => {
    it('returns correct counts for each status', async () => {
      mockGetAllFromIndex
        .mockResolvedValueOnce([{ id: '1' }, { id: '2' }])  // pending
        .mockResolvedValueOnce([{ id: '3' }])                // syncing
        .mockResolvedValueOnce([{ id: '4' }, { id: '5' }])  // completed
        .mockResolvedValueOnce([{ id: '6' }]);               // failed

      const { getSyncQueueStats } = await import('@/lib/offline/syncQueue');
      const stats = await getSyncQueueStats();

      expect(stats).toEqual({
        pending: 2,
        syncing: 1,
        completed: 2,
        failed: 1,
        total: 6,
      });
    });

    it('returns all zeros on empty queue', async () => {
      mockGetAllFromIndex.mockResolvedValue([]);

      const { getSyncQueueStats } = await import('@/lib/offline/syncQueue');
      const stats = await getSyncQueueStats();

      expect(stats.total).toBe(0);
      expect(stats.pending).toBe(0);
    });
  });

  describe('retryFailedOperations', () => {
    it('resets failed items to pending with retryCount 0', async () => {
      const failed = [
        { id: 'f1', status: 'failed', retryCount: 3, error: 'timeout' },
        { id: 'f2', status: 'failed', retryCount: 5, error: 'server error' },
      ];
      mockGetAllFromIndex.mockResolvedValue(failed);

      const doneMock = vi.fn().mockResolvedValue(undefined);
      const storePutMock = vi.fn().mockResolvedValue(undefined);
      mockTransaction.mockReturnValue({ store: { put: storePutMock }, done: doneMock });

      const { retryFailedOperations } = await import('@/lib/offline/syncQueue');
      await retryFailedOperations();

      expect(storePutMock).toHaveBeenCalledWith(
        expect.objectContaining({ id: 'f1', status: 'pending', retryCount: 0, error: undefined })
      );
      expect(storePutMock).toHaveBeenCalledWith(
        expect.objectContaining({ id: 'f2', status: 'pending', retryCount: 0, error: undefined })
      );
    });
  });
});
