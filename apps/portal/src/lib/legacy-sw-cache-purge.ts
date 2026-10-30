/**
 * Deletes Cache Storage entries created by the retired hand-written
 * `public/service-worker.js`, which cached authenticated `/api/` GET responses
 * (INV-SEC-047). Registrations are retired by main.tsx; this removes the data.
 */
export const LEGACY_SW_CACHE_NAMES = ['brightpath-v1', 'brightpath-runtime'] as const;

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
