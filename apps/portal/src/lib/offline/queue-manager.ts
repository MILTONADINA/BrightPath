import { openDB, DBSchema, IDBPDatabase } from 'idb';
import { prodConsole } from "@/lib/production-logger";
import {
  replayRequest,
  notifyFailed,
  OFFLINE_SYNC_FAILED_EVENT,
  type QueuedRequest,
} from "./offline-replay";

export { OFFLINE_SYNC_FAILED_EVENT };

interface OfflineDB extends DBSchema {
  requests: {
    key: string;
    value: QueuedRequest;
  };
  // Dead-letter store: ops that exhausted their retry budget land here instead
  // of being silently deleted (audit F-037) — surfaced to the user / retryable.
  deadLetter: {
    key: string;
    value: QueuedRequest;
  };
  cache: {
    key: string;
    value: {
      key: string;
      data: unknown;
      timestamp: number;
      expiresAt: number;
    };
  };
}

class OfflineQueueManager {
  private db: IDBPDatabase<OfflineDB> | null = null;
  private processing = false;
  private initialized = false;
  private onlineHandler: (() => void) | null = null;
  private cleanupIntervalId: ReturnType<typeof setInterval> | null = null;

  async init() {
    // Guard against double-initialization
    if (this.initialized) return;

    this.db = await openDB<OfflineDB>('offline-queue', 2, {
      upgrade(db) {
        // Store for pending requests
        if (!db.objectStoreNames.contains('requests')) {
          db.createObjectStore('requests', { keyPath: 'id' });
        }
        // Dead-letter store for permanently-failed ops (audit F-037)
        if (!db.objectStoreNames.contains('deadLetter')) {
          db.createObjectStore('deadLetter', { keyPath: 'id' });
        }
        // Store for cached data
        if (!db.objectStoreNames.contains('cache')) {
          db.createObjectStore('cache', { keyPath: 'key' });
        }
      },
    });

    // Listen for online event
    this.onlineHandler = () => {
      this.drainQueue();
    };
    window.addEventListener('online', this.onlineHandler);

    this.initialized = true;

    // Process queue on init if online
    if (navigator.onLine) {
      this.drainQueue();
    }
  }

  /**
   * Cleanup resources (event listeners, intervals)
   */
  destroy() {
    if (this.onlineHandler) {
      window.removeEventListener('online', this.onlineHandler);
      this.onlineHandler = null;
    }
    if (this.cleanupIntervalId) {
      clearInterval(this.cleanupIntervalId);
      this.cleanupIntervalId = null;
    }
    this.initialized = false;
  }

  /**
   * Add a request to the offline queue
   */
  async addRequest(
    url: string,
    options: RequestInit = {}
  ): Promise<string> {
    if (!this.db) await this.init();

    const id = crypto.randomUUID();
    const request = {
      id,
      url,
      method: options.method || 'GET',
      headers: options.headers as Record<string, string> || {},
      body: options.body ? String(options.body) : null,
      timestamp: Date.now(),
      retryCount: 0,
    };

    await this.db!.put('requests', request);

    // Try to process immediately if online
    if (navigator.onLine) {
      setTimeout(() => this.drainQueue(), 0);
    }

    return id;
  }

  /** Fire-and-forget drain for event/timer callbacks; failures are logged, not unhandled. */
  private drainQueue(): void {
    this.processQueue().catch((error: unknown) => {
      prodConsole.error('[Offline Queue] Queue processing failed:', error);
    });
  }

