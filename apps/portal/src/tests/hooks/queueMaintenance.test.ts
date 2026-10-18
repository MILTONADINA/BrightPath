import { describe, it, expect, vi, beforeEach } from 'vitest';

const getOperationsByStatus = vi.fn();
const updateOperationStatus = vi.fn();
const clearAll = vi.fn();

vi.mock('@/lib/offline/offlineQueue', () => ({
  offlineQueue: {
    getOperationsByStatus: (...a: unknown[]) => getOperationsByStatus(...a),
    updateOperationStatus: (...a: unknown[]) => updateOperationStatus(...a),
    clearAll: (...a: unknown[]) => clearAll(...a),
  },
}));

import { retryFailedOperations, clearQueuedOperations } from '@/hooks/useOfflineSync/queueMaintenance';

beforeEach(() => {
  vi.clearAllMocks();
});

describe('retryFailedOperations', () => {
  it('re-queues failed ops, reloads, and does NOT await the sync', async () => {
    const op = { id: 'op1', retries: 3 };
    getOperationsByStatus.mockResolvedValue([op]);
    updateOperationStatus.mockResolvedValue(undefined);
    const reload = vi.fn().mockResolvedValue(undefined);
    let resolveSync: () => void = () => undefined;
    const sync = vi.fn(() => new Promise<void>((r) => { resolveSync = r; }));
    const report = vi.fn();

    await retryFailedOperations({ tenantId: 't1', reload, sync, report });

    expect(getOperationsByStatus).toHaveBeenCalledWith('failed', 't1');
    expect(updateOperationStatus).toHaveBeenCalledWith('op1', 'pending');
    expect(op.retries).toBe(0);
    expect(reload).toHaveBeenCalled();
    expect(sync).toHaveBeenCalled(); // resolved while sync is still pending
    resolveSync();
    expect(report).not.toHaveBeenCalled();
  });

  it('reports a rejected background sync instead of leaving it unhandled', async () => {
    getOperationsByStatus.mockResolvedValue([]);
    const sync = vi.fn().mockRejectedValue(new Error('sync down'));
    const report = vi.fn();
    await retryFailedOperations({ tenantId: 't1', reload: vi.fn().mockResolvedValue(undefined), sync, report });
    await vi.waitFor(() => expect(report).toHaveBeenCalledWith(expect.any(Error), 'Retry Failed', expect.any(String)));
  });

  it('reports (does not throw) when re-queueing fails, and skips the sync', async () => {
    getOperationsByStatus.mockRejectedValue(new Error('idb'));
    const sync = vi.fn();
    const report = vi.fn();
    await expect(
      retryFailedOperations({ tenantId: 't1', reload: vi.fn(), sync, report }),
    ).resolves.toBeUndefined();
    expect(report).toHaveBeenCalledWith(expect.any(Error), 'Retry Failed', expect.any(String));
    expect(sync).not.toHaveBeenCalled();
  });
});

describe('clearQueuedOperations', () => {
  it('clears then reloads', async () => {
    clearAll.mockResolvedValue(undefined);
    const reload = vi.fn().mockResolvedValue(undefined);
    await clearQueuedOperations({ tenantId: 't1', reload, report: vi.fn() });
    expect(clearAll).toHaveBeenCalledWith('t1');
    expect(reload).toHaveBeenCalled();
  });

  it('reports a failure', async () => {
    clearAll.mockRejectedValue(new Error('idb'));
    const report = vi.fn();
    await clearQueuedOperations({ tenantId: 't1', reload: vi.fn(), report });
    expect(report).toHaveBeenCalledWith(expect.any(Error), 'Clear Failed', expect.any(String));
  });
});
