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

/**
 * Process a single queued operation against the server.
 * Returns whether a manual conflict dialog should be shown.
 */
export async function processSingleOperation(
  operation: QueuedOperation,
  setConflictDialog: (v: { operation: QueuedOperation; serverData: unknown } | null) => void
): Promise<"processed" | "conflicted" | "failed"> {
  await offlineQueue.updateOperationStatus(operation.id, "syncing");

  let conflict = false;
  let serverData: unknown = null;

  if (operation.type === "update" || operation.type === "delete") {
    const recordId = (operation.data as { id?: string })?.id;
    if (recordId) {
      try {
        const currentData = await offlineApi.fetchRecordById(operation.table, recordId);
        if (currentData && operation.timestamp) {
          const currentUpdated = new Date((currentData.updated_at as string) || 0).getTime();
          const queuedTime = operation.timestamp;
          if (currentUpdated > queuedTime) {
            conflict = true;
            serverData = currentData;
          }
        }
      } catch {
        // Record not found, continue
      }
    }
  }

  let dataToSync = operation.data;
  if (conflict && serverData) {
    try {
      if (operation.conflictResolution === "manual") {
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
  }

  if (operation.type === "create") {
    await offlineApi.insertRecord(operation.table, dataToSync as Record<string, unknown>);
  } else if (operation.type === "update") {
    const { id, ...updateData } = dataToSync as { id: string };
    await offlineApi.updateRecord(operation.table, id, updateData);
  } else if (operation.type === "delete") {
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
      return serverUpdated > clientTime ? serverData : operation.data;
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
      await offlineQueue.updateOperationStatus(operation.id, "pending", "client-wins");
      break;
    case "server":
      resolvedData = serverData;
      await offlineQueue.updateOperationStatus(operation.id, "pending", "server-wins");
      break;
    case "merge":
      resolvedData = { ...(serverData as Record<string, unknown>), ...(operation.data as Record<string, unknown>) };
      await offlineQueue.updateOperationStatus(operation.id, "pending", "last-write-wins");
      break;
  }
  await offlineQueue.updateOperation(operation.id, { data: resolvedData });
  return resolvedData;
}
