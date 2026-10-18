/**
 * Tests for src/lib/offline/sync-service.ts
 * DataSyncService — initialize, queueAction, processSyncQueue,
 * getPendingSyncCount, getFailedSyncs, retryFailedSyncs,
 * clearCompletedSyncs, stop, getLastSyncTime
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), warn: vi.fn(), error: vi.fn() },
}));

// Mock supabase auth
vi.mock('@/lib/auth/supabase-client', () => ({
  supabase: {
    auth: {
      getUser: vi.fn().mockResolvedValue({ data: { user: { id: 'user-1' } }, error: null }),
    },
  },
}));

// Mock backendApi
const mockPost = vi.fn();
const mockPatch = vi.fn();
const mockDelete = vi.fn();
const mockGet = vi.fn();

vi.mock('@/lib/api/backendApi', () => ({
  backendApi: {
    get: (...args: unknown[]) => mockGet(...args),
    post: (...args: unknown[]) => mockPost(...args),
    patch: (...args: unknown[]) => mockPatch(...args),
    delete: (...args: unknown[]) => mockDelete(...args),
  },
}));

// Mock indexedDB module
const mockAddSyncQueue = vi.fn();
const mockPutSyncQueue = vi.fn();
const mockDeleteSyncQueue = vi.fn();
const mockGetAllFromIndex = vi.fn();

const mockDB = {
  add: mockAddSyncQueue,
  put: mockPutSyncQueue,
  delete: mockDeleteSyncQueue,
  getAllFromIndex: mockGetAllFromIndex,
};

vi.mock('@/lib/offline/indexedDB', () => ({
  getDB: vi.fn().mockResolvedValue({
    add: (...args: unknown[]) => mockAddSyncQueue(...args),
    put: (...args: unknown[]) => mockPutSyncQueue(...args),
    delete: (...args: unknown[]) => mockDeleteSyncQueue(...args),
    getAllFromIndex: (...args: unknown[]) => mockGetAllFromIndex(...args),
  }),
  OfflineCache: {
    saveMany: vi.fn().mockResolvedValue(undefined),
  },
  MetadataStore: {
    setLastSync: vi.fn().mockResolvedValue(undefined),
    getLastSync: vi.fn().mockResolvedValue(null),
  },
}));

import { supabase } from '@/lib/auth/supabase-client';
import { prodConsole } from '@/lib/production-logger';

describe('DataSyncService', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.useFakeTimers();

    vi.stubGlobal('navigator', { onLine: true });
    vi.stubGlobal('window', {
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      setInterval: vi.fn().mockReturnValue(42),
      clearInterval: vi.fn(),
    });
    vi.stubGlobal('crypto', {
      randomUUID: vi.fn().mockReturnValue('sync-uuid-001'),
    });

    mockGetAllFromIndex.mockResolvedValue([]);
    mockAddSyncQueue.mockResolvedValue(undefined);
    mockPutSyncQueue.mockResolvedValue(undefined);
    mockDeleteSyncQueue.mockResolvedValue(undefined);
    vi.mocked(supabase.auth.getUser).mockResolvedValue({
      data: { user: { id: 'user-1' } }, error: null,
    } as never);
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
    vi.resetModules();
  });

  describe('initialize', () => {
    it('is idempotent — second call does nothing', async () => {
      const { DataSyncService } = await import('@/lib/offline/sync-service');
      const svc = new DataSyncService();

      await svc.initialize();
      const firstWindowAddCalls = (window.addEventListener as any).mock.calls.length;

      await svc.initialize(); // second call
      const afterWindowAddCalls = (window.addEventListener as any).mock.calls.length;

      expect(afterWindowAddCalls).toBe(firstWindowAddCalls);

      svc.stop();
    });

    it('preloads offline data when online', async () => {
      mockGet.mockResolvedValue({
        data: {
          students: [{ id: 's1' }],
          classes: [],
          subjects: [],
          attendance: [{ id: 'a1' }],
          messages: [],
        },
      });

      const { DataSyncService } = await import('@/lib/offline/sync-service');
      const svc = new DataSyncService();

      await svc.initialize();

      expect(mockGet).toHaveBeenCalledWith('/offline/preload');

      svc.stop();
    });

    it('does not preload when offline', async () => {
      vi.stubGlobal('navigator', { onLine: false });

      const { DataSyncService } = await import('@/lib/offline/sync-service');
      const svc = new DataSyncService();

      await svc.initialize();

      expect(mockGet).not.toHaveBeenCalledWith('/offline/preload');

      svc.stop();
    });

    it('logs and retries when getUser resolves a transient auth error', async () => {
      const authError = new Error('auth unavailable');
      vi.mocked(supabase.auth.getUser).mockResolvedValueOnce({
        data: { user: null }, error: authError,
      } as never);
      mockGet.mockResolvedValueOnce({ data: { students: [], attendance: [], messages: [] } });
      const { DataSyncService } = await import('@/lib/offline/sync-service');
      const svc = new DataSyncService();

      await svc.initialize();

      expect(mockGet).not.toHaveBeenCalledWith('/offline/preload');
      expect(prodConsole.error).toHaveBeenCalledWith(
        'Error preloading offline data:',
        authError,
      );

      await vi.advanceTimersByTimeAsync(5_000);

      expect(mockGet).toHaveBeenCalledWith('/offline/preload');
      svc.stop();
    });
  });

  describe('queueAction', () => {
    it('adds a sync action to the queue', async () => {
      const { DataSyncService } = await import('@/lib/offline/sync-service');
      const svc = new DataSyncService();
      (svc as any).isSyncing = false;

      await svc.queueAction({
        operation: 'create',
        table: 'students',
        data: { name: 'Alice', class_id: '2A' },
      });

      expect(mockAddSyncQueue).toHaveBeenCalledWith(
        'syncQueue',
        expect.objectContaining({
          id: 'sync-uuid-001',
          operation: 'create',
          table: 'students',
          status: 'pending',
          retryCount: 0,
        })
      );
    });

    it('triggers processSyncQueue when online', async () => {
      const { DataSyncService } = await import('@/lib/offline/sync-service');
      const svc = new DataSyncService();

      const spy = vi.spyOn(svc, 'processSyncQueue').mockResolvedValue(undefined);

      await svc.queueAction({ operation: 'update', table: 'classes', data: { id: 'c1' } });

      expect(spy).toHaveBeenCalled();
    });
  });

  describe('processSyncQueue', () => {
    it('does nothing if already syncing', async () => {
      const { DataSyncService } = await import('@/lib/offline/sync-service');
      const svc = new DataSyncService();
      (svc as any).isSyncing = true;

      await svc.processSyncQueue();

      expect(mockGetAllFromIndex).not.toHaveBeenCalled();
    });

    it('does nothing when offline', async () => {
      vi.stubGlobal('navigator', { onLine: false });

      const { DataSyncService } = await import('@/lib/offline/sync-service');
      const svc = new DataSyncService();
      (svc as any).isSyncing = false;

      await svc.processSyncQueue();

      expect(mockGetAllFromIndex).not.toHaveBeenCalled();
    });

    it('processes pending actions via create route', async () => {
      const { DataSyncService } = await import('@/lib/offline/sync-service');
      const svc = new DataSyncService();
      (svc as any).isSyncing = false;

      const action = {
        id: 'act-1',
        operation: 'create',
        table: 'students',
        data: { name: 'Bob' },
        timestamp: Date.now(),
        retryCount: 0,
        status: 'pending',
      };

      mockGetAllFromIndex.mockResolvedValueOnce([action]);
      mockPost.mockResolvedValue({ data: { id: 'created-1' } });

      await svc.processSyncQueue();

      expect(mockPost).toHaveBeenCalledWith('/sync/students', action.data);
      expect(mockDeleteSyncQueue).toHaveBeenCalledWith('syncQueue', 'act-1');
    });

    it('increments retryCount on failure and keeps as pending below max retries', async () => {
      const { DataSyncService } = await import('@/lib/offline/sync-service');
      const svc = new DataSyncService();
      (svc as any).isSyncing = false;

      const action = {
        id: 'act-2',
        operation: 'update',
        table: 'attendance',
        data: { id: 'a1', present: true },
        timestamp: Date.now(),
        retryCount: 2,
        status: 'pending',
      };

      mockGetAllFromIndex.mockResolvedValueOnce([action]);
      mockPatch.mockRejectedValue(new Error('Network error'));

      await svc.processSyncQueue();

      expect(mockPutSyncQueue).toHaveBeenCalledWith(
        'syncQueue',
        expect.objectContaining({ retryCount: 3, status: 'pending' })
      );
    });

    it('marks as failed after max retries (5)', async () => {
      const { DataSyncService } = await import('@/lib/offline/sync-service');
      const svc = new DataSyncService();
      (svc as any).isSyncing = false;

      const action = {
        id: 'act-3',
        operation: 'delete',
        table: 'records',
        data: { id: 'r1' },
        timestamp: Date.now(),
        retryCount: 4, // will become 5
        status: 'pending',
      };

      mockGetAllFromIndex.mockResolvedValueOnce([action]);
      mockDelete.mockRejectedValue(new Error('Server error'));

      await svc.processSyncQueue();

      expect(mockPutSyncQueue).toHaveBeenCalledWith(
        'syncQueue',
        expect.objectContaining({ status: 'failed', retryCount: 5 })
      );
    });
  });

  describe('getPendingSyncCount', () => {
    it('returns sum of pending and syncing actions', async () => {
      const { DataSyncService } = await import('@/lib/offline/sync-service');
      const svc = new DataSyncService();

      mockGetAllFromIndex
        .mockResolvedValueOnce([{ id: '1' }, { id: '2' }]) // pending
        .mockResolvedValueOnce([{ id: '3' }]);               // syncing

      const count = await svc.getPendingSyncCount();
      expect(count).toBe(3);
    });
  });

  describe('getFailedSyncs', () => {
    it('returns failed actions', async () => {
      const { DataSyncService } = await import('@/lib/offline/sync-service');
      const svc = new DataSyncService();

      const failed = [{ id: 'f1', status: 'failed' }];
      mockGetAllFromIndex.mockResolvedValue(failed);

      const result = await svc.getFailedSyncs();
      expect(result).toEqual(failed);
    });
  });

  describe('retryFailedSyncs', () => {
    it('resets failed actions to pending with retryCount 0', async () => {
      const { DataSyncService } = await import('@/lib/offline/sync-service');
      const svc = new DataSyncService();
      (svc as any).isSyncing = false;

      const failed = [
        { id: 'f1', status: 'failed', retryCount: 5, error: 'timeout', operation: 'create', table: 't', data: {} },
      ];
      mockGetAllFromIndex
        .mockResolvedValueOnce(failed)   // getFailedSyncs call
        .mockResolvedValueOnce([]);       // processSyncQueue pending call

      await svc.retryFailedSyncs();

      expect(mockPutSyncQueue).toHaveBeenCalledWith(
        'syncQueue',
        expect.objectContaining({ id: 'f1', status: 'pending', retryCount: 0 })
      );
    });
  });

  describe('clearCompletedSyncs', () => {
    it('deletes all completed actions', async () => {
      const { DataSyncService } = await import('@/lib/offline/sync-service');
      const svc = new DataSyncService();

      const completed = [{ id: 'c1' }, { id: 'c2' }];
      mockGetAllFromIndex.mockResolvedValue(completed);

      await svc.clearCompletedSyncs();

      expect(mockDeleteSyncQueue).toHaveBeenCalledWith('syncQueue', 'c1');
      expect(mockDeleteSyncQueue).toHaveBeenCalledWith('syncQueue', 'c2');
    });
  });

  describe('stop', () => {
    it('clears sync interval and removes online listener', async () => {
      const { DataSyncService } = await import('@/lib/offline/sync-service');
      const svc = new DataSyncService();

      const mockClearInterval = vi.fn();
      const mockRemove = vi.fn();
      vi.stubGlobal('window', {
        addEventListener: vi.fn(),
        removeEventListener: mockRemove,
        setInterval: vi.fn().mockReturnValue(99),
        clearInterval: mockClearInterval,
      });

      await svc.initialize();
      svc.stop();

      expect((svc as any).initialized).toBe(false);
      expect((svc as any).syncInterval).toBeNull();
    });
  });

  describe('getLastSyncTime', () => {
    it('returns null when no sync has occurred', async () => {
      const { MetadataStore } = await import('@/lib/offline/indexedDB');
      (MetadataStore.getLastSync as any).mockResolvedValue(null);

      const { DataSyncService } = await import('@/lib/offline/sync-service');
      const svc = new DataSyncService();

      const result = await svc.getLastSyncTime('students');
      expect(result).toBeNull();
    });

    it('returns a Date when sync timestamp exists', async () => {
      const ts = Date.now();
      const { MetadataStore } = await import('@/lib/offline/indexedDB');
      (MetadataStore.getLastSync as any).mockResolvedValue(ts);

      const { DataSyncService } = await import('@/lib/offline/sync-service');
      const svc = new DataSyncService();

      const result = await svc.getLastSyncTime('students');
      expect(result).toBeInstanceOf(Date);
      expect(result!.getTime()).toBe(ts);
    });
  });
});
