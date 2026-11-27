// Request, cursor and object-store builders for the in-memory IndexedDB double
// (see indexeddb-mock.ts). Requests are mutable structural types so simulated
// async completion can set `result`/`error` the way the browser does.
import { vi, type Mock } from 'vitest';

/** Named Mock type keeps the exported builders' declaration types portable. */
const mockFn = (): Mock => vi.fn();

export type StoreMap = Record<string, Record<string, unknown>>;

interface MockRequestEvent {
  target: MockIDBRequest;
  error?: unknown;
}

export interface MockIDBRequest {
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

export interface MockDeleteRequest {
  onsuccess: ((event: { target: MockDeleteRequest }) => void) | null;
  onerror: ((event: { target: MockDeleteRequest; error?: unknown }) => void) | null;
}

export function makeRequest(): MockIDBRequest {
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
    addEventListener: mockFn(),
    removeEventListener: mockFn(),
    dispatchEvent: mockFn(),
  };
}

export function emptyStringList(): DOMStringList {
  const list: DOMStringList = {
    contains: () => false,
    item: () => null,
    length: 0,
    [Symbol.iterator]: () => ([] as string[]).values(),
  };
  return list;
}

export function stringList(items: string[]): DOMStringList {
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
    count: mockFn(),
    get: mockFn(),
    getKey: mockFn(),
    openCursor: mockFn(),
    openKeyCursor: mockFn(),
    getAllKeys: mockFn(),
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

export function makeObjectStore(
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
    createIndex: mockFn(),
    deleteIndex: mockFn(),
    getAllKeys: mockFn(),
    getKey: mockFn(),
    openKeyCursor: mockFn(),
    count: mockFn(),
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
