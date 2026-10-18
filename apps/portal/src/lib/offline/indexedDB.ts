/**
 * IndexedDB Setup for Offline Storage — CANONICAL IMPLEMENTATION
 *
 * This is the authoritative IndexedDB module for the offline-first architecture.
 * Uses the 'idb' library for a typed, promise-based IndexedDB API.
 * Database name: 'brightpath-offline'
 *
 * Related modules in this directory:
 *   - sync-service.ts   — DataSyncService (preload, queueAction, processSyncQueue)
 *   - syncQueue.ts      — Lower-level queue helpers (queueOperation, processSyncQueue)
 *   - background-sync.ts — Service Worker background sync registration
 *   - queue-manager.ts  — HTTP-request-level queue (OfflineQueueManager)
 *   - cache-strategy.ts — Service Worker cache strategy config
 *
 * Additional modules in this directory for specific consumers:
 *   - offlineStorage.ts  → used by useOfflineQuery hook (portal PWA layer)
 *   - offline-storage.ts → used by api-offline.ts (Axios caching layer)
 *   - offlineQueue.ts    → used by useOfflineSync hook and conflict UI
 *   - src/lib/offlineMode.ts → connectivity state + useIsOnline() React hook (kept in lib/)
 */

import { openDB, DBSchema, IDBPDatabase, type StoreNames } from 'idb';

// Database schema
interface BrightPathDB extends DBSchema {
    // Cached entities
    students: {
        key: string;
        value: Record<string, unknown>;
        indexes: { 'by-organization': string; 'by-status': string };
    };
    attendance: {
        key: string;
        value: Record<string, unknown>;
        indexes: { 'by-class-date': string };
    };
    grades: {
        key: string;
        value: Record<string, unknown>;
        indexes: { 'by-student': string };
    };
    invoices: {
        key: string;
        value: Record<string, unknown>;
        indexes: { 'by-student': string };
    };
    messages: {
        key: string;
        value: Record<string, unknown>;
        indexes: { 'by-recipient': string };
    };

    // Sync queue for offline operations
    syncQueue: {
        key: string;
        value: {
            id: string;
            operation: 'create' | 'update' | 'delete';
            table: string;
            data: Record<string, unknown>;
            timestamp: number;
            retryCount: number;
            status: 'pending' | 'syncing' | 'failed' | 'completed';
            error?: string;
        };
        indexes: { 'by-status': string; 'by-timestamp': number };
    };

    // Metadata
    metadata: {
        key: string;
        value: {
            key: string;
            value: unknown;
            updatedAt: number;
        };
    };
}

const DB_NAME = 'brightpath-offline';
const DB_VERSION = 1;

let dbInstance: IDBPDatabase<BrightPathDB> | null = null;

/**
 * Initialize IndexedDB
 */
export async function initDB(): Promise<IDBPDatabase<BrightPathDB>> {
    if (dbInstance) return dbInstance;

    dbInstance = await openDB<BrightPathDB>(DB_NAME, DB_VERSION, {
        upgrade(db) {
            // Students store
            if (!db.objectStoreNames.contains('students')) {
                const studentsStore = db.createObjectStore('students', { keyPath: 'id' });
                studentsStore.createIndex('by-organization', 'organization_id');
                studentsStore.createIndex('by-status', 'current_status');
            }

            // Attendance store
            if (!db.objectStoreNames.contains('attendance')) {
                const attendanceStore = db.createObjectStore('attendance', { keyPath: 'id' });
                attendanceStore.createIndex('by-class-date', ['class_id', 'date']);
            }

            // Grades store
            if (!db.objectStoreNames.contains('grades')) {
                const gradesStore = db.createObjectStore('grades', { keyPath: 'id' });
                gradesStore.createIndex('by-student', 'student_id');
            }

            // Invoices store
            if (!db.objectStoreNames.contains('invoices')) {
                const invoicesStore = db.createObjectStore('invoices', { keyPath: 'id' });
                invoicesStore.createIndex('by-student', 'student_id');
            }

            // Messages store
            if (!db.objectStoreNames.contains('messages')) {
                const messagesStore = db.createObjectStore('messages', { keyPath: 'id' });
                messagesStore.createIndex('by-recipient', 'recipient_id');
            }

            // Sync queue
            if (!db.objectStoreNames.contains('syncQueue')) {
                const syncStore = db.createObjectStore('syncQueue', { keyPath: 'id' });
                syncStore.createIndex('by-status', 'status');
                syncStore.createIndex('by-timestamp', 'timestamp');
            }

            // Metadata
            if (!db.objectStoreNames.contains('metadata')) {
                db.createObjectStore('metadata', { keyPath: 'key' });
            }
        },
    });

    return dbInstance;
}

