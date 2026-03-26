/**
 * Offline Storage using IndexedDB
 * Provides persistent offline storage for application data
 *
 * NOTE: This is the PWA-layer offline storage for the admin portal.
 * The canonical offline module for the full offline-first implementation
 * lives in src/lib/offline/ (indexedDB.ts, sync-service.ts, syncQueue.ts,
 * background-sync.ts, cache-strategy.ts). Use those modules for new offline
 * features. This file is kept for existing consumers (useOfflineQuery hook).
 */

import { prodConsole } from "@/lib/production-logger";

const DB_NAME = "BrightPathOfflineDB";
const DB_VERSION = 1;

// Store names for different data types
export const STORES = {
  STUDENTS: "students",
  GRADES: "grades",
  ATTENDANCE: "attendance",
  INVOICES: "invoices",
  COURSES: "courses",
  CLASSES: "classes",
  TEACHERS: "teachers",
  METADATA: "metadata",
} as const;

type StoreName = typeof STORES[keyof typeof STORES];

class OfflineStorage {
  private db: IDBDatabase | null = null;
  private initPromise: Promise<void> | null = null;

  /**
   * Initialize the IndexedDB database
   */
  async init(): Promise<void> {
    if (this.db) return;
    if (this.initPromise) return this.initPromise;

    this.initPromise = new Promise((resolve, reject) => {
      const request = indexedDB.open(DB_NAME, DB_VERSION);

      request.onerror = () => {
        prodConsole.error("Failed to open IndexedDB:", request.error);
        reject(request.error);
      };

      request.onsuccess = () => {
        this.db = request.result;
        prodConsole.log("IndexedDB initialized successfully");
        resolve();
      };

      request.onupgradeneeded = (event) => {
        const db = (event.target as IDBOpenDBRequest).result;

        // Create object stores
        Object.values(STORES).forEach((storeName) => {
          if (!db.objectStoreNames.contains(storeName)) {
            const store = db.createObjectStore(storeName, {
              keyPath: "id",
              autoIncrement: false,
            });

            // Create indexes for common queries
            store.createIndex("tenant_id", "tenant_id", { unique: false });
            store.createIndex("updated_at", "updated_at", { unique: false });
            store.createIndex("synced", "synced", { unique: false });
          }
        });

        prodConsole.log("IndexedDB schema upgraded to version", DB_VERSION);
      };
    });

    return this.initPromise;
  }

