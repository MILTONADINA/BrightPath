/**
 * Offline sync - pure helper functions (no React hooks).
 * These are extracted from useOfflineSync to keep the hook file ≤300 lines.
 */

import * as offlineApi from "@/lib/api/offline";
import { offlineQueue, type QueuedOperation } from "@/lib/offline/offlineQueue";

export interface SyncOperationResult {
  processed: string[];
  failed: string[];
  conflicted: string[];
  conflictDialog: { operation: QueuedOperation; serverData: unknown } | null;
}

// A sync does at most two requests with the portal's 30-second API timeout.
// Two minutes avoids stealing live work while still recovering crashes promptly.
export const SYNC_LEASE_TIMEOUT_MS = 2 * 60 * 1000;

interface OriginLock {
  name: string;
}

interface OriginLockManager {
  request<T>(
    name: string,
    options: { ifAvailable: true },
    callback: (lock: OriginLock | null) => Promise<T> | T
  ): Promise<T>;
}

type LockManagerResolver = () => OriginLockManager | undefined;

/**
 * Build a sync runner whose Web Lock is shared by every same-origin tab.
 *
 * The in-memory set is only a compatibility fallback for browsers without the
 * Web Locks API. Each browser tab owns a separate JS runtime, so it cannot be
 * the primary lock: two tabs would otherwise both process the same queue row.
 */
export function createTenantSyncLockRunner(
  resolveLockManager: LockManagerResolver = () =>
    typeof navigator === "undefined"
      ? undefined
      : navigator.locks as OriginLockManager | undefined
) {
  const activeTenantSyncs = new Set<string>();

  return async function runWithTenantSyncLock(
    tenantId: string,
    sync: () => Promise<void>
  ): Promise<boolean> {
    const lockManager = resolveLockManager();
    if (lockManager) {
      return lockManager.request(
        `brightpath:offline-sync:${tenantId}`,
        { ifAvailable: true },
        async (lock) => {
          if (!lock) return false;
          await sync();
          return true;
        }
      );
    }

    if (activeTenantSyncs.has(tenantId)) return false;
    activeTenantSyncs.add(tenantId);
    try {
      await sync();
      return true;
    } finally {
      activeTenantSyncs.delete(tenantId);
    }
  };
}

export const runWithTenantSyncLock = createTenantSyncLockRunner();

/**
 * Reclaim legacy `syncing` rows with no lease and expired leases. A fresh
 * lease may belong to another tab, so it must remain untouched.
 */
export async function recoverInterruptedOperations(
  tenantId: string,
  now = Date.now()
): Promise<number> {
  const interrupted = await offlineQueue.getOperationsByStatus("syncing", tenantId);
  const staleBefore = now - SYNC_LEASE_TIMEOUT_MS;
  const stale = interrupted.filter(
    (operation) =>
      operation.syncStartedAt === undefined ||
      operation.syncStartedAt <= staleBefore
  );
  await Promise.all(
    stale.map((operation) =>
      offlineQueue.updateOperationStatus(operation.id, "pending")
    )
  );
  return stale.length;
}

/**
 * Merge a server record with a queued client change, letting the client's
 * fields win for the keys it actually carries while preserving every other
 * server-side field. Non-object payloads fall back to the client value.
 */
function mergeServerThenClient(serverData: unknown, clientData: unknown): unknown {
  const isObject = (v: unknown): v is Record<string, unknown> =>
    typeof v === "object" && v !== null && !Array.isArray(v);
  if (!isObject(serverData) || !isObject(clientData)) {
    return clientData;
  }
  return { ...serverData, ...clientData };
}

/**
 * Detect whether the server copy of a record conflicts with a queued op.
 *
 * For update/delete: a conflict exists when the server record was modified
 * after the operation was queued (someone else changed it first).
 * For create: a conflict exists when a record with the same id already
 * exists server-side (a duplicate create that must be reconciled, not
 * blindly re-inserted).
 */
