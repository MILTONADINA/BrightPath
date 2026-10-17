import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { act, renderHook, waitFor } from '@testing-library/react';

const toast = vi.fn();

vi.mock('@/hooks/useToast', () => ({
  useToast: () => ({ toast }),
}));

vi.mock('@/lib/api/offline', () => ({
  fetchRecordById: vi.fn().mockResolvedValue(null),
  insertRecord: vi.fn().mockResolvedValue(undefined),
  updateRecord: vi.fn().mockResolvedValue(undefined),
  deleteRecord: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    profile: { id: 'u1', tenant_id: 't1', school_id: 's1' },
    user: { id: 'u1' },
  }),
}));

vi.mock('@/lib/offline/offlineQueue', () => ({
  offlineQueue: {
    getAllOperations: vi.fn().mockResolvedValue([]),
    getPendingOperations: vi.fn().mockResolvedValue([]),
    addOperation: vi.fn().mockResolvedValue('op-1'),
    removeOperation: vi.fn().mockResolvedValue(undefined),
    updateOperationStatus: vi.fn().mockResolvedValue(undefined),
    updateOperation: vi.fn().mockResolvedValue(undefined),
    getCountByStatus: vi.fn().mockResolvedValue(0),
    getOperationsByStatus: vi.fn().mockResolvedValue([]),
    clearAll: vi.fn().mockResolvedValue(undefined),
  },
}));

vi.mock('@/lib/offlineMode', () => ({
  isOffline: vi.fn().mockReturnValue(false),
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn() },
}));

// Define navigator.onLine
Object.defineProperty(navigator, 'onLine', { writable: true, value: true });

import { useOfflineSync } from '@/hooks/useOfflineSync';
import { SYNC_LEASE_TIMEOUT_MS } from '@/hooks/useOfflineSync/helpers';
import { offlineQueue, type QueuedOperation } from '@/lib/offline/offlineQueue';
import * as offlineApi from '@/lib/api/offline';

const pendingOperation: QueuedOperation = {
  id: 'op-pending',
  type: 'update',
  table: 'students',
  data: { id: 'student-1', name: 'Queued edit' },
  timestamp: 1000,
  retries: 0,
  status: 'pending',
  metadata: { tenant_id: 't1' },
};