  /**
   * Get a value from the store
   */
  async get<T>(storeName: StoreName, key: string): Promise<T | null> {
    await this.init();
    if (!this.db) throw new Error("Database not initialized");

    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction([storeName], "readonly");
      const store = transaction.objectStore(storeName);
      const request = store.get(key);

      request.onsuccess = () => resolve(request.result || null);
      request.onerror = () => {
        prodConsole.error(`Failed to get ${key} from ${storeName}:`, request.error);
        reject(request.error);
      };
    });
  }

  /**
   * Get all values from a store
   */
  async getAll<T>(storeName: StoreName, tenantId?: string): Promise<T[]> {
    await this.init();
    if (!this.db) throw new Error("Database not initialized");

    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction([storeName], "readonly");
      const store = transaction.objectStore(storeName);

      let request: IDBRequest;

      if (tenantId) {
        const index = store.index("tenant_id");
        request = index.getAll(tenantId);
      } else {
        request = store.getAll();
      }

      request.onsuccess = () => resolve(request.result || []);
      request.onerror = () => {
        prodConsole.error(`Failed to get all from ${storeName}:`, request.error);
        reject(request.error);
      };
    });
  }

  /**
   * Set a value in the store
   */
  async set<T extends { id: string }>(storeName: StoreName, value: T): Promise<void> {
    await this.init();
    if (!this.db) throw new Error("Database not initialized");

    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction([storeName], "readwrite");
      const store = transaction.objectStore(storeName);

      // Add metadata
      const dataWithMetadata = {
        ...value,
        updated_at: new Date().toISOString(),
        synced: false,
      };

      const request = store.put(dataWithMetadata);

      request.onsuccess = () => resolve();
      request.onerror = () => {
        prodConsole.error(`Failed to set in ${storeName}:`, request.error);
        reject(request.error);
      };
    });
  }

  /**
   * Set multiple values in the store
   */
  async setMany<T extends { id: string }>(storeName: StoreName, values: T[]): Promise<void> {
    await this.init();
    if (!this.db) throw new Error("Database not initialized");

    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction([storeName], "readwrite");
      const store = transaction.objectStore(storeName);

      let completedCount = 0;
      let hasError = false;

      values.forEach((value) => {
        const dataWithMetadata = {
          ...value,
          updated_at: new Date().toISOString(),
          synced: false,
        };

        const request = store.put(dataWithMetadata);

        request.onsuccess = () => {
          completedCount++;
          if (completedCount === values.length && !hasError) {
            resolve();
          }
        };

        request.onerror = () => {
          if (!hasError) {
            hasError = true;
            prodConsole.error(`Failed to set many in ${storeName}:`, request.error);
            reject(request.error);
          }
        };
      });
    });
  }

  /**
   * Delete a value from the store
   */
  async delete(storeName: StoreName, key: string): Promise<void> {
    await this.init();
    if (!this.db) throw new Error("Database not initialized");

    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction([storeName], "readwrite");
      const store = transaction.objectStore(storeName);
      const request = store.delete(key);

      request.onsuccess = () => resolve();
      request.onerror = () => {
        prodConsole.error(`Failed to delete ${key} from ${storeName}:`, request.error);
        reject(request.error);
      };
    });
  }

  /**
   * Clear all data from a store
   */
  async clear(storeName: StoreName): Promise<void> {
    await this.init();
    if (!this.db) throw new Error("Database not initialized");

    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction([storeName], "readwrite");
      const store = transaction.objectStore(storeName);
      const request = store.clear();

      request.onsuccess = () => {
        prodConsole.log(`Cleared store: ${storeName}`);
        resolve();
      };
      request.onerror = () => {
        prodConsole.error(`Failed to clear ${storeName}:`, request.error);
        reject(request.error);
      };
    });
  }

  /**
   * Clear all offline data (useful for logout)
   */
  async clearAll(): Promise<void> {
    await this.init();
    if (!this.db) throw new Error("Database not initialized");

    const promises = Object.values(STORES).map((storeName) => this.clear(storeName));
    await Promise.all(promises);
    prodConsole.log("All offline data cleared");
  }

  /**
   * Get unsynced items from a store
   */
  async getUnsynced<T>(storeName: StoreName): Promise<T[]> {
    await this.init();
    if (!this.db) throw new Error("Database not initialized");

    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction([storeName], "readonly");
      const store = transaction.objectStore(storeName);
      const index = store.index("synced");
      const request = index.getAll(false);

      request.onsuccess = () => resolve(request.result || []);
      request.onerror = () => {
        prodConsole.error(`Failed to get unsynced from ${storeName}:`, request.error);
        reject(request.error);
      };
    });
  }

  /**
   * Mark items as synced
   */
  async markSynced(storeName: StoreName, ids: string[]): Promise<void> {
    await this.init();
    if (!this.db) throw new Error("Database not initialized");

    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction([storeName], "readwrite");
      const store = transaction.objectStore(storeName);

      let completedCount = 0;
      let hasError = false;

      ids.forEach((id) => {
        const getRequest = store.get(id);

        getRequest.onsuccess = () => {
          const data = getRequest.result;
          if (data) {
            data.synced = true;
            data.synced_at = new Date().toISOString();

            const putRequest = store.put(data);

            putRequest.onsuccess = () => {
              completedCount++;
              if (completedCount === ids.length && !hasError) {
                resolve();
              }
            };

            putRequest.onerror = () => {
              if (!hasError) {
                hasError = true;
                reject(putRequest.error);
              }
            };
          } else {
            completedCount++;
            if (completedCount === ids.length && !hasError) {
              resolve();
            }
          }
        };

        getRequest.onerror = () => {
          if (!hasError) {
            hasError = true;
            reject(getRequest.error);
          }
        };
      });
    });
  }
}

export const offlineStorage = new OfflineStorage();

