/**
 * Offline Storage using IndexedDB
 * Provides persistent offline storage for application data.
 *
 * PWA-layer offline storage for the admin portal, used by useOfflineQuery hook.
 * For new offline-first features, prefer indexedDB.ts (OfflineCache) and
 * sync-service.ts (DataSyncService) in this directory.
 */

import { prodConsole } from "@/lib/production-logger";
import { DB_NAME, DB_VERSION, STORES, type StoreName } from "./constants";
import {
  getFromStore,
  getAllFromStore,
  getUnsyncedFromStore,
} from "./storage-read";
import {
  setInStore,
  setManyInStore,
  deleteFromStore,
  clearStoreData,
  markSyncedInStore,
} from "./storage-write";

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
    return getFromStore<T>(this.db, storeName, key);
  }

  /**
   * Get all values from a store
   */
  async getAll<T>(storeName: StoreName, tenantId?: string): Promise<T[]> {
    await this.init();
    if (!this.db) throw new Error("Database not initialized");
    return getAllFromStore<T>(this.db, storeName, tenantId);
  }

  /**
   * Set a value in the store
   */
  async set<T extends { id: string }>(storeName: StoreName, value: T): Promise<void> {
    await this.init();
    if (!this.db) throw new Error("Database not initialized");
    return setInStore(this.db, storeName, value);
  }

  /**
   * Set multiple values in the store
   */
  async setMany<T extends { id: string }>(storeName: StoreName, values: T[]): Promise<void> {
    await this.init();
    if (!this.db) throw new Error("Database not initialized");
    return setManyInStore(this.db, storeName, values);
  }

  /**
   * Delete a value from the store
   */
  async delete(storeName: StoreName, key: string): Promise<void> {
    await this.init();
    if (!this.db) throw new Error("Database not initialized");
    return deleteFromStore(this.db, storeName, key);
  }

  /**
   * Clear all data from a store
   */
  async clear(storeName: StoreName): Promise<void> {
    await this.init();
    if (!this.db) throw new Error("Database not initialized");
    return clearStoreData(this.db, storeName);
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
    return getUnsyncedFromStore<T>(this.db, storeName);
  }

  /**
   * Mark items as synced
   */
  async markSynced(storeName: StoreName, ids: string[]): Promise<void> {
    await this.init();
    if (!this.db) throw new Error("Database not initialized");
    return markSyncedInStore(this.db, storeName, ids);
  }
}

export const offlineStorage = new OfflineStorage();
