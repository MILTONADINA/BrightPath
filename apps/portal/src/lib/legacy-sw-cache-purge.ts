/**
 * Retires the hand-written `public/service-worker.js`, which cached authenticated
 * `/api/` GET responses (INV-SEC-047). The purge deletes its Cache Storage
 * entries; the unregister step removes its registration on every start-up,
 * including when PWA is on (main.tsx only unregisters everything when PWA is off,
 * and the `/sw.js` registration replaces only a registration of scope `/`).
 */
export const LEGACY_SW_CACHE_NAMES = ['brightpath-v1', 'brightpath-runtime'] as const;
export const LEGACY_SW_SCRIPT_PATH = '/service-worker.js';

export async function purgeLegacyServiceWorkerCaches(
  cacheStorage: Pick<CacheStorage, 'delete'> | undefined = typeof caches === 'undefined'
    ? undefined
    : caches,
): Promise<void> {
  if (!cacheStorage) return;
  await Promise.all(
    LEGACY_SW_CACHE_NAMES.map((name) => cacheStorage.delete(name).catch(() => false)),
  );
}

type WorkerLike = { scriptURL: string } | null | undefined;
type RegistrationLike = {
  active?: WorkerLike;
  waiting?: WorkerLike;
  installing?: WorkerLike;
  unregister: () => Promise<boolean>;
};

export async function unregisterLegacyServiceWorkers(
  container: { getRegistrations: () => Promise<readonly RegistrationLike[]> } | undefined =
    typeof navigator === 'undefined' || !('serviceWorker' in navigator)
      ? undefined
      : navigator.serviceWorker,
): Promise<void> {
  if (!container) return;
  try {
    const registrations = await container.getRegistrations();
    await Promise.all(
      registrations
        .filter((r) =>
          [r.active, r.waiting, r.installing].some(
            (w) => !!w && new URL(w.scriptURL, 'http://localhost').pathname === LEGACY_SW_SCRIPT_PATH,
          ),
        )
        .map((r) => r.unregister().catch(() => false)),
    );
  } catch {
    // Retirement is best-effort; start-up must never fail on it.
  }
}
