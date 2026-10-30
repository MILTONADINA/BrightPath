/**
 * Retires the hand-written `public/service-worker.js`, which cached authenticated
 * `/api/` GET responses (INV-SEC-047). `retireLegacyServiceWorker` unregisters its
 * registration FIRST and only then purges its Cache Storage entries: the legacy
 * worker used `skipWaiting`/`clients.claim` and wrote `brightpath-runtime`, so a
 * purge that ran before the unregister could be undone while it still controlled
 * the page. Unregistering does not stop a worker that controls an open page, so
 * the same pair runs again on every later load (main.tsx calls it at each
 * start-up) and clears anything it re-created. Both steps are best-effort and
 * never throw: main.tsx must not fail on a retirement problem.
 */
export const LEGACY_SW_CACHE_NAMES = ['brightpath-v1', 'brightpath-runtime'] as const;
export const LEGACY_SW_SCRIPT_PATH = '/service-worker.js';

type CacheStorageLike = Pick<CacheStorage, 'delete'>;
type WorkerLike = { scriptURL: string } | null | undefined;
type RegistrationLike = {
  active?: WorkerLike;
  waiting?: WorkerLike;
  installing?: WorkerLike;
  unregister: () => Promise<boolean>;
};
type ContainerLike = { getRegistrations: () => Promise<readonly RegistrationLike[]> };

/** Reading `caches` / `navigator.serviceWorker` can throw (SecurityError), so it is guarded. */
function defaultCacheStorage(): CacheStorageLike | undefined {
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
        try {
          // A synchronous throw or a non-promise result must not escape either.
          await store.delete(name);
        } catch {
          // best-effort
        }
      }),
    );
  } catch {
    // Retirement is best-effort; start-up must never fail on it.
  }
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
    const registrations = await target.getRegistrations();
    await Promise.all(
      registrations
        .filter((r) =>
          [r.active, r.waiting, r.installing].some((w) => !!w && isLegacyScript(w.scriptURL)),
        )
        .map(async (r) => {
          try {
            await r.unregister();
          } catch {
            // best-effort
          }
        }),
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
