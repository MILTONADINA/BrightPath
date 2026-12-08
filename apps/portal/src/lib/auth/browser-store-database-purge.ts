/** IndexedDB databases written by the removed queue and by the read caches. */
export const LEGACY_OFFLINE_DB_NAMES = [
  'offline-queue', // removed queue-manager: request headers, incl. bearer tokens
  'BrightPathOfflineQueue', // removed offlineQueue manager: QueuedOperation rows
  'brightpath-offline', // removed indexedDB.ts: sync queue store
  'BrightPathDB', // offline-storage.ts read cache
  'BrightPathOfflineDB', // offlineStorage read cache
  'offlineAppDB', // useOfflineQuery read cache
] as const;

/** Internal owner helper: deletion only, never a database-open capability. */
export function createBrowserDatabasePurges(
  resolve: () => IDBFactory | undefined,
  prodConsole: { warn(message: string, error?: unknown): void }
) {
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
    if (typeof factory.databases !== 'function') return Promise.resolve([]);
    return new Promise<string[]>((resolve) => {
      const timer = setTimeout(() => resolve([]), DELETE_TIMEOUT_MS);
      void factory
        .databases()
        .then((dbs) => dbs.map((db) => db.name ?? '').filter((name) => name.length > 0))
        .catch(() => [])
        .then((names) => {
          clearTimeout(timer);
          resolve(names);
        });
    });
  }

  return {
    async allLegacy(): Promise<void> {
      const factory = resolve();
      if (!factory) return;
      const listed = await listDatabaseNames(factory);
      const names = new Set<string>([...LEGACY_OFFLINE_DB_NAMES, ...listed]);
      await Promise.all([...names].map((name) => deleteDatabase(factory, name)));
    },
    async legacy(keep: (name: string) => boolean): Promise<string[]> {
      const names = LEGACY_OFFLINE_DB_NAMES.filter(keep);
      const factory = resolve();
      if (!factory) return [];
      await Promise.all(names.map((name) => deleteDatabase(factory, name)));
      return [...names];
    },
    async journey(names: readonly string[], prefixes: readonly string[]): Promise<void> {
      const factory = resolve();
      if (!factory) return;
      const listed = prefixes.length > 0 ? await listDatabaseNames(factory) : [];
      const matching = listed.filter((name) => prefixes.some((prefix) => name.startsWith(prefix)));
      const doomed = new Set<string>([...names, ...matching]);
      await Promise.all([...doomed].map((name) => deleteDatabase(factory, name)));
    },
  };
}
