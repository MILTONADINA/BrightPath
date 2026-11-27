/**
 * LB-18 (FIRST_SCHOOL_PORTAL_V1 section 6, offline boundary): the portal is
 * online-only. The generic offline mutation queue and its replay were removed,
 * but browsers that ran older builds still hold their IndexedDB databases and
 * localStorage keys, and those can contain queued tenant payloads and request
 * headers. This module deletes that data. main.tsx calls it on every load and
 * flushClientSessionData calls it on logout, so the purge does not depend on a
 * particular user returning to the same browser. Never throws.
 */
import { prodConsole } from "@/lib/production-logger";

/** IndexedDB databases written by the removed queue and by the read caches. */
export const LEGACY_OFFLINE_DB_NAMES = [
  "offline-queue", // removed queue-manager: request headers, incl. bearer tokens
  "BrightPathOfflineQueue", // removed offlineQueue manager: QueuedOperation rows
  "brightpath-offline", // removed indexedDB.ts: sync queue store
  "BrightPathDB", // offline-storage.ts read cache
  "BrightPathOfflineDB", // offlineStorage read cache
  "offlineAppDB", // useOfflineQuery read cache
] as const;

/** localStorage key prefixes written by the removed sync lock. */
export const LEGACY_OFFLINE_STORAGE_PREFIXES = ["brightpath:offline-sync-lock:"] as const;

/** Upper bound on one database deletion so a stuck request cannot hang start-up. */
const DELETE_TIMEOUT_MS = 3000;

function deleteDatabase(factory: IDBFactory, name: string): Promise<void> {
  return new Promise<void>((resolve) => {
    const timer = setTimeout(resolve, DELETE_TIMEOUT_MS);
    const settle = () => {
      clearTimeout(timer);
      resolve();
    };
    try {
      const request = factory.deleteDatabase(name);
      request.onsuccess = settle;
      request.onerror = () => {
        prodConsole.warn(`[offline-purge] could not delete ${name}`);
        settle();
      };
      // Blocked means another tab still holds a connection; the delete stays
      // queued and completes when that connection closes, and the next load retries.
      request.onblocked = () => {
        prodConsole.warn(`[offline-purge] ${name} is open elsewhere; deletion pending`);
        settle();
      };
    } catch (error: unknown) {
      prodConsole.warn(`[offline-purge] delete ${name} threw`, error);
      settle();
    }
  });
}

/** Names of every database of this origin, where the browser can list them; never rejects or hangs. */
function listDatabaseNames(factory: IDBFactory): Promise<string[]> {
  if (typeof factory.databases !== "function") return Promise.resolve([]);
  return new Promise<string[]>((resolve) => {
    const timer = setTimeout(() => resolve([]), DELETE_TIMEOUT_MS);
    void factory
      .databases()
      .then((dbs) => dbs.map((db) => db.name ?? "").filter((name) => name.length > 0))
      .catch(() => [])
      .then((names) => {
        clearTimeout(timer);
        resolve(names);
      });
  });
}

/** Delete every offline IndexedDB database (legacy names plus any listed one) and legacy localStorage keys. Never rejects. */
export async function purgeLegacyOfflineQueueData(): Promise<void> {
  try {
    const factory = typeof indexedDB === "undefined" ? undefined : indexedDB;
    if (factory) {
      // Feature 27 FR-011: PWA mode is off and no journey is admitted, so no
      // database of this origin may survive, not only the legacy names. Where
      // the browser can list databases, every listed one is deleted too.
      const listed = await listDatabaseNames(factory);
      const names = new Set<string>([...LEGACY_OFFLINE_DB_NAMES, ...listed]);
      await Promise.all([...names].map((name) => deleteDatabase(factory, name)));
    }
  } catch (error: unknown) {
    prodConsole.warn("[offline-purge] IndexedDB purge failed", error);
  }
  try {
    if (typeof localStorage === "undefined") return;
    const doomed: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key && LEGACY_OFFLINE_STORAGE_PREFIXES.some((prefix) => key.startsWith(prefix))) {
        doomed.push(key);
      }
    }
    for (const key of doomed) localStorage.removeItem(key);
  } catch (error: unknown) {
    prodConsole.warn("[offline-purge] localStorage purge failed", error);
  }
}

/**
 * Feature 27 FR-009: delete the named per-journey databases and every listed
 * database whose name starts with one of `prefixes` (a journey's namespace).
 * This module stays the only one that touches IndexedDB, and it only deletes.
 * Never rejects.
 */
/** Deletes the legacy offline databases, skipping any name `keep` rejects. Returns the names handed to the browser. */
export async function deleteLegacyOfflineDatabases(keep: (name: string) => boolean = () => true): Promise<string[]> {
  const names = LEGACY_OFFLINE_DB_NAMES.filter((name) => keep(name));
  try {
    const factory = typeof indexedDB === "undefined" ? undefined : indexedDB;
    if (!factory) return [];
    await Promise.all(names.map((name) => deleteDatabase(factory, name)));
    return [...names];
  } catch (error: unknown) {
    prodConsole.warn("[offline-purge] IndexedDB purge failed", error);
    return [];
  }
}

export async function purgeOfflineDatabases(
  names: readonly string[],
  prefixes: readonly string[] = [],
): Promise<void> {
  try {
    const factory = typeof indexedDB === "undefined" ? undefined : indexedDB;
    if (!factory) return;
    const listed = prefixes.length > 0 ? await listDatabaseNames(factory) : [];
    const matching = listed.filter((name) => prefixes.some((prefix) => name.startsWith(prefix)));
    const doomed = new Set<string>([...names, ...matching]);
    await Promise.all([...doomed].map((name) => deleteDatabase(factory, name)));
  } catch (error: unknown) {
    prodConsole.warn("[offline-purge] journey database purge failed", error);
  }
}
