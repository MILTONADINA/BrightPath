// In-memory IndexedDB double for offline-storage tests (jsdom provides none).
// The double is structurally typed: its request objects are mutable so the
// simulated async completion can set `result`/`error` the way the browser does,
// and it is installed with Object.defineProperty rather than being asserted to
// be a full IDBFactory it does not implement.
import { vi } from 'vitest';

type StoreMap = Record<string, Record<string, unknown>>;

interface MockRequestEvent {
  target: MockIDBRequest;
  error?: unknown;
}

interface MockIDBRequest {
  onsuccess: ((event: MockRequestEvent) => void) | null;
  onerror: ((event: MockRequestEvent) => void) | null;
  onupgradeneeded: ((event: { target: { result: unknown } }) => void) | null;
  onblocked: ((event: MockRequestEvent) => void) | null;
  result: unknown;
  error: DOMException | null;
  readyState: IDBRequestReadyState;
  transaction: null;
  source: null;
  addEventListener: (type: string, listener: EventListenerOrEventListenerObject) => void;
  removeEventListener: (type: string, listener: EventListenerOrEventListenerObject) => void;
  dispatchEvent: (event: Event) => boolean;
}

interface MockCursor {
  key: string;
  value: unknown;
  continue: () => void;
}

interface MockCursorRequest {
  onsuccess: ((event: { target: MockCursorRequest }) => void) | null;
  onerror: ((event: { target: MockCursorRequest; error?: unknown }) => void) | null;
  result: MockCursor | null;
}

interface MockDeleteRequest {
  onsuccess: ((event: { target: MockDeleteRequest }) => void) | null;
  onerror: ((event: { target: MockDeleteRequest; error?: unknown }) => void) | null;
}

function makeRequest(): MockIDBRequest {
  return {
    onsuccess: null,
    onerror: null,
    onupgradeneeded: null,
    onblocked: null,
    result: null,
    error: null,
    readyState: 'pending',
    transaction: null,
    source: null,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    dispatchEvent: vi.fn(),
  };
}

function emptyStringList(): DOMStringList {
  const list: DOMStringList = {
    contains: () => false,
    item: () => null,
    length: 0,
    [Symbol.iterator]: () => ([] as string[]).values(),
  };
  return list;
}

function stringList(items: string[]): DOMStringList {
  const list: DOMStringList = {
    contains: (name: string) => items.includes(name),
    item: (index: number) => items[index] ?? null,
    length: items.length,
    [Symbol.iterator]: () => items.values(),
  };
  return list;
}

function fail(req: MockIDBRequest, err: unknown): void {
  req.error = err as DOMException;
  req.onerror?.({ target: req, error: err });
}

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value));
}

function makeIndex(stores: StoreMap, storeName: string, indexName: string) {
  return {
    name: indexName,
    objectStore: null,
    keyPath: 'id',
    multiEntry: false,
    unique: false,
    count: vi.fn(),
    get: vi.fn(),
    getKey: vi.fn(),
    openCursor: vi.fn(),
    openKeyCursor: vi.fn(),
    getAllKeys: vi.fn(),
    getAll: (query?: IDBValidKey | IDBKeyRange | null) => {
      const req = makeRequest();
      setTimeout(() => {
        try {
          const results = Object.values(stores[storeName]).filter((item: unknown) => {
            if (indexName === 'tenant_id' && query !== undefined) {
              return (item as { tenant_id?: unknown })?.tenant_id === query;
            }
            if (indexName === 'synced' && query !== undefined) {
              return (item as { synced?: unknown })?.synced === query;
            }
            return true;
          });
          // Return clones to prevent mutations
          req.result = results.map(item => clone(item));
          req.onsuccess?.({ target: req });
        } catch (err) {
          fail(req, err);
        }
      }, 0);
      return req;
    },
  };
}

function makeCursorRequest(stores: StoreMap, storeName: string): MockCursorRequest {
  const req: MockCursorRequest = { onsuccess: null, onerror: null, result: null };
  setTimeout(() => {
    try {
      const keys = Object.keys(stores[storeName]);
      let index = 0;
      const advance = () => {
        index++;
        if (index < keys.length) {
          req.result = { key: keys[index], value: stores[storeName][keys[index]], continue: advance };
        } else {
          req.result = null;
        }
        req.onsuccess?.({ target: req });
      };
      req.result = keys.length > 0
        ? { key: keys[index], value: stores[storeName][keys[index]], continue: advance }
        : null;
      req.onsuccess?.({ target: req });
    } catch (err) {
      req.onerror?.({ target: req, error: err });
    }
  }, 0);
  return req;
}

