import * as offlineApi from '@/lib/api/offline';
import { offlineQueue, type QueuedOperation } from '@/lib/offline/offlineQueue';
import { SYNC_LEASE_TIMEOUT_MS } from './tenantSyncLock';

export {
  createTenantSyncLockRunner,
  runWithTenantSyncLock,
  SYNC_LEASE_TIMEOUT_MS,
} from './tenantSyncLock';

export interface SyncOperationResult {
  processed: string[];
  failed: string[];
  conflicted: string[];
  conflictDialog: { operation: QueuedOperation; serverData: unknown } | null;
}

export async function loadVisibleQueuedOperations(tenantId?: string) {
  const operations = await offlineQueue.getAllOperations(tenantId);
  const conflicted = operations.find(
    (operation) =>
      operation.status === 'conflicted' &&
      operation.serverVersion !== undefined,
  );
  return {
    operations,
    restoredConflict: conflicted
      ? { operation: conflicted, serverData: conflicted.serverVersion }
      : null,
  };
}

export async function recoverInterruptedOperations(
  tenantId: string,
  now = Date.now(),
): Promise<number> {
  const interrupted = await offlineQueue.getOperationsByStatus(
    'syncing',
    tenantId,
  );
  const staleBefore = now - SYNC_LEASE_TIMEOUT_MS;
  const stale = interrupted.filter(
    (operation) =>
      operation.syncStartedAt === undefined ||
      operation.syncStartedAt <= staleBefore,
  );
  await Promise.all(
    stale.map((operation) =>
      offlineQueue.updateOperationStatus(operation.id, 'pending'),
    ),
  );
  return stale.length;
}

function mergeServerThenClient(
  serverData: unknown,
  clientData: unknown,
): unknown {
  const isObject = (v: unknown): v is Record<string, unknown> =>
    typeof v === 'object' && v !== null && !Array.isArray(v);
  if (!isObject(serverData) || !isObject(clientData)) {
    return clientData;
  }
  return { ...serverData, ...clientData };
}

function syncConflictSnapshot(error: unknown): unknown | undefined {
  if (typeof error !== 'object' || error === null) return undefined;
  const response = (
    error as {
      response?: { status?: number; data?: unknown };
    }
  ).response;
  if (response?.status !== 409) return undefined;
  const body = response.data;
  if (typeof body !== 'object' || body === null) return undefined;
  const envelopeError = (body as { error?: unknown }).error;
  const details =
    typeof envelopeError === 'object' && envelopeError !== null
      ? (envelopeError as { details?: unknown }).details
      : (body as { details?: unknown }).details;
  if (typeof details !== 'object' || details === null) return undefined;
  return (details as { server_record?: unknown }).server_record ?? details;
}

async function detectConflict(
  operation: QueuedOperation,
): Promise<{ conflict: boolean; serverData: unknown }> {
  const recordId = (operation.data as { id?: string })?.id;
  if (!recordId) return { conflict: false, serverData: null };

  const currentData = await offlineApi.fetchRecordById(
    operation.table,
    recordId,
  );
  if (!currentData) return { conflict: false, serverData: null };

  if (operation.type === 'create') {
    // The record already exists on the server: this is a duplicate create.
    return { conflict: true, serverData: currentData };
  }

  if (operation.timestamp) {
    const currentUpdated = new Date(
      (currentData.updated_at as string) || 0,
    ).getTime();
    if (currentUpdated > operation.timestamp) {
      return { conflict: true, serverData: currentData };
    }
  }
  return { conflict: false, serverData: null };
}

/**
 * Process a single queued operation against the server.
 * Returns whether a manual conflict dialog should be shown.
 */
