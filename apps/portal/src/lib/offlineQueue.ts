/**
 * Offline Queue Manager using IndexedDB
 * Provides persistent operation queue with conflict resolution.
 *
 * NOTE: This is the primary queue implementation used by the useOfflineSync hook,
 * ConflictResolutionDialog, and SyncStatusPanel. It stores operations in its own
 * "BrightPathOfflineQueue" IndexedDB database.
 *
 * The canonical offline module directory is src/lib/offline/. New offline-first
 * features should use src/lib/offline/sync-service.ts (DataSyncService) which
 * uses the "brightpath-offline" database defined in src/lib/offline/indexedDB.ts.
 * This file is kept for existing consumers.
 */

import { prodConsole } from "@/lib/production-logger";

const DB_NAME = "BrightPathOfflineQueue";
const DB_VERSION = 1;
const QUEUE_STORE = "operations";

export type ConflictResolutionStrategy = "last-write-wins" | "server-wins" | "client-wins" | "manual";

export interface QueuedOperation {
  id: string;
  type: "create" | "update" | "delete";
  table: string;
  data: unknown;
  timestamp: number;
  retries: number;
  lastError?: string;
  status: "pending" | "syncing" | "failed" | "conflicted";
  conflictResolution?: ConflictResolutionStrategy;
  serverVersion?: unknown;
  metadata?: {
    tenant_id?: string;
    school_id?: string;
    user_id?: string;
    description?: string;
  };
}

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

    return new Promise((resolve, reject) => {
      const tx = db.transaction([QUEUE_STORE], "readwrite");
      const store = tx.objectStore(QUEUE_STORE);
      const request = store.add(queuedOp);

      request.onsuccess = () => {
        prodConsole.log(`Queued operation ${id} for table ${operation.table}`);
        resolve(id);
      };

      request.onerror = () => {
        prodConsole.error(`Failed to queue operation ${id}:`, request.error);
        reject(request.error);
      };
    });
  }

  /**
   * Get all pending operations
   */
  async getPendingOperations(tenantId?: string): Promise<QueuedOperation[]> {
    const db = await this.init();
    return new Promise((resolve, reject) => {
      const tx = db.transaction([QUEUE_STORE], "readonly");
      const store = tx.objectStore(QUEUE_STORE);
      const index = store.index("status");
      const request = index.getAll("pending");

      request.onsuccess = () => {
        let results = (request.result || []) as QueuedOperation[];
        if (tenantId) {
          results = results.filter((op) => op.metadata?.tenant_id === tenantId);
        }
        resolve(results);
      };

      request.onerror = () => {
        prodConsole.error("Failed to get pending operations:", request.error);
        reject(request.error);
      };
    });
  }

  /**
   * Get all operations (pending, failed, conflicted)
   */
  async getAllOperations(tenantId?: string): Promise<QueuedOperation[]> {
    const db = await this.init();
    return new Promise((resolve, reject) => {
      const tx = db.transaction([QUEUE_STORE], "readonly");
      const store = tx.objectStore(QUEUE_STORE);
      const request = tenantId
        ? store.index("tenant_id").getAll(tenantId)
        : store.getAll();

      request.onsuccess = () => {
        resolve((request.result || []) as QueuedOperation[]);
      };

      request.onerror = () => {
        prodConsole.error("Failed to get all operations:", request.error);
        reject(request.error);
      };
    });
  }

  /**
   * Get operations by status
   */
  async getOperationsByStatus(status: QueuedOperation["status"], tenantId?: string): Promise<QueuedOperation[]> {
    const db = await this.init();
    return new Promise((resolve, reject) => {
      const tx = db.transaction([QUEUE_STORE], "readonly");
      const store = tx.objectStore(QUEUE_STORE);
      const index = store.index("status");
      const request = index.getAll(status);

      request.onsuccess = () => {
        let results = (request.result || []) as QueuedOperation[];
        if (tenantId) {
          results = results.filter((op) => op.metadata?.tenant_id === tenantId);
        }
        resolve(results);
      };

      request.onerror = () => {
        prodConsole.error("Failed to get operations by status:", request.error);
        reject(request.error);
      };
    });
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
    return new Promise((resolve, reject) => {
      const tx = db.transaction([QUEUE_STORE], "readwrite");
      const store = tx.objectStore(QUEUE_STORE);
      const getRequest = store.get(id);

      getRequest.onsuccess = () => {
        const op = getRequest.result as QueuedOperation | undefined;
        if (!op) {
          reject(new Error(`Operation ${id} not found`));
          return;
        }

        op.status = status;
        if (error) op.lastError = error;
        if (serverVersion) op.serverVersion = serverVersion;
        if (conflictResolution) op.conflictResolution = conflictResolution;
        if (status === "syncing") {
          op.retries += 1;
        }

        const putRequest = store.put(op);
        putRequest.onsuccess = () => resolve();
        putRequest.onerror = () => {
          prodConsole.error(`Failed to update operation ${id}:`, putRequest.error);
          reject(putRequest.error);
        };
      };

      getRequest.onerror = () => {
        prodConsole.error(`Failed to get operation ${id}:`, getRequest.error);
        reject(getRequest.error);
      };
    });
  }

  /**
   * Remove an operation from the queue
   */
  async removeOperation(id: string): Promise<void> {
    const db = await this.init();
    return new Promise((resolve, reject) => {
      const tx = db.transaction([QUEUE_STORE], "readwrite");
      const store = tx.objectStore(QUEUE_STORE);
      const request = store.delete(id);

      request.onsuccess = () => resolve();
      request.onerror = () => {
        prodConsole.error(`Failed to remove operation ${id}:`, request.error);
        reject(request.error);
      };
    });
  }

  /**
   * Remove multiple operations
   */
  async removeOperations(ids: string[]): Promise<void> {
    const db = await this.init();
    return new Promise((resolve, reject) => {
      const tx = db.transaction([QUEUE_STORE], "readwrite");
      const store = tx.objectStore(QUEUE_STORE);

      let completed = 0;
      let hasError = false;

      ids.forEach((id) => {
        const request = store.delete(id);
        request.onsuccess = () => {
          completed++;
          if (completed === ids.length && !hasError) {
            resolve();
          }
        };
        request.onerror = () => {
          if (!hasError) {
            hasError = true;
            prodConsole.error(`Failed to remove operations:`, request.error);
            reject(request.error);
          }
        };
      });
    });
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
      return new Promise((resolve, reject) => {
        const tx = db.transaction([QUEUE_STORE], "readwrite");
        const store = tx.objectStore(QUEUE_STORE);
        const request = store.clear();

        request.onsuccess = () => resolve();
        request.onerror = () => {
          prodConsole.error("Failed to clear operations:", request.error);
          reject(request.error);
        };
      });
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