function makeObjectStore(
  stores: StoreMap,
  storeVersions: Record<string, number>,
  bumpVersion: () => number,
  storeName: string,
) {
  if (!stores[storeName]) stores[storeName] = {};

  return {
    name: storeName,
    keyPath: 'id',
    indexNames: emptyStringList(),
    transaction: null,
    autoIncrement: false,
    createIndex: vi.fn(),
    deleteIndex: vi.fn(),
    getAllKeys: vi.fn(),
    getKey: vi.fn(),
    openKeyCursor: vi.fn(),
    count: vi.fn(),
    add: (value: unknown, key?: IDBValidKey) => {
      const req = makeRequest();
      if (!storeVersions[storeName]) storeVersions[storeName] = 0;
      const currentVersion = storeVersions[storeName];
      setTimeout(() => {
        try {
          if ((storeVersions[storeName] || 0) > currentVersion) {
            // Store was cleared, don't add the data
            req.result = undefined;
            req.onsuccess?.({ target: req });
            return;
          }
          const finalKey = key || (value as { id?: string })?.id || crypto.randomUUID();
          if (!stores[storeName]) stores[storeName] = {};
          stores[storeName][String(finalKey)] = value;
          req.result = finalKey;
          req.onsuccess?.({ target: req });
        } catch (err) {
          req.onerror?.({ target: req, error: err });
        }
      }, 0);
      return req;
    },
    put: (value: unknown, key?: IDBValidKey) => {
      const req = makeRequest();
      if (!storeVersions[storeName]) storeVersions[storeName] = 0;
      const currentVersion = storeVersions[storeName];
      setTimeout(() => {
        try {
          if ((storeVersions[storeName] || 0) > currentVersion) {
            // Store was cleared, don't add the data
            req.result = undefined;
            req.onsuccess?.({ target: req });
            return;
          }
          const finalKey = key || (value as { id?: string })?.id;
          if (!stores[storeName]) stores[storeName] = {};
          // Deep clone the value to prevent mutations from affecting stored data
          stores[storeName][String(finalKey)] = clone(value);
          req.result = finalKey;
          req.onsuccess?.({ target: req });
        } catch (err) {
          fail(req, err);
        }
      }, 0);
      return req;
    },
    getAll: () => {
      const req = makeRequest();
      setTimeout(() => {
        try {
          if (!stores[storeName]) stores[storeName] = {};
          // Return clones to prevent mutations
          req.result = Object.values(stores[storeName]).map(item => clone(item));
          req.onsuccess?.({ target: req });
        } catch (err) {
          fail(req, err);
        }
      }, 0);
      return req;
    },
    index: (indexName: string) => makeIndex(stores, storeName, indexName),
    get: (key: IDBValidKey | IDBKeyRange) => {
      const req = makeRequest();
      setTimeout(() => {
        try {
          const stored = stores[storeName][String(key)];
          // Return a clone to prevent mutations
          req.result = stored ? clone(stored) : undefined;
          req.onsuccess?.({ target: req });
        } catch (err) {
          fail(req, err);
        }
      }, 0);
      return req;
    },
    delete: (key: IDBValidKey | IDBKeyRange) => {
      const req = makeRequest();
      setTimeout(() => {
        try {
          delete stores[storeName][String(key)];
          req.onsuccess?.({ target: req });
        } catch (err) {
          fail(req, err);
        }
      }, 0);
      return req;
    },
    clear: () => {
      const req = makeRequest();
      // Increment store version to invalidate pending operations
      storeVersions[storeName] = bumpVersion();
      // Clear synchronously so it happens before any pending write lands
      if (stores[storeName]) {
        Object.keys(stores[storeName]).forEach(key => {
          delete stores[storeName][key];
        });
      }
      stores[storeName] = {};
      req.result = undefined;
      setTimeout(() => {
        try {
          req.onsuccess?.({ target: req });
        } catch (err) {
          fail(req, err);
        }
      }, 0);
      return req;
    },
    openCursor: () => makeCursorRequest(stores, storeName),
  };
}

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
