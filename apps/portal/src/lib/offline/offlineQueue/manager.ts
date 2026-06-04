/**
 * Offline Queue Manager using IndexedDB
 * Provides persistent operation queue with conflict resolution.
 *
 * Used by useOfflineSync hook, ConflictResolutionDialog, and SyncStatusPanel.
 * Stores operations in its own "BrightPathOfflineQueue" IndexedDB database.
 *
 * For new offline-first features, prefer sync-service.ts (DataSyncService)
 * which uses the "brightpath-offline" database defined in indexedDB.ts.
 */

import { prodConsole } from "@/lib/production-logger";
import {
  DB_NAME,
  DB_VERSION,
  QUEUE_STORE,
  type ConflictResolutionStrategy,
  type QueuedOperation,
} from "./types";
import {
  getPendingFromDB,
  getAllFromDB,
  getByStatusFromDB,
} from "./queries";
import {
  addToDB,
  updateStatusInDB,
  updateOperationInDB,
  removeFromDB,
  removeManyFromDB,
  clearAllFromDB,
} from "./mutations";

class OfflineQueueManager {
  private db: IDBDatabase | null = null;
  private initPromise: Promise<IDBDatabase> | null = null;

  /**
   * Initialize the IndexedDB database
   */
  async init(): Promise<IDBDatabase> {
    if (this.db) return this.db;
    if (this.initPromise) return this.initPromise;

    this.initPromise = new Promise((resolve, reject) => {
      const request = indexedDB.open(DB_NAME, DB_VERSION);

      request.onerror = () => {
        prodConsole.error("Failed to open offline queue IndexedDB:", request.error);
        reject(request.error);
      };

      request.onsuccess = () => {
        this.db = request.result;
        prodConsole.log("Offline queue IndexedDB initialized");
        resolve(this.db);
      };

      request.onupgradeneeded = (event) => {
        const db = (event.target as IDBOpenDBRequest).result;

        // Create operations store
        if (!db.objectStoreNames.contains(QUEUE_STORE)) {
          const store = db.createObjectStore(QUEUE_STORE, {
            keyPath: "id",
          });

          // Create indexes for efficient queries
          store.createIndex("status", "status", { unique: false });
          store.createIndex("timestamp", "timestamp", { unique: false });
          store.createIndex("table", "table", { unique: false });
          store.createIndex("tenant_id", "metadata.tenant_id", { unique: false });
        }
      };
    });

    this.db = await this.initPromise;
    return this.db;
  }

  /**
   * Add an operation to the queue
   */
  async addOperation(operation: Omit<QueuedOperation, "id" | "timestamp" | "retries" | "status">): Promise<string> {
    const db = await this.init();
    const id = `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;

    const queuedOp: QueuedOperation = {
      ...operation,
      id,
      timestamp: Date.now(),
      retries: 0,
      status: "pending",
    };

    return addToDB(db, queuedOp);
  }

  /**
   * Get all pending operations
   */
  async getPendingOperations(tenantId?: string): Promise<QueuedOperation[]> {
    const db = await this.init();
    return getPendingFromDB(db, tenantId);
  }

  /**
   * Get all operations (pending, failed, conflicted)
   */
  async getAllOperations(tenantId?: string): Promise<QueuedOperation[]> {
    const db = await this.init();
    return getAllFromDB(db, tenantId);
  }

  /**
   * Get operations by status
   */
  async getOperationsByStatus(status: QueuedOperation["status"], tenantId?: string): Promise<QueuedOperation[]> {
    const db = await this.init();
    return getByStatusFromDB(db, status, tenantId);
  }

  /**
   * Update operation status
   */
  async updateOperationStatus(
    id: string,
    status: QueuedOperation["status"],
    error?: string,
    serverVersion?: unknown,
    conflictResolution?: ConflictResolutionStrategy
  ): Promise<void> {
    const db = await this.init();
    return updateStatusInDB(db, id, status, error, serverVersion, conflictResolution);
  }

  /**
   * Read-modify-write an operation record, merging the given patch fields.
   * Used by manual conflict resolution to persist the resolved `data` payload.
   * The operation `id` (primary key) cannot be changed by the patch.
   */
  async updateOperation(id: string, patch: Partial<QueuedOperation>): Promise<void> {
    const db = await this.init();
    return updateOperationInDB(db, id, patch);
  }

  /**
   * Remove an operation from the queue
   */
  async removeOperation(id: string): Promise<void> {
    const db = await this.init();
    return removeFromDB(db, id);
  }

  /**
   * Remove multiple operations
   */
  async removeOperations(ids: string[]): Promise<void> {
    const db = await this.init();
    return removeManyFromDB(db, ids);
  }

  /**
   * Clear all operations (useful for logout)
   */
  async clearAll(tenantId?: string): Promise<void> {
    const db = await this.init();
    if (tenantId) {
      const ops = await this.getAllOperations(tenantId);
      await this.removeOperations(ops.map((op) => op.id));
    } else {
      return clearAllFromDB(db);
    }
  }

  /**
   * Get operation count by status
   */
  async getCountByStatus(status: QueuedOperation["status"], tenantId?: string): Promise<number> {
    const ops = await this.getOperationsByStatus(status, tenantId);
    return ops.length;
  }

  /**
   * Get total pending count
   */
  async getPendingCount(tenantId?: string): Promise<number> {
    return this.getCountByStatus("pending", tenantId);
  }
}

export const offlineQueue = new OfflineQueueManager();
