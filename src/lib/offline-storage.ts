// IndexedDB wrapper for offline data caching
const DB_NAME = 'BrightPathDB';
const DB_VERSION = 1;

interface CachedData {
    key: string;
    data: unknown;
    timestamp: number;
    expiresAt?: number;
    [key: string]: unknown;  // Index signature for Record compatibility
}

interface PendingOperation {
    id?: number;
    type: 'POST' | 'PUT' | 'DELETE' | 'PATCH';
    url: string;
    data?: Record<string, unknown>;
    timestamp: number;
    [key: string]: unknown;  // Index signature for Record compatibility
}

class OfflineStorage {
    private db: IDBDatabase | null = null;

    async init(): Promise<void> {
        return new Promise((resolve, reject) => {
            const request = indexedDB.open(DB_NAME, DB_VERSION);

            request.onerror = () => reject(request.error);
            request.onsuccess = () => {
                this.db = request.result;
                resolve();
            };

            request.onupgradeneeded = (event) => {
                const db = (event.target as IDBOpenDBRequest).result;

                // Students store
                if (!db.objectStoreNames.contains('students')) {
                    db.createObjectStore('students', { keyPath: 'id' });
                }

                // Grades store
                if (!db.objectStoreNames.contains('grades')) {
                    db.createObjectStore('grades', { keyPath: 'id' });
                }

                // Attendance store
                if (!db.objectStoreNames.contains('attendance')) {
                    db.createObjectStore('attendance', { keyPath: 'id' });
                }

                // Guardians store
                if (!db.objectStoreNames.contains('guardians')) {
                    db.createObjectStore('guardians', { keyPath: 'id' });
                }

                // Cached API responses
                if (!db.objectStoreNames.contains('apiCache')) {
                    const cacheStore = db.createObjectStore('apiCache', { keyPath: 'key' });
                    cacheStore.createIndex('timestamp', 'timestamp', { unique: false });
                }

                // Pending operations queue
                if (!db.objectStoreNames.contains('pendingOps')) {
                    const opsStore = db.createObjectStore('pendingOps', {
                        keyPath: 'id',
                        autoIncrement: true
                    });
                    opsStore.createIndex('timestamp', 'timestamp', { unique: false });
                }
            };
        });
    }

    async set(storeName: string, data: Record<string, unknown>): Promise<void> {
        if (!this.db) await this.init();

        return new Promise((resolve, reject) => {
            const transaction = this.db!.transaction([storeName], 'readwrite');
            const store = transaction.objectStore(storeName);
            const request = store.put(data);

            request.onsuccess = () => resolve();
            request.onerror = () => reject(request.error);
        });
    }

    async get(storeName: string, key: string): Promise<unknown> {
        if (!this.db) await this.init();

        return new Promise((resolve, reject) => {
            const transaction = this.db!.transaction([storeName], 'readonly');
            const store = transaction.objectStore(storeName);
            const request = store.get(key);

            request.onsuccess = () => resolve(request.result);
            request.onerror = () => reject(request.error);
        });
    }

    async getAll(storeName: string): Promise<unknown[]> {
        if (!this.db) await this.init();

        return new Promise((resolve, reject) => {
            const transaction = this.db!.transaction([storeName], 'readonly');
            const store = transaction.objectStore(storeName);
            const request = store.getAll();

            request.onsuccess = () => resolve(request.result || []);
            request.onerror = () => reject(request.error);
        });
    }

    async delete(storeName: string, key: string): Promise<void> {
        if (!this.db) await this.init();

        return new Promise((resolve, reject) => {
            const transaction = this.db!.transaction([storeName], 'readwrite');
            const store = transaction.objectStore(storeName);
            const request = store.delete(key);

            request.onsuccess = () => resolve();
            request.onerror = () => reject(request.error);
        });
    }

    // Cache API responses with TTL
    async cacheApiResponse(url: string, data: unknown, ttlMinutes: number = 60): Promise<void> {
        const cacheData: CachedData = {
            key: url,
            data,
            timestamp: Date.now(),
            expiresAt: Date.now() + (ttlMinutes * 60 * 1000),
        };
        return this.set('apiCache', cacheData);
    }

    async getCachedApiResponse(url: string): Promise<unknown | null> {
        const cached = await this.get('apiCache', url) as CachedData | undefined;
        if (!cached) return null;

        // Check if expired
        if (cached.expiresAt && Date.now() > cached.expiresAt) {
            await this.delete('apiCache', url);
            return null;
        }

        return cached.data;
    }

    // Queue operations for background sync
    async queueOperation(operation: Omit<PendingOperation, 'timestamp'>): Promise<void> {
        const op = {
            ...operation,
            timestamp: Date.now(),
        };
        return this.set('pendingOps', op);
    }

    async getPendingOperations(): Promise<PendingOperation[]> {
        return this.getAll('pendingOps') as Promise<PendingOperation[]>;
    }

    async clearPendingOperation(id: number): Promise<void> {
        return this.delete('pendingOps', id.toString());
    }
}

export const offlineStorage = new OfflineStorage();