export async function processSingleOperation(
  operation: QueuedOperation,
  setConflictDialog: (
    v: { operation: QueuedOperation; serverData: unknown } | null,
  ) => void,
): Promise<'processed' | 'conflicted' | 'failed'> {
  await offlineQueue.updateOperationStatus(operation.id, 'syncing');

  const { conflict, serverData } = await detectConflict(operation);

  // A create that already exists server-side is reconciled as an update
  // instead of being blindly re-inserted (which would duplicate or loop).
  let effectiveType = operation.type;

  let dataToSync = operation.data;
  if (conflict && serverData) {
    if (operation.conflictResolution === 'server-wins') {
      await offlineQueue.removeOperation(operation.id);
      return 'processed';
    }
    try {
      if (operation.conflictResolution === 'manual') {
        await offlineQueue.updateOperationStatus(
          operation.id,
          'conflicted',
          undefined,
          serverData,
        );
        setConflictDialog({ operation, serverData });
        return 'conflicted';
      }
      dataToSync = await resolveConflict(operation, serverData);
    } catch (conflictError) {
      if (
        conflictError instanceof Error &&
        conflictError.message.includes('manual')
      ) {
        setConflictDialog({ operation, serverData });
        return 'conflicted';
      }
      throw conflictError;
    }

    if (operation.type === 'create') {
      // Server already has this record; downgrade to an update so the
      // resolved data reconciles the duplicate rather than re-inserting.
      effectiveType = 'update';
    }
  }

  try {
    if (effectiveType === 'create') {
      await offlineApi.insertRecord(
        operation.table,
        dataToSync as Record<string, unknown>,
      );
    } else if (effectiveType === 'update') {
      const { id, ...updateData } = dataToSync as { id: string };
      await offlineApi.updateRecord(operation.table, id, updateData);
    } else if (effectiveType === 'delete') {
      const { id } = dataToSync as { id: string };
      await offlineApi.deleteRecord(operation.table, id);
    }
  } catch (error) {
    const serverSnapshot = syncConflictSnapshot(error);
    if (serverSnapshot !== undefined) {
      await offlineQueue.updateOperationStatus(
        operation.id,
        'conflicted',
        undefined,
        serverSnapshot,
      );
      setConflictDialog({ operation, serverData: serverSnapshot });
      return 'conflicted';
    }
    throw error;
  }

  await offlineQueue.removeOperation(operation.id);
  return 'processed';
}

export async function resolveConflict(
  operation: QueuedOperation,
  serverData: unknown,
): Promise<unknown> {
  const strategy = operation.conflictResolution || 'last-write-wins';

  switch (strategy) {
    case 'server-wins':
      return serverData;

    case 'client-wins':
      return operation.data;

    case 'last-write-wins': {
      const serverUpdated = (serverData as { updated_at?: string })?.updated_at
        ? new Date((serverData as { updated_at: string }).updated_at).getTime()
        : 0;
      const clientTime = operation.timestamp;
      if (serverUpdated <= clientTime) {
        // Client write is newest — keep it.
        return operation.data;
      }
      // Server write is newer. Rather than silently discarding the local
      // change, merge it on top of the newer server record so the user's
      // edit is preserved alongside concurrent server-side changes.
      return mergeServerThenClient(serverData, operation.data);
    }

    case 'manual':
      await offlineQueue.updateOperationStatus(
        operation.id,
        'conflicted',
        undefined,
        serverData,
      );
      throw new Error('Conflict requires manual resolution');

    default:
      return operation.data;
  }
}

/**
 * Apply a conflict resolution choice, updating queue state.
 * Returns the resolved data that should be stored for later sync.
 */
export async function applyConflictChoice(
  operation: QueuedOperation,
  serverData: unknown,
  choice: 'client' | 'server' | 'merge',
): Promise<unknown> {
  let resolvedData: unknown;
  switch (choice) {
    case 'client':
      resolvedData = operation.data;
      // Strategy belongs in the 5th positional arg (conflictResolution);
      // passing it as `error` would never apply the chosen strategy.
      await offlineQueue.updateOperationStatus(
        operation.id,
        'pending',
        undefined,
        undefined,
        'client-wins',
      );
      break;
    case 'server':
      resolvedData = serverData;
      await offlineQueue.updateOperationStatus(
        operation.id,
        'pending',
        undefined,
        undefined,
        'server-wins',
      );
      break;
    case 'merge':
      resolvedData = {
        ...(serverData as Record<string, unknown>),
        ...(operation.data as Record<string, unknown>),
      };
      await offlineQueue.updateOperationStatus(
        operation.id,
        'pending',
        undefined,
        undefined,
        'last-write-wins',
      );
      break;
  }
  await offlineQueue.updateOperation(operation.id, { data: resolvedData });
  return resolvedData;
}
