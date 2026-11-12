// In-memory IndexedDB double for offline-storage tests (jsdom provides none).
// The double is structurally typed and installed with Object.defineProperty
// rather than being asserted to be a full IDBFactory it does not implement.
import { vi } from 'vitest';
import {
  emptyStringList,
  makeObjectStore,
  makeRequest,
  stringList,
  type MockDeleteRequest,
  type StoreMap,
} from './indexeddb-mock-store';

function makeDatabase(
  stores: StoreMap,
  storeVersions: Record<string, number>,
  bumpVersion: () => number,
  name: string,
  version: number | undefined,
) {
  return {
    name,
    version,
    objectStoreNames: {
      contains: (storeName: string) => storeName in stores,
      length: Object.keys(stores).length,
    },
    createObjectStore: (storeName: string, options?: IDBObjectStoreParameters) => {
      if (!stores[storeName]) stores[storeName] = {};
      return {
        name: storeName,
        keyPath: options?.keyPath,
        indexNames: emptyStringList(),
        transaction: null,
        autoIncrement: options?.autoIncrement || false,
        createIndex: vi.fn(),
        deleteIndex: vi.fn(),
        index: vi.fn(),
        add: vi.fn(),
        clear: vi.fn(),
        count: vi.fn(),
        delete: vi.fn(),
        get: vi.fn(),
        getAll: vi.fn(),
        getAllKeys: vi.fn(),
        getKey: vi.fn(),
        openCursor: vi.fn(),
        openKeyCursor: vi.fn(),
        put: vi.fn(),
      };
    },
    transaction: (storeNames: string | string[], mode: IDBTransactionMode = 'readonly') => {
      const storeList = Array.isArray(storeNames) ? storeNames : [storeNames];
      return {
        db: null,
        error: null,
        mode,
        objectStoreNames: stringList(storeList),
        onabort: null,
        oncomplete: null,
        onerror: null,
        abort: vi.fn(),
        commit: vi.fn(),
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        dispatchEvent: vi.fn(),
        objectStore: (storeName: string) =>
          makeObjectStore(stores, storeVersions, bumpVersion, storeName),
      };
    },
    close: vi.fn(),
  };
}

/** Installs the in-memory IndexedDB double on globalThis when jsdom lacks one. */
export function installIndexedDBMock(): void {
  if (typeof (globalThis as { indexedDB?: IDBFactory }).indexedDB !== 'undefined') return;

  const stores: StoreMap = {};
  // Track store versions to prevent stale writes
  let storeVersion = 0;
  const storeVersions: Record<string, number> = {};
  const bumpVersion = () => ++storeVersion;

  // Helper to reset all stores (for test cleanup) - exposed globally for tests
  (globalThis as { __resetIndexedDBStores?: () => void }).__resetIndexedDBStores = () => {
    // Increment version to invalidate pending operations
    storeVersion++;
    Object.keys(stores).forEach(key => {
      delete stores[key];
      storeVersions[key] = storeVersion;
    });
    Object.keys(storeVersions).forEach(key => {
      storeVersions[key] = storeVersion;
    });
  };

  // Helper to wait for all pending microtasks (for test cleanup)
  (globalThis as { __waitForMicrotasks?: () => Promise<void> }).__waitForMicrotasks = async () => {
    for (let i = 0; i < 10; i++) {
      await new Promise<void>(resolve => queueMicrotask(() => resolve()));
    }
  };

  const mockIndexedDB = {
    open: (name: string, version?: number) => {
      const request = makeRequest();
      // Simulate async open on the next macrotask
      setTimeout(() => {
        try {
          const db = makeDatabase(stores, storeVersions, bumpVersion, name, version);
          // Trigger upgrade if needed
          if (request.onupgradeneeded) {
            try {
              request.onupgradeneeded({ target: { result: db } });
            } catch (err) {
              request.onerror?.({ target: request, error: err });
            }
          }
          request.result = db;
          request.onsuccess?.({ target: request });
        } catch (err) {
          request.onerror?.({ target: request, error: err });
        }
      }, 0);
      return request;
    },
    deleteDatabase: (_name: string) => {
      const request: MockDeleteRequest = { onsuccess: null, onerror: null };
      setTimeout(() => {
        try {
          // Clear all stores for this database
          Object.keys(stores).forEach(key => delete stores[key]);
          request.onsuccess?.({ target: request });
        } catch (err) {
          request.onerror?.({ target: request, error: err });
        }
      }, 0);
      return request;
    },
  };

  Object.defineProperty(globalThis, 'indexedDB', {
    configurable: true,
    enumerable: true,
    writable: true,
    value: mockIndexedDB,
  });
}