/**
 * Get database instance
 */
export async function getDB(): Promise<IDBPDatabase<BrightPathDB>> {
    if (!dbInstance) {
        return await initDB();
    }
    return dbInstance;
}

/**
 * Generic cache operations
 */
export class OfflineCache {
    /**
     * Save entity to cache
     */
    static async save<T extends StoreNames<BrightPathDB>>(
        storeName: T,
        data: BrightPathDB[T]['value']
    ): Promise<void> {
        const db = await getDB();
        await db.put(storeName, data);
    }

    /**
     * Save multiple entities
     */
    static async saveMany<T extends StoreNames<BrightPathDB>>(
        storeName: T,
        items: BrightPathDB[T]['value'][]
    ): Promise<void> {
        const db = await getDB();
        const tx = db.transaction(storeName, 'readwrite');
        await Promise.all(items.map(item => tx.store.put(item)));
        await tx.done;
    }

    /**
     * Get entity from cache
     */
    static async get<T extends StoreNames<BrightPathDB>>(
        storeName: T,
        id: string
    ): Promise<BrightPathDB[T]['value'] | undefined> {
        const db = await getDB();
        return await db.get(storeName, id);
    }

    /**
     * Get all entities from cache
     */
    static async getAll<T extends StoreNames<BrightPathDB>>(
        storeName: T
    ): Promise<BrightPathDB[T]['value'][]> {
        const db = await getDB();
        return await db.getAll(storeName);
    }

    /**
     * Delete entity from cache
     */
    static async delete<T extends StoreNames<BrightPathDB>>(
        storeName: T,
        id: string
    ): Promise<void> {
        const db = await getDB();
        await db.delete(storeName, id);
    }

    /**
     * Clear entire store
     */
    static async clear<T extends StoreNames<BrightPathDB>>(
        storeName: T
    ): Promise<void> {
        const db = await getDB();
        await db.clear(storeName);
    }
}

/**
 * Metadata operations
 */
export class MetadataStore {
    /**
     * Set metadata value
     */
    static async set(key: string, value: unknown): Promise<void> {
        const db = await getDB();
        await db.put('metadata', {
            key,
            value,
            updatedAt: Date.now(),
        });
    }

    /**
     * Get metadata value
     */
    static async get(key: string): Promise<unknown | undefined> {
        const db = await getDB();
        const record = await db.get('metadata', key);
        return record?.value;
    }

    /**
     * Get last sync timestamp
     */
    static async getLastSync(table: string): Promise<number | null> {
        const value = await this.get(`last_sync_${table}`);
        return typeof value === 'number' && Number.isFinite(value) ? value : null;
    }

    /**
     * Set last sync timestamp
     */
    static async setLastSync(table: string): Promise<void> {
        await this.set(`last_sync_${table}`, Date.now());
    }
}

/**
 * Check if app is online
 */
export function isOnline(): boolean {
    return navigator.onLine;
}

/**
 * Listen for online/offline events
 */
export function setupConnectivityListeners(
    onOnline: () => void,
    onOffline: () => void
): () => void {
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);

    return () => {
        window.removeEventListener('online', onOnline);
        window.removeEventListener('offline', onOffline);
    };
}