  /**
   * Process all pending requests in the queue.
   *
   * Auth-aware (F-037): each replay uses a freshly-resolved token, an auth
   * failure (401/403) triggers ONE refresh-and-retry that does NOT consume the
   * retry budget, and ops that exhaust their retries are dead-lettered (and
   * surfaced) — never silently deleted.
   */
  async processQueue(): Promise<void> {
    if (!this.db) await this.init();
    if (this.processing) return;
    if (!navigator.onLine) {
      return;
    }

    this.processing = true;
    let newlyDeadLettered = 0;

    try {
      const requests = await this.db!.getAll('requests');

      for (const request of requests) {
        const outcome = await replayRequest(request);
        if (outcome.kind === 'success') {
          await this.db!.delete('requests', request.id);
        } else if (outcome.kind === 'retry') {
          request.retryCount++;
          if (request.retryCount < 3) {
            await this.db!.put('requests', request);
          } else {
            await this.deadLetter(request);
            newlyDeadLettered++;
          }
        }
        // 'unauthorized' and 'error' keep the op pending without burning a retry.
      }
    } finally {
      this.processing = false;
      if (newlyDeadLettered > 0) notifyFailed(newlyDeadLettered);
    }
  }

  /** Move a permanently-failed op to the dead-letter store (never delete). */
  private async deadLetter(request: QueuedRequest): Promise<void> {
    request.failedAt = Date.now();
    await this.db!.put('deadLetter', request);
    await this.db!.delete('requests', request.id);
    prodConsole.error(
      `[Offline Queue] Request ${request.id} dead-lettered after 3 retries (${request.lastError ?? 'unknown'})`
    );
  }

  /** Number of permanently-failed (dead-lettered) ops awaiting attention. */
  async getDeadLetterCount(): Promise<number> {
    if (!this.db) await this.init();
    return (await this.db!.getAll('deadLetter')).length;
  }

  /** Re-queue all dead-lettered ops for another drain attempt (user retry). */
  async retryDeadLettered(): Promise<void> {
    if (!this.db) await this.init();
    const failed = await this.db!.getAll('deadLetter');
    for (const op of failed) {
      op.retryCount = 0;
      delete op.failedAt;
      await this.db!.put('requests', op);
      await this.db!.delete('deadLetter', op.id);
    }
    if (failed.length > 0) await this.processQueue();
  }

  /**
   * Get number of pending requests
   */
  async getPendingCount(): Promise<number> {
    if (!this.db) await this.init();
    const requests = await this.db!.getAll('requests');
    return requests.length;
  }

  /**
   * Clear all pending requests
   */
  async clearQueue(): Promise<void> {
    if (!this.db) await this.init();
    await this.db!.clear('requests');
  }

  /**
   * Cache data for offline access
   */
  async cacheData(key: string, data: unknown, ttlSeconds: number = 3600): Promise<void> {
    if (!this.db) await this.init();

    const cacheEntry = {
      key,
      data,
      timestamp: Date.now(),
      expiresAt: Date.now() + (ttlSeconds * 1000),
    };

    await this.db!.put('cache', cacheEntry);
  }

  /**
   * Get cached data
   */
  async getCachedData<T = unknown>(key: string): Promise<T | null> {
    if (!this.db) await this.init();

    const entry = await this.db!.get('cache', key);
    if (!entry) return null;

    // Check if expired
    if (Date.now() > entry.expiresAt) {
      await this.db!.delete('cache', key);
      return null;
    }

    return entry.data as T;
  }

  /**
   * Start periodic cache cleanup (every hour)
   */
  startCacheCleanup() {
    if (this.cleanupIntervalId) return; // Already running
    this.cleanupIntervalId = setInterval(() => {
      this.cleanupCache().catch((error: unknown) => {
        prodConsole.error('[Offline Queue] Cache cleanup failed:', error);
      });
    }, 60 * 60 * 1000);
  }

  /**
   * Clear expired cache entries
   */
  async cleanupCache(): Promise<void> {
    if (!this.db) await this.init();

    const entries = await this.db!.getAll('cache');
    const now = Date.now();

    for (const entry of entries) {
      if (now > entry.expiresAt) {
        await this.db!.delete('cache', entry.key);
      }
    }
  }
}

// Singleton instance
export const offlineQueue = new OfflineQueueManager();

// Auto-initialize
if (typeof window !== 'undefined') {
  offlineQueue.init().catch((error: unknown) => {
    prodConsole.error('[Offline Queue] Initialization failed:', error);
  });

  // Cleanup cache every hour
  offlineQueue.startCacheCleanup();
}
