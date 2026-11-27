/**
 * Retires the hand-written `public/service-worker.js`, which cached authenticated
 * `/api/` GET responses (INV-SEC-047). `retireLegacyServiceWorker` unregisters its
 * registration FIRST and only then purges its Cache Storage entries: the legacy
 * worker used `skipWaiting`/`clients.claim` and wrote `brightpath-runtime`, so a
 * purge that ran before the unregister could be undone while it still controlled
 * the page. Unregistering does not stop a worker that controls an open page, so
 * the same pair runs again on every later load (main.tsx calls it at each
 * start-up) and clears anything it re-created. Both steps are best-effort and
 * never throw and never wait forever: every browser call is raced against
 * LEGACY_SW_STEP_TIMEOUT_MS, so a hung `getRegistrations()` or `unregister()`
 * cannot stop the cache purge from running.
 */
export const LEGACY_SW_CACHE_NAMES = ['brightpath-v1', 'brightpath-runtime'] as const;
export const LEGACY_SW_SCRIPT_PATH = '/service-worker.js';
export const LEGACY_SW_STEP_TIMEOUT_MS = 3000;

/** Resolves with the step's value, or `undefined` if it rejects, throws or is still pending after the timeout. */
function bounded<T>(step: () => T | PromiseLike<T>): Promise<T | undefined> {
  return new Promise<T | undefined>((resolve) => {
    const timer = setTimeout(() => resolve(undefined), LEGACY_SW_STEP_TIMEOUT_MS);
    const settle = (value: T | undefined) => {
      clearTimeout(timer);
      resolve(value);
    };
    try {
      Promise.resolve(step()).then(settle, () => settle(undefined));
    } catch {
      settle(undefined);
    }
  });
}

type CacheStorageLike = Pick<CacheStorage, 'delete'>;
/** Names and deletion only: no `open`, so no `Cache` handle (and no request or body) is ever reachable. */
type EnumerableCacheStorageLike = Pick<CacheStorage, 'keys' | 'delete'>;
type WorkerLike = { scriptURL: string } | null | undefined;
type RegistrationLike = {
  active?: WorkerLike;
  waiting?: WorkerLike;
  installing?: WorkerLike;
  unregister: () => Promise<boolean>;
};
type ContainerLike = { getRegistrations: () => Promise<readonly RegistrationLike[]> };

/** Reading `caches` / `navigator.serviceWorker` can throw (SecurityError), so it is guarded. */
function defaultCacheStorage(): EnumerableCacheStorageLike | undefined {
  try {
    return typeof caches === 'undefined' ? undefined : caches;
  } catch {
    return undefined;
  }
}

function defaultContainer(): ContainerLike | undefined {
  try {
    return typeof navigator === 'undefined' || !('serviceWorker' in navigator)
      ? undefined
      : navigator.serviceWorker;
  } catch {
    return undefined;
  }
}

/** `null` means "no Cache Storage"; `undefined` means "use the browser's". */
export async function purgeLegacyServiceWorkerCaches(
  cacheStorage?: CacheStorageLike | null,
): Promise<void> {
  try {
    const store = cacheStorage === undefined ? defaultCacheStorage() : cacheStorage;
    if (!store) return;
    await Promise.all(
      LEGACY_SW_CACHE_NAMES.map(async (name) => {
        // A synchronous throw, a rejection or a hang must not escape either.
        await bounded(() => store.delete(name));
      }),
    );
  } catch {
    // Retirement is best-effort; start-up must never fail on it.
  }
}

/**
 * FR-018 (BP-SESSION-REVOKE-001): revoking a browser session clears every Cache
 * Storage entry, whatever its name, because a cache the portal does not know
 * about (a foreign or legacy worker's) may still hold private responses. This is
 * the only function allowed to call `CacheStorage.keys()` (INV-SEC-047 clause 4):
 * it lists cache NAMES and deletes them, and the module never calls `open`, so no
 * cached request or body is ever read. Every browser call is bounded by
 * LEGACY_SW_STEP_TIMEOUT_MS; it never throws and resolves with the names deleted.
 * `null` means "no Cache Storage"; `undefined` means "use the browser's".
 */
export async function purgeAllCacheStorage(
  cacheStorage?: EnumerableCacheStorageLike | null,
): Promise<string[]> {
  const deleted: string[] = [];
  try {
    const store = cacheStorage === undefined ? defaultCacheStorage() : cacheStorage;
    if (!store) return deleted;
    const names = (await bounded(() => store.keys())) ?? [];
    await Promise.all(
      names.map(async (name) => {
        if (await bounded(() => store.delete(name))) deleted.push(name);
      }),
    );
  } catch {
    // Best-effort: a revocation must not fail on Cache Storage.
  }
  return deleted;
}

/** Same-origin `/service-worker.js`, ignoring any query string or hash. */
function isLegacyScript(scriptURL: string): boolean {
  const base = typeof location === 'undefined' ? 'http://localhost/' : location.href;
  try {
    const url = new URL(scriptURL, base);
    return url.origin === new URL(base).origin && url.pathname === LEGACY_SW_SCRIPT_PATH;
  } catch {
    return false;
  }
}

/** `null` means "no service workers"; `undefined` means "use the browser's". */
export async function unregisterLegacyServiceWorkers(
  container?: ContainerLike | null,
): Promise<void> {
  try {
    const target = container === undefined ? defaultContainer() : container;
    if (!target) return;
    const registrations = await bounded(() => target.getRegistrations());
    if (!registrations) return;
    await Promise.all(
      registrations
        .filter((r) =>
          [r.active, r.waiting, r.installing].some((w) => !!w && isLegacyScript(w.scriptURL)),
        )
        .map((r) => bounded(() => r.unregister())),
    );
  } catch {
    // Retirement is best-effort; start-up must never fail on it.
  }
}

/** Unregister first, then purge (see the file header). Never rejects. */
export async function retireLegacyServiceWorker(
  container?: ContainerLike | null,
  cacheStorage?: CacheStorageLike | null,
): Promise<void> {
  await unregisterLegacyServiceWorkers(container);
  await purgeLegacyServiceWorkerCaches(cacheStorage);
}