describe('useOfflineSync', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    Object.defineProperty(navigator, 'onLine', { writable: true, value: true });
    vi.mocked(offlineQueue.getAllOperations).mockResolvedValue([]);
    vi.mocked(offlineQueue.getPendingOperations).mockResolvedValue([]);
    vi.mocked(offlineQueue.getOperationsByStatus).mockResolvedValue([]);
    vi.mocked(offlineApi.fetchRecordById).mockResolvedValue(null);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('returns expected shape', () => {
    const { result } = renderHook(() => useOfflineSync());
    expect(result.current).toHaveProperty('isOnline');
    expect(result.current).toHaveProperty('queuedOperations');
    expect(result.current).toHaveProperty('pendingCount');
    expect(result.current).toHaveProperty('failedCount');
    expect(result.current).toHaveProperty('conflictedCount');
    expect(result.current).toHaveProperty('queueOperation');
    expect(result.current).toHaveProperty('syncQueue');
    expect(result.current).toHaveProperty('isSyncing');
    expect(result.current).toHaveProperty('syncProgress');
    expect(result.current).toHaveProperty('conflictDialog');
    expect(result.current).toHaveProperty('resolveConflict');
    expect(result.current).toHaveProperty('clearConflictDialog');
    expect(result.current).toHaveProperty('retryFailed');
    expect(result.current).toHaveProperty('clearQueue');
  });

  it('isOnline is a boolean', () => {
    const { result } = renderHook(() => useOfflineSync());
    expect(typeof result.current.isOnline).toBe('boolean');
  });

  it('isSyncing is false initially', () => {
    const { result } = renderHook(() => useOfflineSync());
    expect(result.current.isSyncing).toBe(false);
  });

  it('queuedOperations is an array', () => {
    const { result } = renderHook(() => useOfflineSync());
    expect(Array.isArray(result.current.queuedOperations)).toBe(true);
  });

  it('pendingCount is a number', () => {
    const { result } = renderHook(() => useOfflineSync());
    expect(typeof result.current.pendingCount).toBe('number');
  });

  it('syncProgress has current and total', () => {
    const { result } = renderHook(() => useOfflineSync());
    expect(result.current.syncProgress).toHaveProperty('current');
    expect(result.current.syncProgress).toHaveProperty('total');
  });

  it('conflictDialog is null initially', () => {
    const { result } = renderHook(() => useOfflineSync());
    expect(result.current.conflictDialog).toBeNull();
  });

  it('queueOperation is a function', () => {
    const { result } = renderHook(() => useOfflineSync());
    expect(typeof result.current.queueOperation).toBe('function');
  });

  it('syncQueue is a function', () => {
    const { result } = renderHook(() => useOfflineSync());
    expect(typeof result.current.syncQueue).toBe('function');
  });

  it('clearQueue is a function', () => {
    const { result } = renderHook(() => useOfflineSync());
    expect(typeof result.current.clearQueue).toBe('function');
  });

  it('drains pending operations on mount when already online', async () => {
    vi.mocked(offlineQueue.getPendingOperations).mockResolvedValue([pendingOperation]);

    renderHook(() => useOfflineSync());

    await waitFor(() => {
      expect(offlineQueue.removeOperation).toHaveBeenCalledWith('op-pending');
    });
  });

  it('uses live connectivity when draining after an offline-to-online event', async () => {
    Object.defineProperty(navigator, 'onLine', { writable: true, value: false });
    vi.mocked(offlineQueue.getPendingOperations).mockResolvedValue([pendingOperation]);
    renderHook(() => useOfflineSync());
    await waitFor(() => expect(offlineQueue.getAllOperations).toHaveBeenCalled());

    Object.defineProperty(navigator, 'onLine', { writable: true, value: true });
    act(() => {
      window.dispatchEvent(new Event('online'));
    });

    await waitFor(() => {
      expect(offlineQueue.removeOperation).toHaveBeenCalledWith('op-pending');
    });
  });

  it('reclaims tenant-scoped operations interrupted by a prior runtime', async () => {
    const interrupted = { ...pendingOperation, id: 'op-interrupted', status: 'syncing' as const };
    vi.mocked(offlineQueue.getOperationsByStatus).mockResolvedValue([interrupted]);

    renderHook(() => useOfflineSync());

    await waitFor(() => {
      expect(offlineQueue.getOperationsByStatus).toHaveBeenCalledWith('syncing', 't1');
      expect(offlineQueue.updateOperationStatus).toHaveBeenCalledWith('op-interrupted', 'pending');
    });
  });

  it('keeps a fresh lease and reclaims it after the periodic stale check', async () => {
    vi.useFakeTimers();
    const startedAt = 1_000_000;
    vi.setSystemTime(startedAt);
    const interrupted = {
      ...pendingOperation,
      id: 'op-leased',
      status: 'syncing' as const,
      syncStartedAt: startedAt,
    };
    vi.mocked(offlineQueue.getOperationsByStatus).mockResolvedValue([interrupted]);

    renderHook(() => useOfflineSync());
    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });
    expect(offlineQueue.updateOperationStatus).not.toHaveBeenCalledWith('op-leased', 'pending');

    vi.setSystemTime(startedAt + SYNC_LEASE_TIMEOUT_MS + 1);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(5000);
    });
    expect(offlineQueue.updateOperationStatus).toHaveBeenCalledWith('op-leased', 'pending');
  });

  it('lets only one hook instance process a tenant queue at a time', async () => {
    let resolveFetch!: (value: null) => void;
    vi.mocked(offlineApi.fetchRecordById).mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveFetch = resolve;
        })
    );
    vi.mocked(offlineQueue.getPendingOperations).mockResolvedValue([pendingOperation]);

    renderHook(() => useOfflineSync());
    renderHook(() => useOfflineSync());
    await waitFor(() => expect(offlineApi.fetchRecordById).toHaveBeenCalledTimes(1));

    await act(async () => {
      resolveFetch(null);
    });
    await waitFor(() => expect(offlineQueue.removeOperation).toHaveBeenCalledTimes(1));
  });
});