async function detectConflict(
  operation: QueuedOperation
): Promise<{ conflict: boolean; serverData: unknown }> {
  const recordId = (operation.data as { id?: string })?.id;
  if (!recordId) return { conflict: false, serverData: null };

  let currentData: Record<string, unknown> | null = null;
  try {
    currentData = await offlineApi.fetchRecordById(operation.table, recordId);
  } catch {
    // Record not found / fetch failed — treat as no conflict, continue.
    return { conflict: false, serverData: null };
  }
  if (!currentData) return { conflict: false, serverData: null };

  if (operation.type === "create") {
    // The record already exists on the server: this is a duplicate create.
    return { conflict: true, serverData: currentData };
  }

  if (operation.timestamp) {
    const currentUpdated = new Date((currentData.updated_at as string) || 0).getTime();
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
  setConflictDialog: (v: { operation: QueuedOperation; serverData: unknown } | null) => void
): Promise<"processed" | "conflicted" | "failed"> {
  await offlineQueue.updateOperationStatus(operation.id, "syncing");

  const { conflict, serverData } = await detectConflict(operation);

  // A create that already exists server-side is reconciled as an update
  // instead of being blindly re-inserted (which would duplicate or loop).
  let effectiveType = operation.type;

  let dataToSync = operation.data;
  if (conflict && serverData) {
    try {
      if (operation.conflictResolution === "manual") {
        await offlineQueue.updateOperationStatus(operation.id, "conflicted", undefined, serverData);
        setConflictDialog({ operation, serverData });
        return "conflicted";
      }
      dataToSync = await resolveConflict(operation, serverData);
    } catch (conflictError) {
      if (conflictError instanceof Error && conflictError.message.includes("manual")) {
        setConflictDialog({ operation, serverData });
        return "conflicted";
      }
      throw conflictError;
    }

    if (operation.type === "create") {
      // Server already has this record; downgrade to an update so the
      // resolved data reconciles the duplicate rather than re-inserting.
      effectiveType = "update";
    }
  }

  if (effectiveType === "create") {
    await offlineApi.insertRecord(operation.table, dataToSync as Record<string, unknown>);
  } else if (effectiveType === "update") {
    const { id, ...updateData } = dataToSync as { id: string };
    await offlineApi.updateRecord(operation.table, id, updateData);
  } else if (effectiveType === "delete") {
    const { id } = dataToSync as { id: string };
    await offlineApi.deleteRecord(operation.table, id);
  }

  await offlineQueue.removeOperation(operation.id);
  return "processed";
}

export async function resolveConflict(
  operation: QueuedOperation,
  serverData: unknown
): Promise<unknown> {
  const strategy = operation.conflictResolution || "last-write-wins";

  switch (strategy) {
    case "server-wins":
      return serverData;

    case "client-wins":
      return operation.data;

    case "last-write-wins": {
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

    case "manual":
      await offlineQueue.updateOperationStatus(operation.id, "conflicted", undefined, serverData);
      throw new Error("Conflict requires manual resolution");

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
  choice: "client" | "server" | "merge"
): Promise<unknown> {
  let resolvedData: unknown;
  switch (choice) {
    case "client":
      resolvedData = operation.data;
      // Strategy belongs in the 5th positional arg (conflictResolution);
      // passing it as `error` would never apply the chosen strategy.
      await offlineQueue.updateOperationStatus(operation.id, "pending", undefined, undefined, "client-wins");
      break;
    case "server":
      resolvedData = serverData;
      await offlineQueue.updateOperationStatus(operation.id, "pending", undefined, undefined, "server-wins");
      break;
    case "merge":
      resolvedData = { ...(serverData as Record<string, unknown>), ...(operation.data as Record<string, unknown>) };
      await offlineQueue.updateOperationStatus(operation.id, "pending", undefined, undefined, "last-write-wins");
      break;
  }
  await offlineQueue.updateOperation(operation.id, { data: resolvedData });
  return resolvedData;
}
