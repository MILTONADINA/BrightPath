/**
 * Tests for useOfflineSync pure helpers (helpers.ts).
 *
 * Focus: conflict resolution must not silently discard local changes for
 * non-manual strategies, and create-type duplicate detection reconciles
 * creates that already exist server-side instead of blind-retrying.
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';

const fetchRecordById = vi.fn();
const insertRecord = vi.fn();
const updateRecord = vi.fn();
const deleteRecord = vi.fn();

vi.mock('@/lib/api/offline', () => ({
  fetchRecordById: (...args: unknown[]) => fetchRecordById(...args),
  insertRecord: (...args: unknown[]) => insertRecord(...args),
  updateRecord: (...args: unknown[]) => updateRecord(...args),
  deleteRecord: (...args: unknown[]) => deleteRecord(...args),
}));

const updateOperationStatus = vi.fn();
const removeOperation = vi.fn();
const updateOperation = vi.fn();
const getOperationsByStatus = vi.fn();
const getAllOperations = vi.fn();

vi.mock('@/lib/offline/offlineQueue', () => ({
  offlineQueue: {
    updateOperationStatus: (...args: unknown[]) =>
      updateOperationStatus(...args),
    removeOperation: (...args: unknown[]) => removeOperation(...args),
    updateOperation: (...args: unknown[]) => updateOperation(...args),
    getOperationsByStatus: (...args: unknown[]) =>
      getOperationsByStatus(...args),
    getAllOperations: (...args: unknown[]) => getAllOperations(...args),
  },
}));

import {
  processSingleOperation,
  resolveConflict,
  applyConflictChoice,
  recoverInterruptedOperations,
  SYNC_LEASE_TIMEOUT_MS,
  createTenantSyncLockRunner,
  loadVisibleQueuedOperations,
} from '@/hooks/useOfflineSync/helpers';
import type { QueuedOperation } from '@/lib/offline/offlineQueue';

const baseOp = (overrides: Partial<QueuedOperation> = {}): QueuedOperation => ({
  id: 'op-1',
  type: 'update',
  table: 'students',
  data: { id: 'rec1', name: 'Local Name' },
  timestamp: 1000,
  retries: 0,
  status: 'pending',
  conflictResolution: 'last-write-wins',
  ...overrides,
});

describe('useOfflineSync helpers', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    fetchRecordById.mockResolvedValue(null);
    insertRecord.mockResolvedValue(undefined);
    updateRecord.mockResolvedValue(undefined);
    deleteRecord.mockResolvedValue(undefined);
    updateOperationStatus.mockResolvedValue(undefined);
    removeOperation.mockResolvedValue(undefined);
    updateOperation.mockResolvedValue(undefined);
    getOperationsByStatus.mockResolvedValue([]);
    getAllOperations.mockResolvedValue([]);
  });

  it('restores pending, failed, and conflicted durable operations after reload', async () => {
    const operations = [
      baseOp({ id: 'pending', status: 'pending' }),
      baseOp({
        id: 'failed',
        status: 'failed',
        lastError: 'provider unavailable',
      }),
      baseOp({
        id: 'conflicted',
        status: 'conflicted',
        serverVersion: { id: 'rec1', name: 'Server name' },
      }),
    ];
    getAllOperations.mockResolvedValue(operations);

    await expect(loadVisibleQueuedOperations('tenant-1')).resolves.toEqual({
      operations,
      restoredConflict: {
        operation: operations[2],
        serverData: { id: 'rec1', name: 'Server name' },
      },
    });
    expect(getAllOperations).toHaveBeenCalledWith('tenant-1');
  });

  it('reclaims legacy and expired leases without stealing a fresh lease', async () => {
    const now = 1_000_000;
    getOperationsByStatus.mockResolvedValue([
      baseOp({ id: 'op-stuck-1', status: 'syncing' }),
      baseOp({
        id: 'op-stuck-2',
        status: 'syncing',
        syncStartedAt: now - SYNC_LEASE_TIMEOUT_MS,
      }),
      baseOp({
        id: 'op-active',
        status: 'syncing',
        syncStartedAt: now - SYNC_LEASE_TIMEOUT_MS + 1,
      }),
    ]);

    await expect(recoverInterruptedOperations('tenant-1', now)).resolves.toBe(
      2,
    );

    expect(getOperationsByStatus).toHaveBeenCalledWith('syncing', 'tenant-1');
    expect(updateOperationStatus).toHaveBeenCalledWith('op-stuck-1', 'pending');
    expect(updateOperationStatus).toHaveBeenCalledWith('op-stuck-2', 'pending');
    expect(updateOperationStatus).not.toHaveBeenCalledWith(
      'op-active',
      'pending',
    );
  });

  it('serializes the same tenant across independent browser-tab runtimes', async () => {
    let activeLock: string | null = null;
    const originLocks = {
      async request<T>(
        name: string,
        _options: { ifAvailable: true },
        callback: (lock: { name: string } | null) => Promise<T> | T,
      ): Promise<T> {
        if (activeLock === name) return callback(null);
        activeLock = name;
        try {
          return await callback({ name });
        } finally {
          activeLock = null;
        }
      },
    };

    // Each runner owns a distinct in-memory fallback set, just as two tabs load
    // distinct JS runtimes. Only the shared origin lock can serialize them.
    const firstTab = createTenantSyncLockRunner(() => originLocks);
    const secondTab = createTenantSyncLockRunner(() => originLocks);
    let releaseFirst!: () => void;
    const firstStarted = new Promise<void>((resolve) => {
      releaseFirst = resolve;
    });
    let firstEntered = false;
    let secondEntered = false;

    const first = firstTab('tenant-lock', async () => {
      firstEntered = true;
      await firstStarted;
    });
    await vi.waitFor(() => expect(firstEntered).toBe(true));

    await expect(
      secondTab('tenant-lock', async () => {
        secondEntered = true;
      }),
    ).resolves.toBe(false);
    expect(secondEntered).toBe(false);

    releaseFirst();
    await expect(first).resolves.toBe(true);
    await expect(
      secondTab('tenant-lock', async () => {
        secondEntered = true;
      }),
    ).resolves.toBe(true);
    expect(secondEntered).toBe(true);
  });

  // ---- no-conflict happy paths ----

  it('updates a record when the server has no newer version', async () => {
    fetchRecordById.mockResolvedValue({
      id: 'rec1',
      name: 'Server',
      updated_at: '1970-01-01T00:00:00.000Z',
    });
    const setDialog = vi.fn();
    const result = await processSingleOperation(baseOp(), setDialog);
    expect(result).toBe('processed');
    expect(updateRecord).toHaveBeenCalledWith('students', 'rec1', {
      name: 'Local Name',
    });
    expect(removeOperation).toHaveBeenCalledWith('op-1');
    expect(setDialog).not.toHaveBeenCalled();
  });

  it('inserts a brand-new create (no server record) without conflict', async () => {
    fetchRecordById.mockResolvedValue(null);
    const op = baseOp({ type: 'create', data: { id: 'rec1', name: 'New' } });
    const result = await processSingleOperation(op, vi.fn());
    expect(result).toBe('processed');
    expect(insertRecord).toHaveBeenCalledWith('students', {
      id: 'rec1',
      name: 'New',
    });
  });

  it('inserts a create that carries no id (legacy server-assigned id)', async () => {
    const op = baseOp({ type: 'create', data: { name: 'No Id' } });
    const result = await processSingleOperation(op, vi.fn());
    expect(result).toBe('processed');
    expect(fetchRecordById).not.toHaveBeenCalled();
    expect(insertRecord).toHaveBeenCalledWith('students', { name: 'No Id' });
  });

  // ---- last-write-wins: no silent data loss ----

  it('last-write-wins keeps the local change when client is newer', async () => {
    fetchRecordById.mockResolvedValue({
      id: 'rec1',
      name: 'Server',
      updated_at: '1970-01-01T00:00:00.500Z', // 500ms < op.timestamp 1000
    });
    const result = await processSingleOperation(baseOp(), vi.fn());
    expect(result).toBe('processed');
    expect(updateRecord).toHaveBeenCalledWith('students', 'rec1', {
      name: 'Local Name',
    });
  });

  it('last-write-wins MERGES rather than discarding the local edit when server is newer', async () => {
    fetchRecordById.mockResolvedValue({
      id: 'rec1',
      name: 'Server Name',
      grade: 7,
      updated_at: '2030-01-01T00:00:00.000Z', // far in the future > op.timestamp
    });
    const result = await processSingleOperation(baseOp(), vi.fn());
    expect(result).toBe('processed');
    // The local "name" survives, and the concurrent server-side "grade" is preserved.
    expect(updateRecord).toHaveBeenCalledWith('students', 'rec1', {
      name: 'Local Name',
      grade: 7,
      updated_at: '2030-01-01T00:00:00.000Z',
    });
  });

  it('resolveConflict last-write-wins merges (never returns raw server data) when server newer', async () => {
    const op = baseOp({ data: { id: 'rec1', name: 'Local' } });
    const server = {
      id: 'rec1',
      name: 'Server',
      extra: 'keep',
      updated_at: '2030-01-01T00:00:00.000Z',
    };
    const resolved = await resolveConflict(op, server);
    expect(resolved).toEqual({
      id: 'rec1',
      name: 'Local',
      extra: 'keep',
      updated_at: '2030-01-01T00:00:00.000Z',
    });
  });

  // ---- create duplicate detection ----

  it('create that already exists server-side is reconciled as an update, not re-inserted', async () => {
    fetchRecordById.mockResolvedValue({
      id: 'rec1',
      name: 'Existing Server',
      updated_at: '2030-01-01T00:00:00.000Z',
    });
    const op = baseOp({
      type: 'create',
      data: { id: 'rec1', name: 'Local Create' },
    });
    const result = await processSingleOperation(op, vi.fn());
    expect(result).toBe('processed');
    // Must NOT blind-insert a duplicate.
    expect(insertRecord).not.toHaveBeenCalled();
    // Reconciled to an update with the merged payload (id stripped from update body).
    expect(updateRecord).toHaveBeenCalledWith(
      'students',
      'rec1',
      expect.objectContaining({ name: 'Local Create' }),
    );
    expect(removeOperation).toHaveBeenCalledWith('op-1');
  });

  it('manual create-conflict surfaces the dialog instead of silently retrying', async () => {
    fetchRecordById.mockResolvedValue({
      id: 'rec1',
      name: 'Existing',
      updated_at: '2030-01-01T00:00:00.000Z',
    });
    const op = baseOp({
      type: 'create',
      data: { id: 'rec1', name: 'Local' },
      conflictResolution: 'manual',
    });
    const setDialog = vi.fn();
    const result = await processSingleOperation(op, setDialog);
    expect(result).toBe('conflicted');
    expect(setDialog).toHaveBeenCalledWith({
      operation: op,
      serverData: expect.objectContaining({ id: 'rec1' }),
    });
    expect(updateOperationStatus).toHaveBeenCalledWith(
      'op-1',
      'conflicted',
      undefined,
      expect.objectContaining({ id: 'rec1' }),
    );
    expect(insertRecord).not.toHaveBeenCalled();
    expect(updateRecord).not.toHaveBeenCalled();
  });

  // ---- manual update-conflict ----

  it('manual update-conflict surfaces the dialog', async () => {
    fetchRecordById.mockResolvedValue({
      id: 'rec1',
      name: 'Server',
      updated_at: '2030-01-01T00:00:00.000Z',
    });
    const op = baseOp({ conflictResolution: 'manual' });
    const setDialog = vi.fn();
    const result = await processSingleOperation(op, setDialog);
    expect(result).toBe('conflicted');
    expect(setDialog).toHaveBeenCalled();
    expect(updateOperationStatus).toHaveBeenCalledWith(
      'op-1',
      'conflicted',
      undefined,
      expect.objectContaining({ id: 'rec1' }),
    );
    expect(updateRecord).not.toHaveBeenCalled();
  });

  it('quarantines both snapshots when the version CAS returns HTTP 409', async () => {
    const localSnapshot = {
      id: 'rec1',
      _base_updated_at: '2026-04-09T07:30:00.000Z',
      entries: [{ student_id: 'stu-local', status: 'absent' }],
    };
    const serverSnapshot = {
      id: 'rec1',
      updated_at: '2026-04-09T08:00:00.000Z',
      attendance_entries: [{ student_id: 'stu-server', status: 'present' }],
    };
    const operation = baseOp({
      table: 'attendance_records',
      data: localSnapshot,
      conflictResolution: 'manual',
    });
    fetchRecordById.mockResolvedValue({
      id: 'rec1',
      updated_at: '1970-01-01T00:00:00.000Z',
    });
    updateRecord.mockRejectedValue({
      response: {
        status: 409,
        data: {
          error: {
            code: 'SYNC.CONFLICT',
            details: { server_record: serverSnapshot },
          },
        },
      },
    });
    const setDialog = vi.fn();

    await expect(processSingleOperation(operation, setDialog)).resolves.toBe(
      'conflicted',
    );

    expect(updateOperationStatus).toHaveBeenLastCalledWith(
      'op-1',
      'conflicted',
      undefined,
      serverSnapshot,
    );
    expect(setDialog).toHaveBeenCalledWith({
      operation: expect.objectContaining({ data: localSnapshot }),
      serverData: serverSnapshot,
    });
    expect(removeOperation).not.toHaveBeenCalled();
  });

  // ---- server-wins / client-wins ----

  it('server-wins returns the server data', async () => {
    const op = baseOp({ conflictResolution: 'server-wins' });
    const server = { id: 'rec1', name: 'Server' };
    expect(await resolveConflict(op, server)).toBe(server);
  });

  it('client-wins returns the local data', async () => {
    const op = baseOp({ conflictResolution: 'client-wins' });
    expect(await resolveConflict(op, { id: 'rec1', name: 'Server' })).toBe(
      op.data,
    );
  });

  it('manual strategy throws and marks the op conflicted', async () => {
    const op = baseOp({ conflictResolution: 'manual' });
    await expect(resolveConflict(op, { id: 'rec1' })).rejects.toThrow('manual');
    expect(updateOperationStatus).toHaveBeenCalledWith(
      'op-1',
      'conflicted',
      undefined,
      {
        id: 'rec1',
      },
    );
  });

  // ---- delete path ----

  it('deletes a record when no conflict is present', async () => {
    fetchRecordById.mockResolvedValue(null);
    const op = baseOp({ type: 'delete', data: { id: 'rec1' } });
    const result = await processSingleOperation(op, vi.fn());
    expect(result).toBe('processed');
    expect(deleteRecord).toHaveBeenCalledWith('students', 'rec1');
  });

  it('fails closed when the authoritative conflict read throws', async () => {
    fetchRecordById.mockRejectedValue(new Error('404'));
    await expect(processSingleOperation(baseOp(), vi.fn())).rejects.toThrow(
      '404',
    );
    expect(updateRecord).not.toHaveBeenCalled();
  });

  // ---- applyConflictChoice ----

  it('applyConflictChoice merge combines server then client', async () => {
    const op = baseOp({ data: { id: 'rec1', name: 'Local' } });
    const resolved = await applyConflictChoice(
      op,
      { id: 'rec1', name: 'Server', extra: 1 },
      'merge',
    );
    expect(resolved).toEqual({ id: 'rec1', name: 'Local', extra: 1 });
    // Strategy must land in the 5th positional arg (conflictResolution), not `error`.
    expect(updateOperationStatus).toHaveBeenCalledWith(
      'op-1',
      'pending',
      undefined,
      undefined,
      'last-write-wins',
    );
    expect(updateOperation).toHaveBeenCalledWith('op-1', { data: resolved });
  });

  it('applyConflictChoice client keeps local data', async () => {
    const op = baseOp({ data: { id: 'rec1', name: 'Local' } });
    const resolved = await applyConflictChoice(
      op,
      { id: 'rec1', name: 'Server' },
      'client',
    );
    expect(resolved).toEqual({ id: 'rec1', name: 'Local' });
    expect(updateOperationStatus).toHaveBeenCalledWith(
      'op-1',
      'pending',
      undefined,
      undefined,
      'client-wins',
    );
    expect(updateOperation).toHaveBeenCalledWith('op-1', { data: resolved });
  });

  it('applyConflictChoice server keeps server data', async () => {
    const op = baseOp();
    const server = { id: 'rec1', name: 'Server' };
    const resolved = await applyConflictChoice(op, server, 'server');
    expect(resolved).toBe(server);
    expect(updateOperationStatus).toHaveBeenCalledWith(
      'op-1',
      'pending',
      undefined,
      undefined,
      'server-wins',
    );
    expect(updateOperation).toHaveBeenCalledWith('op-1', { data: server });
  });
});
