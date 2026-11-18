/**
 * Reads the live browser state into a BrowserStateSnapshot for the canary
 * sweep (Playwright `page.evaluate` or an in-page diagnostic). Best-effort per
 * surface: an unavailable API yields an empty surface, never a thrown error.
 */
import {
  emptyBrowserState,
  type BrowserStateSnapshot,
  type IndexedDbSnapshot,
} from '@/lib/security/credential-canary-sweep';

function dumpStorage(storage: Storage | undefined): Record<string, string> {
  const out: Record<string, string> = {};
  try {
    if (!storage) return out;
    for (let i = 0; i < storage.length; i += 1) {
      const key = storage.key(i);
      if (key !== null) out[key] = storage.getItem(key) ?? '';
    }
  } catch {
    // Blocked storage reads as empty.
  }
  return out;
}

function requestToPromise<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function dumpDatabase(name: string): Promise<IndexedDbSnapshot> {
  const open = indexedDB.open(name);
  const db = await requestToPromise(open);
  const stores: Record<string, string> = {};
  try {
    for (const storeName of Array.from(db.objectStoreNames)) {
      const store = db.transaction(storeName, 'readonly').objectStore(storeName);
      const [keys, values] = await Promise.all([
        requestToPromise(store.getAllKeys()),
        requestToPromise(store.getAll()),
      ]);
      stores[storeName] = JSON.stringify({ keys, values });
    }
  } finally {
    db.close();
  }
  return { database: name, stores };
}

async function dumpIndexedDb(): Promise<IndexedDbSnapshot[]> {
  try {
    const databases = (await indexedDB.databases?.()) ?? [];
    const dumps: IndexedDbSnapshot[] = [];
    for (const { name } of databases) {
      if (name) dumps.push(await dumpDatabase(name));
    }
    return dumps;
  } catch {
    return [];
  }
}

async function dumpCaches(): Promise<BrowserStateSnapshot['cacheEntries']> {
  const entries: BrowserStateSnapshot['cacheEntries'] = [];
  try {
    for (const cacheName of await caches.keys()) {
      const cache = await caches.open(cacheName);
      for (const request of await cache.keys()) {
        const response = await cache.match(request);
        entries.push({
          cache: cacheName,
          url: request.url,
          body: response ? await response.clone().text() : '',
        });
      }
    }
  } catch {
    // Cache Storage unavailable.
  }
  return entries;
}

export async function captureBrowserState(): Promise<BrowserStateSnapshot> {
  const state = emptyBrowserState();
  state.localStorage = dumpStorage(globalThis.localStorage);
  state.sessionStorage = dumpStorage(globalThis.sessionStorage);
  state.cookies = typeof document === 'undefined' ? '' : document.cookie;
  state.indexedDb = await dumpIndexedDb();
  state.cacheEntries = await dumpCaches();
  try {
    const registrations = await navigator.serviceWorker.getRegistrations();
    state.serviceWorkerScripts = registrations.flatMap((registration) =>
      [registration.active, registration.waiting, registration.installing]
        .map((worker) => worker?.scriptURL)
        .filter((url): url is string => typeof url === 'string'),
    );
  } catch {
    // No service-worker support.
  }
  state.urls = [
    ...(typeof location === 'undefined' ? [] : [location.href]),
    ...performance.getEntriesByType('resource').map((entry) => entry.name),
  ];
  return state;
}
