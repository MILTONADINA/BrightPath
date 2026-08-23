// Standard ESM imports for test setup
import React from 'react';
import { cleanup } from '@testing-library/react';
import * as matchers from '@testing-library/jest-dom/matchers';
import { expect, afterEach, vi, beforeAll } from 'vitest';

// Fix MUI/emotion CSS-in-JS in jsdom: CSSStyleDeclaration.setProperty
// needs to handle shorthand properties that jsdom doesn't support
const originalSetProperty = CSSStyleDeclaration.prototype.setProperty;
CSSStyleDeclaration.prototype.setProperty = function(
  property: string,
  value: string | null,
  priority?: string
) {
  try {
    return originalSetProperty.call(this, property, value, priority || '');
  } catch (_e) {
    // jsdom doesn't support all CSS properties — silently ignore in tests
    return undefined as unknown as void;
  }
};

// Extend global type to include our mocks
declare global {
  var mockInsertedRecords: Map<string, Set<string>> | undefined;
}

// Only extend expect if not running in Playwright (prevents conflict)
if (!process.env.PLAYWRIGHT) {
  expect.extend(matchers);
}

// Mock IndexedDB for offline storage tests (jsdom doesn't provide it)
if (typeof (globalThis as { indexedDB?: IDBFactory }).indexedDB === 'undefined') {
    const stores: Record<string, Record<string, unknown>> = {};
    // Track store versions to prevent stale writes
    let storeVersion = 0;
    const storeVersions: Record<string, number> = {};

    // Helper to reset all stores (for test cleanup) - exposed globally for tests
    (globalThis as { __resetIndexedDBStores?: () => void }).__resetIndexedDBStores = () => {
      // Increment version to invalidate pending operations
      storeVersion++;
      // Delete all keys first, then reassign to ensure complete reset
      Object.keys(stores).forEach(key => {
        delete stores[key];
        storeVersions[key] = storeVersion;
      });
      // Clear all store versions
      Object.keys(storeVersions).forEach(key => {
        storeVersions[key] = storeVersion;
      });
    };

    // Helper to wait for all pending microtasks (for test cleanup)
    (globalThis as { __waitForMicrotasks?: () => Promise<void> }).__waitForMicrotasks = async () => {
      // Flush all pending microtasks by scheduling multiple microtasks
      for (let i = 0; i < 10; i++) {
        await new Promise(resolve => queueMicrotask(resolve));
      }
    };

    (globalThis as { indexedDB?: IDBFactory }).indexedDB = {
      open: (name: string, version: number) => {
        interface MockIDBRequest {
            onsuccess: ((event: Event) => void) | null;
            onerror: ((event: Event) => void) | null;
            onupgradeneeded: ((event: IDBVersionChangeEvent) => void) | null;
            result: IDBDatabase | null;
            error: DOMException | null;
            onblocked: ((event: Event) => void) | null;
            readyState: IDBRequestReadyState;
            transaction: IDBTransaction | null;
            source: IDBObjectStore | IDBIndex | IDBCursor | null;
            addEventListener: (type: string, listener: EventListenerOrEventListenerObject) => void;
            removeEventListener: (type: string, listener: EventListenerOrEventListenerObject) => void;
            dispatchEvent: (event: Event) => boolean;
        }

        const request: MockIDBRequest = {
          onsuccess: null,
          onerror: null,
          onupgradeneeded: null,
          result: null,
          error: null,
          onblocked: null,
          readyState: 'pending',
          transaction: null,
          source: null,
          addEventListener: vi.fn(),
          removeEventListener: vi.fn(),
          dispatchEvent: vi.fn(),
        };

        // Simulate async open - use setTimeout with 0 delay to ensure proper async handling
        setTimeout(() => {
          try {
            const db = {
              name,
              version,
              objectStoreNames: {
                contains: (storeName: string) => storeName in stores,
                length: Object.keys(stores).length,
              },
              createObjectStore: (storeName: string, options?: unknown) => {
                if (!stores[storeName]) stores[storeName] = {};
                return {
                  name: storeName,
                  keyPath: (options as { keyPath?: string })?.keyPath,
                  indexNames: {
                    contains: () => false,
                    item: () => null,
                    length: 0,
                    [Symbol.iterator]: function* () { yield* []; }
                  } as unknown as DOMStringList,
                  transaction: null as unknown as IDBTransaction,
                  autoIncrement: (options as { autoIncrement?: boolean })?.autoIncrement || false,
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
                } as unknown as IDBObjectStore;
              },
              transaction: (storeNames: string | string[], mode: IDBTransactionMode = 'readonly') => {
                const storeList = Array.isArray(storeNames) ? storeNames : [storeNames];
                return {
                  db: null as unknown as IDBDatabase,
                  error: null,
                  mode,
                  objectStoreNames: {
                    contains: (name: string) => storeList.includes(name),
                    item: (index: number) => storeList[index],
                    length: storeList.length,
                    [Symbol.iterator]: function* () { yield* storeList; }
                  } as unknown as DOMStringList,
                  onabort: null,
                  oncomplete: null,
                  onerror: null,
                  abort: vi.fn(),
                  commit: vi.fn(),
                  addEventListener: vi.fn(),
                  removeEventListener: vi.fn(),
                  dispatchEvent: vi.fn(),
                  objectStore: (storeName: string) => {
                    if (!stores[storeName]) stores[storeName] = {};

                    return {
                      name: storeName,
                      keyPath: 'id',
                      indexNames: {
                        contains: () => false,
                        item: () => null,
                        length: 0,
                        [Symbol.iterator]: function* () { yield* []; }
                      } as unknown as DOMStringList,
                      transaction: null as unknown as IDBTransaction,
                      autoIncrement: false,
                      createIndex: vi.fn(),
                      deleteIndex: vi.fn(),
                      getAllKeys: vi.fn(),
                      getKey: vi.fn(),
                      openKeyCursor: vi.fn(),
                      count: vi.fn(),
                      add: (value: unknown, key?: IDBValidKey) => {
                         const req = { 
                            onsuccess: null as ((event: Event) => void) | null, 
                            onerror: null as ((event: Event) => void) | null, 
                            result: null as unknown,
                            error: null as DOMException | null,
                            source: null,
                            transaction: null,
                            readyState: 'pending' as IDBRequestReadyState,
                            onblocked: null,
                            onupgradeneeded: null,
                            addEventListener: vi.fn(),
                            removeEventListener: vi.fn(),
                            dispatchEvent: vi.fn()
                        } as IDBRequest;
                        // Capture the current store version when add is called
                        if (!storeVersions[storeName]) storeVersions[storeName] = 0;
                        const currentVersion = storeVersions[storeName];
                        // Use setTimeout instead of queueMicrotask for better control
                        setTimeout(() => {
                          try {
                            // Check if store was cleared after this add was scheduled
                            const storeCurrentVersion = storeVersions[storeName] || 0;
                            if (storeCurrentVersion > currentVersion) {
                              // Store was cleared, don't add the data
                              req.result = undefined;
                              req.onsuccess?.({ target: req } as Event);
                              return;
                            }
                            const finalKey = key || (value as { id?: string })?.id || crypto.randomUUID();
                            if (!stores[storeName]) stores[storeName] = {};
                            stores[storeName][finalKey] = value;
                            req.result = finalKey;
                            req.onsuccess?.({ target: req } as Event);
                          } catch (err) {
                            req.onerror?.({ target: req, error: err } as unknown as Event);
                          }
                        }, 0);
                        return req;
                      },
                      put: (value: unknown, key?: IDBValidKey) => {
                         const req = { 
                            onsuccess: null as ((event: Event) => void) | null, 
                            onerror: null as ((event: Event) => void) | null, 
                            result: null as unknown,
                            error: null as DOMException | null,
                            source: null,
                            transaction: null,
                            readyState: 'pending' as IDBRequestReadyState,
                            onblocked: null,
                            onupgradeneeded: null,
                            addEventListener: vi.fn(),
                            removeEventListener: vi.fn(),
                            dispatchEvent: vi.fn()
                        } as IDBRequest;

                        // Initialize store version if needed
                        if (!storeVersions[storeName]) storeVersions[storeName] = 0;
                        // Capture the current store version when put is called
                        const currentVersion = storeVersions[storeName];
                        setTimeout(() => {
                          try {
                            // Check if store was cleared after this put was scheduled
                            const storeCurrentVersion = storeVersions[storeName] || 0;
                            if (storeCurrentVersion > currentVersion) {
                              // Store was cleared, don't add the data
                              // @ts-expect-error - writing to readonly result for mock
                              req.result = undefined;
                              req.onsuccess?.({ target: req } as unknown as Event);
                              return;
                            }
                            const finalKey = key || (value as { id?: string })?.id;
                            if (!stores[storeName]) stores[storeName] = {};
                            // Deep clone the value to prevent mutations from affecting stored data
                            stores[storeName][finalKey as string] = JSON.parse(JSON.stringify(value));
                            // @ts-expect-error - writing to readonly result for mock
                            req.result = finalKey;
                            req.onsuccess?.({ target: req } as unknown as Event);
                          } catch (err) {
                            // @ts-expect-error - writing to readonly error for mock
                             req.error = err as DOMException;
                            req.onerror?.({ target: req, error: err } as unknown as Event);
                          }
                        }, 0);
                        return req;
                      },
                      getAll: (query?: IDBValidKey | IDBKeyRange | null, count?: number) => {
                         const req = { 
                            onsuccess: null as ((event: Event) => void) | null, 
                            onerror: null as ((event: Event) => void) | null, 
                            result: null as unknown,
                            error: null as DOMException | null,
                            source: null,
                            transaction: null,
                            readyState: 'pending' as IDBRequestReadyState,
                            onblocked: null,
                            onupgradeneeded: null,
                            addEventListener: vi.fn(),
                            removeEventListener: vi.fn(),
                            dispatchEvent: vi.fn()
                        } as IDBRequest;
                        setTimeout(() => {
                          try {
                            // Ensure store exists and get current values
                            if (!stores[storeName]) {
                              stores[storeName] = {};
                            }
                            const values = Object.values(stores[storeName]);
                            // Return clones to prevent mutations
                            // @ts-expect-error - writing to readonly result for mock
                            req.result = values.map(item => JSON.parse(JSON.stringify(item)));
                            req.onsuccess?.({ target: req } as unknown as Event);
                          } catch (err) {
                            // @ts-expect-error - writing to readonly error for mock
                             req.error = err as DOMException;
                            req.onerror?.({ target: req, error: err } as unknown as Event);
                          }
                        }, 0);
                        return req;
                      },
                      index: (indexName: string) => {
                        return {
                          name: indexName,
                          objectStore: null as unknown as IDBObjectStore,
                          keyPath: 'id',
                          multiEntry: false,
                          unique: false,
                          count: vi.fn(),
                          get: vi.fn(),
                          getKey: vi.fn(),
                          openCursor: vi.fn(),
                          openKeyCursor: vi.fn(),
                          getAllKeys: vi.fn(),
                          getAll: (query?: IDBValidKey | IDBKeyRange | null, count?: number) => {
                             const req = { 
                                onsuccess: null as ((event: Event) => void) | null, 
                                onerror: null as ((event: Event) => void) | null, 
                                result: null as unknown,
                                error: null as DOMException | null,
                                source: null,
                                transaction: null,
                                readyState: 'pending' as IDBRequestReadyState,
                                onblocked: null,
                                onupgradeneeded: null,
                                addEventListener: vi.fn(),
                                removeEventListener: vi.fn(),
                                dispatchEvent: vi.fn()
                            } as IDBRequest;
                            setTimeout(() => {
                              try {
                                const results = Object.values(stores[storeName]).filter((item: unknown) => {
                                  if (indexName === "tenant_id" && query !== undefined) {
                                    return (item as { tenant_id?: unknown })?.tenant_id === query;
                                  }
                                  if (indexName === "synced" && query !== undefined) {
                                    return (item as { synced?: unknown })?.synced === query;
                                  }
                                  return true;
                                });
                                // Return clones to prevent mutations
                                // @ts-expect-error - writing to readonly result for mock
                                req.result = results.map(item => JSON.parse(JSON.stringify(item)));
                                req.onsuccess?.({ target: req } as unknown as Event);
                              } catch (err) {
                                // @ts-expect-error - writing to readonly error for mock
                                 req.error = err as DOMException;
                                req.onerror?.({ target: req, error: err } as unknown as Event);
                              }
                            }, 0);
                            return req;
                          },
                        } as IDBIndex;
                      },
                      get: (key: IDBValidKey | IDBKeyRange) => {
                         const req = { 
                            onsuccess: null as ((event: Event) => void) | null, 
                            onerror: null as ((event: Event) => void) | null, 
                            result: null as unknown,
                            error: null as DOMException | null,
                            source: null,
                            transaction: null,
                            readyState: 'pending' as IDBRequestReadyState,
                            onblocked: null,
                            onupgradeneeded: null,
                            addEventListener: vi.fn(),
                            removeEventListener: vi.fn(),
                            dispatchEvent: vi.fn()
                        } as IDBRequest;
                        setTimeout(() => {
                          try {
                            const stored = stores[storeName][key as string];
                            // Return a clone to prevent mutations
                            // @ts-expect-error - writing to readonly result for mock
                            req.result = stored ? JSON.parse(JSON.stringify(stored)) : undefined;
                            req.onsuccess?.({ target: req } as unknown as Event);
                          } catch (err) {
                             // @ts-expect-error - writing to readonly error for mock
                             req.error = err as DOMException;
                            req.onerror?.({ target: req, error: err } as unknown as Event);
                          }
                        }, 0);
                        return req;
                      },
                      delete: (key: IDBValidKey | IDBKeyRange) => {
                         const req = { 
                            onsuccess: null as ((event: Event) => void) | null, 
                            onerror: null as ((event: Event) => void) | null, 
                            result: null as unknown,
                            error: null as DOMException | null,
                            source: null,
                            transaction: null,
                            readyState: 'pending' as IDBRequestReadyState,
                            onblocked: null,
                            onupgradeneeded: null,
                            addEventListener: vi.fn(),
                            removeEventListener: vi.fn(),
                            dispatchEvent: vi.fn()
                        } as IDBRequest;
                        setTimeout(() => {
                          try {
                            delete stores[storeName][key as string];
                            req.onsuccess?.({ target: req } as unknown as Event);
                          } catch (err) {
                            // @ts-expect-error - writing to readonly error for mock
                             req.error = err as DOMException;
                            req.onerror?.({ target: req, error: err } as unknown as Event);
                          }
                        }, 0);
                        return req;
                      },
                      clear: () => {
                         const req = { 
                            onsuccess: null as ((event: Event) => void) | null, 
                            onerror: null as ((event: Event) => void) | null, 
                            result: null as unknown,
                            error: null as DOMException | null,
                            source: null,
                            transaction: null,
                            readyState: 'pending' as IDBRequestReadyState,
                            onblocked: null,
                            onupgradeneeded: null,
                            addEventListener: vi.fn(),
                            removeEventListener: vi.fn(),
                            dispatchEvent: vi.fn()
                        } as IDBRequest;
                        // Increment store version to invalidate pending operations
                        storeVersion++;
                        storeVersions[storeName] = storeVersion;
                        // Clear the store synchronously to ensure it happens immediately
                        // Delete all keys to ensure complete clearing
                        if (stores[storeName]) {
                          Object.keys(stores[storeName]).forEach(key => {
                            delete stores[storeName][key];
                          });
                        }
                        // Also reassign to ensure it's a new empty object
                        stores[storeName] = {};
                        // @ts-expect-error - writing to readonly result for mock
                        req.result = undefined;
                        // Use setTimeout for async behavior but clear happens first
                        setTimeout(() => {
                          try {
                            req.onsuccess?.({ target: req } as unknown as Event);
                          } catch (err) {
                            // @ts-expect-error - writing to readonly error for mock
                             req.error = err as DOMException;
                            req.onerror?.({ target: req, error: err } as unknown as Event);
                          }
                        }, 0);
                        return req;
                      },
                      openCursor: () => {
                        const req = { onsuccess: null as ((event: Event) => void) | null, onerror: null as ((event: Event) => void) | null, result: null as IDBRequest['result'] };
                        setTimeout(() => {
                          try {
                            const keys = Object.keys(stores[storeName]);
                            let index = 0;

                            const cursor = keys.length > 0 ? {
                              key: keys[index],
                              value: stores[storeName][keys[index]],
                              continue: () => {
                                index++;
                                if (index < keys.length) {
                                  req.result = {
                                    key: keys[index],
                                    value: stores[storeName][keys[index]],
                                    continue: cursor.continue,
                                  };
                                  req.onsuccess?.({ target: req } as Event);
                                } else {
                                  req.result = null;
                                  req.onsuccess?.({ target: req } as Event);
                                }
                              },
                            } : null;

                            req.result = cursor;
                            req.onsuccess?.({ target: req } as Event);
                          } catch (err) {
                            req.onerror?.({ target: req, error: err } as unknown as Event);
                          }
                        }, 0);
                        return req;
                      },
                    };
                  },
                };
              },
            close: vi.fn(),
          };

          // Trigger upgrade if needed
          if (request.onupgradeneeded) {
            try {
              request.onupgradeneeded({ target: { result: db } });
            } catch (err) {
              request.onerror?.({ target: request, error: err } as unknown as Event);
            }
          }

          request.result = db;
          request.onsuccess?.({ target: request });
          } catch (err) {
            request.onerror?.({ target: request, error: err } as unknown as Event);
          }
        }, 0);

        return request;
      },
      deleteDatabase: (name: string) => {
        const request = { onsuccess: null as ((event: Event) => void) | null, onerror: null as ((event: Event) => void) | null };
        setTimeout(() => {
          try {
            // Clear all stores for this database
            Object.keys(stores).forEach(key => delete stores[key]);
            request.onsuccess?.({ target: request });
          } catch (err) {
            request.onerror?.({ target: request, error: err } as unknown as Event);
          }
        }, 0);
        return request;
      },
    };
  }

// Cleanup after each test
afterEach(async () => {
  cleanup();
  // Wait for all pending microtasks to complete
  await new Promise(resolve => setTimeout(resolve, 0));
  // Flush any remaining async operations
  if (typeof (globalThis as { __waitForMicrotasks?: () => Promise<void> }).__waitForMicrotasks === 'function') {
    await (globalThis as { __waitForMicrotasks: () => Promise<void> }).__waitForMicrotasks();
  }
});

// Set up test environment variables using Vitest's approach
vi.stubEnv('VITE_STORAGE_ENCRYPTION_KEY', 'dGVzdC1lbmNyeXB0aW9uLWtleS1mb3ItdmlxdGVzdC10ZXN0cw==');
vi.stubEnv('VITE_SUPABASE_URL', 'https://test.supabase.co');
vi.stubEnv('VITE_SUPABASE_PUBLISHABLE_KEY', 'test-anon-key');
vi.stubEnv('VITE_SUPABASE_ANON_KEY', 'test-anon-key');
vi.stubEnv('VITE_SUPABASE_PROJECT_ID', 'test-project');
vi.stubEnv('VITE_API_BASE_URL', 'http://localhost:8080');

// Mock window.location for config initialization
beforeAll(() => {
  // Mock window.location
  delete (window as { location?: Location }).location;
  (window as { location: Location }).location = {
    origin: 'http://localhost:8080',
    href: 'http://localhost:8080/',
    protocol: 'http:',
    host: 'localhost:8080',
    hostname: 'localhost',
    port: '8080',
    pathname: '/',
    search: '',
    hash: '',
    reload: vi.fn(),
    replace: vi.fn(),
    ancestorOrigins: {
        length: 0,
        item: vi.fn(),
        contains: vi.fn(),
        [Symbol.iterator]: vi.fn(),
    } as unknown as DOMStringList,
    assign: vi.fn(),
  } as Location;
});

// Mock user data for tests
const mockUser = {
  id: 'test-user-id',
  email: 'test@example.com',
  email_confirmed_at: new Date().toISOString(),
  created_at: new Date().toISOString(),
  updated_at: new Date().toISOString(),
  app_metadata: {},
  user_metadata: {},
  aud: 'authenticated',
  role: 'authenticated',
};

const mockSession = {
  access_token: 'mock-access-token',
  refresh_token: 'mock-refresh-token',
  expires_in: 3600,
  expires_at: Math.floor(Date.now() / 1000) + 3600, // Current time + 1 hour in seconds
  token_type: 'bearer',
  user: mockUser,
};

// Track auth state for tests
let currentSession: typeof mockSession | null = null;
let currentUser: typeof mockUser | null = null;

// INV-VERIFY-023. Three global stores used to live here — `mockDatabase`
// (a students table for the bulk-import fixture), `importLocks` (a backing store
// for an `acquire_import_lock` RPC that exists in no migration) and
// `authAttempts` (a login-lockout counter). Each existed only to let a fixture
// re-implement branching its subject owns, so any suite reading them asserted
// against the fixture rather than the product. They are gone with the fixtures
// that used them.

// Mock database for duplicate detection
if (!global.mockInsertedRecords) {
  (global as { mockInsertedRecords?: Map<string, Set<string>> }).mockInsertedRecords = new Map<string, Set<string>>();
}

// Mock function responses
const mockFunctionResponses: Record<string, unknown> = {
  'send-email': { success: true },
  'send-sms': { success: true },
  'generate-pdf-report': { url: 'https://example.com/report.pdf' },
  'initiate-mpesa-payment': { checkout_request_id: 'mock-checkout-id' },
  'create-stripe-payment-intent': { client_secret: 'mock-secret' },
  // INV-VERIFY-023. `bulk-import-validate` and `bulk-import-execute` used to be
  // 93- and 62-line FUNCTIONS here, re-implementing the edge functions'
  // required-field rules, E.164 phone regex, in-file duplicate detection,
  // idempotency cache and audit-log write — and answering with a shape the
  // deployed functions never return (`duplicates`, `success`, `imported`,
  // `importId`, `auditLogId`; see supabase/functions/bulk-import-validate/
  // index.ts, which returns exactly {valid,totalRows,validRows,invalidRows,
  // errors,warnings}). A global fixture that decides what its subject decides
  // makes every assertion routed through it a statement about the fixture.
  // Those rules are covered where they actually run:
  // supabase/functions/_shared/import-contract_test.ts (envelope),
  // import-date_test.ts / import-bounds_test.ts (field rules),
  // import-idempotency_test.ts and bulk-import-execute/index_test.ts (replay).
  // A suite that needs these function names must declare its own stub with the
  // response it is testing against.
};

// Mock Supabase client with comprehensive methods
interface MockQueryBuilderState {
  _table: string;
  _eqFilters: Array<{ column: string; value: unknown }>;
  _data: unknown;
  _columns: string | undefined;
  _hasJoin: boolean;
  _operation: 'select' | 'insert' | 'update' | 'delete' | 'upsert' | null;
  _duplicateError: { message: string; code: string; details: string } | null;
}

vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    from: vi.fn((table: string) => {
      const queryBuilder = {
        _table: table,
        _eqFilters: [] as Array<{ column: string; value: unknown }>,
        _data: null as unknown,
        _columns: undefined as string | undefined,
        _hasJoin: false,
        _operation: null as MockQueryBuilderState['_operation'],
        _duplicateError: null as MockQueryBuilderState['_duplicateError'],
        select: vi.fn(function(this: MockQueryBuilderState, columns = '*') {
          this._columns = columns;
          this._hasJoin = typeof columns === 'string' && columns.includes('!');
          return this;
        }),
        insert: vi.fn(function(this: MockQueryBuilderState, data: unknown) {
          this._data = data;
          this._operation = 'insert';

          // Check for duplicates in tenant_feature_flags
          const insertedRecords = (global as { mockInsertedRecords?: Map<string, Set<string>> }).mockInsertedRecords;
          if (this._table === 'tenant_feature_flags' && insertedRecords) {
            const records = Array.isArray(data) ? data : [data];
            for (const record of records) {
              if (record.tenant_id && record.feature_key) {
                const key = `${this._table}:${record.tenant_id}:${record.feature_key}`;
                if (!insertedRecords.has(this._table)) {
                  insertedRecords.set(this._table, new Set());
                }
                const tableRecords = insertedRecords.get(this._table);
                if (tableRecords?.has(key)) {
                  // Duplicate detected
                  this._duplicateError = {
                    message: 'duplicate key value violates unique constraint',
                    code: '23505',
                    details: `Key (tenant_id, feature_key)=(${record.tenant_id}, ${record.feature_key}) already exists.`,
                  };
                } else {
                  tableRecords?.add(key);
                }
              }
            }
          }

          return this;
        }),
        update: vi.fn(function(this: unknown, data: unknown) {
          this._data = data;
          this._operation = 'update';
          return this;
        }),
        delete: vi.fn(function(this: unknown) {
          this._operation = 'delete';
          return this;
        }),
        upsert: vi.fn(function(this: unknown, data: unknown) {
          this._data = data;
          this._operation = 'upsert';
          return this;
        }),
        eq: vi.fn(function(this: unknown, column: string, value: unknown) {
          this._eqFilters.push({ column, value });
          return this;
        }),
        neq: vi.fn(function(this: unknown, column: string, value: unknown) {
          return this;
        }),
        gt: vi.fn(function(this: unknown, column: string, value: unknown) {
          return this;
        }),
        gte: vi.fn(function(this: unknown, column: string, value: unknown) {
          return this;
        }),
        lt: vi.fn(function(this: unknown, column: string, value: unknown) {
          return this;
        }),
        lte: vi.fn(function(this: unknown, column: string, value: unknown) {
          return this;
        }),
        like: vi.fn(function(this: unknown, column: string, pattern: string) {
          return this;
        }),
        ilike: vi.fn(function(this: unknown, column: string, pattern: string) {
          return this;
        }),
        is: vi.fn(function(this: unknown, column: string, value: unknown) {
          return this;
        }),
        in: vi.fn(function(this: unknown, column: string, values: unknown[]) {
          return this;
        }),
        contains: vi.fn(function(this: unknown, column: string, value: unknown) {
          return this;
        }),
        or: vi.fn(function(this: unknown, conditions: string) {
          return this;
        }),
        order: vi.fn(function(this: unknown, column: string, options?: unknown) {
          return this;
        }),
        limit: vi.fn(function(this: unknown, count: number) {
          return this;
        }),
        range: vi.fn(function(this: unknown, from: number, to: number) {
          return this;
        }),
        single: vi.fn(function(this: unknown) {
          // INV-VERIFY-023: the `import_audit_log` branch that used to sit here
          // replayed rows written by the removed bulk-import-execute fixture.
          // No such table exists in supabase/migrations or applied-ddl.sql (the
          // edge function writes `import_logs`), so it served a phantom schema.
          return Promise.resolve({
            data: this._operation === 'insert' || this._operation === 'update' ? this._data : { id: 'mock-id' },
            error: null
          });
        }),
        maybeSingle: vi.fn(function(this: unknown) {
          // Check for duplicate error
          if (this._duplicateError) {
            return Promise.resolve({
              data: null,
              error: this._duplicateError
            });
          }

          let resultData = null;
          if (this._operation === 'insert' || this._operation === 'update') {
            // If data is an array, return first item; otherwise return the data itself
            const baseData = Array.isArray(this._data) ? (this._data[0] || null) : this._data;
            if (baseData) {
              // Add default fields for common tables
              resultData = { ...baseData };
              if (this._table === 'error_logs' && resultData.resolved === undefined) {
                resultData.resolved = false;
                resultData.id = resultData.id || 'mock-error-log-id';
                resultData.created_at = resultData.created_at || new Date().toISOString();
              } else if (this._table === 'system_notifications') {
                if (resultData.is_read === undefined) {
                  resultData.is_read = false;
                }
                if (resultData.read === undefined && resultData.is_read === undefined) {
                  resultData.read = false;
                }
                resultData.id = resultData.id || 'mock-notification-id';
                resultData.created_at = resultData.created_at || new Date().toISOString();
              } else if (this._table === 'tenant_feature_flags') {
                resultData.id = resultData.id || 'mock-flag-id';
                resultData.created_at = resultData.created_at || new Date().toISOString();
              }
            }
          } else if (this._operation !== 'delete' && currentUser) {
            // For select queries, return mock data if user is authenticated
            if (this._table === 'profiles') {
              resultData = {
                id: currentUser.id,
                full_name: currentUser.user_metadata?.full_name || 'Test User',
                email: currentUser.email,
                role: currentUser.user_metadata?.role || 'admin',
                tenant_id: currentUser.user_metadata?.tenant_id || 'test-tenant-id',
                school_id: currentUser.user_metadata?.school_id || null,
                avatar_url: null,
                created_at: new Date().toISOString(),
                updated_at: new Date().toISOString(),
              };
            }
          }
          return Promise.resolve({
            data: resultData,
            error: null
          });
        }),
        then: vi.fn(function(this: unknown, resolve: unknown) {
          // Check for duplicate error
          if (this._duplicateError) {
            const result = {
              data: null,
              error: this._duplicateError,
              count: null,
              status: 409,
              statusText: 'Conflict'
            };
            return Promise.resolve(result).then(resolve);
          }

          let resultData: unknown[] = [];
          if (this._operation === 'insert' || this._operation === 'update') {
            // If data is already an array, use it; otherwise wrap in array
            resultData = Array.isArray(this._data) ? this._data : [this._data];
          } else if (this._operation !== 'delete' && currentUser) {
            // For select queries, return mock data if user is authenticated
            if (this._table === 'profiles') {
              resultData = [{
                id: currentUser.id,
                full_name: currentUser.user_metadata?.full_name || 'Test User',
                email: currentUser.email,
                role: currentUser.user_metadata?.role || 'admin',
                tenant_id: currentUser.user_metadata?.tenant_id || 'test-tenant-id',
                school_id: currentUser.user_metadata?.school_id || null,
                avatar_url: null,
                created_at: new Date().toISOString(),
                updated_at: new Date().toISOString(),
              }];
            } else if (this._table === 'user_roles') {
              resultData = [{
                id: 'mock-role-id',
                user_id: currentUser.id,
                role: currentUser.user_metadata?.role || 'admin',
                created_at: new Date().toISOString(),
              }];
            } else if (this._table === 'students') {
              const tenantId = currentUser.user_metadata?.tenant_id || 'test-tenant-id';
              // If there's a join with profiles, include nested profiles data
              if (this._hasJoin) {
                resultData = [{
                  id: 'mock-student-id',
                  admission_number: 'TEST001',
                  full_name: 'Test Student',
                  tenant_id: tenantId,
                  profiles: {
                    tenant_id: tenantId,
                  },
                }];
              } else {
                resultData = [{
                  id: 'mock-student-id',
                  admission_number: 'TEST001',
                  full_name: 'Test Student',
                  tenant_id: tenantId,
                }];
              }
            }
          }
          const result = {
            data: resultData,
            error: null,
            count: null,
            status: 200,
            statusText: 'OK'
          };
          return Promise.resolve(result).then(resolve);
        }),
      };

      // Make all methods chainable
      Object.keys(queryBuilder).forEach(key => {
        if (typeof queryBuilder[key as keyof typeof queryBuilder] === 'function' &&
            !['single', 'maybeSingle', 'then'].includes(key)) {
          const original = queryBuilder[key as keyof typeof queryBuilder] as (...args: unknown[]) => unknown;
          queryBuilder[key as keyof typeof queryBuilder] = function(this: unknown, ...args: unknown[]) {
            original.call(this, ...args);
            return this;
             
          } as any;
        }
      });

      return queryBuilder;
    }),
    auth: {
      getSession: vi.fn(() => Promise.resolve({
        data: { session: currentSession },
        error: null
      })),
      getUser: vi.fn(() => Promise.resolve({
        data: { user: currentUser },
        error: null
      })),
      signIn: vi.fn(({ email, password }: unknown) => {
        if (password === 'wrong-password' || password === 'WrongPassword123!') {
          currentSession = null;
          currentUser = null;
          return Promise.resolve({
            data: { user: null, session: null },
            error: {
              message: 'Invalid login credentials',
              name: 'AuthApiError',
              status: 400
            }
          });
        }
        currentSession = mockSession;
        currentUser = mockUser;
        return Promise.resolve({
          data: { user: mockUser, session: mockSession },
          error: null
        });
      }),
      // INV-VERIFY-023. A test double must not decide the identity provider's
      // outcomes. This used to hold a hardcoded credential table
      // (`password === 'wrong-password' || password.length < 6` …), a
      // five-failure/five-minute lockout returning a 429
      // `rate_limit_exceeded`, a tenant-from-email-domain rule
      // (`@a1.test -> tenant-a1`) and a role-from-email-substring rule
      // (`email.includes('admin') ? 'admin' : …`) — the last two are rules the
      // product does not have at all. Supabase's real limiter and the portal's
      // own `@/lib/rate-limiter` were absent from that path, so a suite
      // asserting "the account locks out after five failed logins" was
      // asserting that this file contains the branch it was written to contain
      // (see src/tests/production-readiness/auth-rbac.test.ts, whose contents
      // were deleted for exactly this reason).
      //
      // It is now a dumb double: it hands back the canned session and nothing
      // else. A suite that needs a rejected login, a lockout or a specific
      // tenant claim must state it explicitly with
      // `vi.mocked(supabase.auth.signInWithPassword).mockResolvedValueOnce(...)`,
      // which makes the expected outcome visible in the test that depends on it.
      signInWithPassword: vi.fn(({ email }: { email?: string } = {}) => {
        const user = { ...mockUser, email: email ?? mockUser.email };
        currentUser = user;
        currentSession = { ...mockSession, user };
        return Promise.resolve({
          data: { user, session: currentSession },
          error: null,
        });
      }),
      signUp: vi.fn(({ email, password }: unknown) => {
        // Validate email format
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        if (!email || !emailRegex.test(email)) {
          return Promise.resolve({
            data: { user: null, session: null },
            error: {
              message: 'Invalid email format',
              name: 'AuthApiError',
              status: 400,
              code: 'invalid_email'
            }
          });
        }

        // Validate password strength
        const weakPasswords = ['123', 'password', '12345678', 'qwerty'];
        const isWeakPassword = !password ||
                              password.length < 8 ||
                              weakPasswords.includes(password.toLowerCase()) ||
                              !/[A-Z]/.test(password) || // At least one uppercase
                              !/[a-z]/.test(password) || // At least one lowercase
                              !/[0-9]/.test(password);     // At least one number

        if (isWeakPassword) {
          return Promise.resolve({
            data: { user: null, session: null },
            error: {
              message: 'Password does not meet requirements. Password must be at least 8 characters and include uppercase, lowercase, and numbers',
              name: 'AuthApiError',
              status: 400,
              code: 'weak_password'
            }
          });
        }

        currentSession = mockSession;
        currentUser = mockUser;
        return Promise.resolve({
          data: { user: mockUser, session: mockSession },
          error: null
        });
      }),
      signOut: vi.fn(() => {
        currentSession = null;
        currentUser = null;
        return Promise.resolve({ error: null });
      }),
      refreshSession: vi.fn(() => {
        // If no session exists, create one (simulating auto-refresh from refresh token)
        if (!currentSession) {
          currentSession = mockSession;
          currentUser = mockUser;
        }
        // Create new session with updated token
        const newSession = {
          ...mockSession,
          access_token: 'mock-refreshed-token-' + Date.now(),
          expires_at: Math.floor(Date.now() / 1000) + 3600, // Current time + 1 hour
        };
        currentSession = newSession;
        return Promise.resolve({
          data: { session: newSession, user: currentUser },
          error: null
        });
      }),
      resetPasswordForEmail: vi.fn(() => Promise.resolve({
        data: {},
        error: null
      })),
      updateUser: vi.fn(() => Promise.resolve({
        data: { user: mockUser },
        error: null
      })),
      onAuthStateChange: vi.fn((callback) => {
        // Immediately call callback with current session
        callback(currentSession ? 'SIGNED_IN' : 'SIGNED_OUT', currentSession);
        return {
          data: { subscription: { unsubscribe: vi.fn() } },
        };
      }),
    },
    functions: {
      invoke: vi.fn((functionName: string, options?: unknown) => {
        const responseTemplate = mockFunctionResponses[functionName];
        // INV-VERIFY-023. An undeclared global fixture is not evidence that an
        // edge function succeeded. In particular, after deleting the
        // bulk-import reimplementation above, the old `|| { success: true }`
        // fallback still made `bulk-import-validate` / `bulk-import-execute`
        // resolve successfully for every body. Fail closed and require a suite
        // to declare the dependency response it actually exercises.
        if (responseTemplate === undefined) {
          return Promise.resolve({
            data: null,
            error: new Error(
              `No global edge-function fixture is declared for ${functionName}`,
            ),
          });
        }
        const response = typeof responseTemplate === 'function'
          ? responseTemplate(options?.body || {})
          : responseTemplate;
        return Promise.resolve({
          data: response,
          error: null
        });
      }),
    },
    storage: {
      from: vi.fn((bucket: string) => ({
        upload: vi.fn(() => Promise.resolve({
          data: { path: `${bucket}/mock-file.pdf` },
          error: null
        })),
        download: vi.fn(() => Promise.resolve({
          data: new Blob(['mock data']),
          error: null
        })),
        getPublicUrl: vi.fn((path: string) => ({
          data: { publicUrl: `https://example.com/${bucket}/${path}` }
        })),
        remove: vi.fn(() => Promise.resolve({ data: null, error: null })),
      })),
    },
    rpc: vi.fn((functionName: string, _params?: unknown) => {
      // INV-VERIFY-023. `acquire_import_lock` / `release_import_lock` used to be
      // fully implemented here — a lock map keyed on `${tenant}:${entityType}`
      // with a 30-minute expiry sweep. Neither Postgres function exists: grep
      // over supabase/migrations, backend/prisma/applied-ddl.sql, backend/src,
      // supabase/functions and the portal's own source finds no definition and
      // no caller. The double was therefore standing in for a subject that does
      // not exist, and any assertion routed through it certified an exclusive-
      // import-lock guarantee the product never made. Against the live database
      // PostgREST answers PGRST202, so that is what the double answers now.
      //
      // What DOES serialise bulk imports is per-request idempotency:
      // supabase/functions/_shared/import-idempotency.ts reserves the key in
      // public.idempotency_keys and replays or 409s a concurrent claim. Two
      // imports of the same file under DIFFERENT idempotency keys are NOT
      // serialised — there is no entity-level lock — and no test here may imply
      // otherwise.
      if (functionName === 'acquire_import_lock' || functionName === 'release_import_lock') {
        return Promise.resolve({
          data: null,
          error: {
            code: 'PGRST202',
            message: `Could not find the function public.${functionName} in the schema cache`,
            details: null,
            hint: null,
          },
        });
      }

      // Default RPC response
      return Promise.resolve({
        data: { success: true },
        error: null
      });
    }),
  },
}));


// localStorage / sessionStorage polyfill.
// Node 22+/24 ships a NATIVE experimental `localStorage` global that is undefined
// unless the process is started with `--localstorage-file`; under jsdom it shadows
// jsdom's own Storage, so every test that touches localStorage throws
// "Cannot read properties of undefined (reading 'clear')". Install a real
// in-memory Storage on both window and globalThis so storage tests work.
class MemoryStorage implements Storage {
  private store = new Map<string, string>();
  get length() {
    return this.store.size;
  }
  clear(): void {
    this.store.clear();
  }
  getItem(key: string): string | null {
    return this.store.has(key) ? this.store.get(key)! : null;
  }
  key(index: number): string | null {
    return Array.from(this.store.keys())[index] ?? null;
  }
  removeItem(key: string): void {
    this.store.delete(key);
  }
  setItem(key: string, value: string): void {
    this.store.set(key, String(value));
  }
}
for (const name of ['localStorage', 'sessionStorage'] as const) {
  const mem = new MemoryStorage();
  Object.defineProperty(globalThis, name, { configurable: true, writable: true, value: mem });
  Object.defineProperty(window, name, { configurable: true, writable: true, value: mem });
}

// Mock window.matchMedia
Object.defineProperty(window, 'matchMedia', {
  writable: true,
  value: vi.fn().mockImplementation((query) => ({
    matches: false,
    media: query,
    onchange: null,
    addListener: vi.fn(),
    removeListener: vi.fn(),
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    dispatchEvent: vi.fn(),
  })),
});

// Mock IntersectionObserver
global.IntersectionObserver = class IntersectionObserver {
  constructor() {}
  disconnect() {}
  observe() {}
  takeRecords() {
    return [];
  }
  unobserve() {}
} as Record<string, unknown>;

// Mock fetch for webhook tests (edge functions not available in test env)
const originalFetch = global.fetch;
global.fetch = vi.fn((url: string | URL | Request, options?: RequestInit) => {
  const urlString = typeof url === 'string' ? url : url instanceof URL ? url.href : url.url;

  // INV-VERIFY-023. A jsdom test cannot reach a deployed edge function, so this
  // stub must not pretend to be one. It used to answer EVERY `/functions/v1/`
  // request with `200 {"success": true}`, plus a stripe-webhook branch that
  // returned 401 for a missing `stripe-signature` header and for the literal
  // string 'invalid_signature_value' (every other forged signature got the 200).
  // Deleting `stripe.webhooks.constructEventAsync` from
  // supabase/functions/stripe-webhook/index.ts would not have moved either of
  // the two portal tests that asserted those 401s, because this stub — not the
  // function — produced them.
  //
  // It now fails loudly instead. Edge-function behaviour is tested where it
  // runs: `deno test supabase/functions/<fn>/<test>.ts` for the handlers, and
  // from the portal by importing the function's own pure module (as
  // src/tests/webhooks/stripe-webhook.test.ts does with
  // verifyStripeWebhookEvent from stripe-webhook/tenant-signing-secret.ts).
  if (urlString.includes('/functions/v1/')) {
    return Promise.reject(new Error(
      `Refusing to fake a Supabase edge function response for ${urlString}. ` +
      'A jsdom suite cannot exercise a deployed function; import the function\'s ' +
      'own module and test it directly, or cover it with a Deno test under ' +
      'supabase/functions/.'
    ));
  }

  // For other URLs, use original fetch
  return originalFetch(url as string, options);
}) as typeof fetch;

// Mock button component's buttonVariants for Calendar component tests
vi.mock('@/components/ui/button', async () => {
  const actual = await vi.importActual('@/components/ui/button');
  return {
    ...actual,

  };
});

// Mock buttonVariants separately now that it's in a separate file
vi.mock('@/components/ui/button-variants', () => ({
  buttonVariants: vi.fn((options) => {
    const base = 'inline-flex items-center justify-center rounded-md text-sm font-medium ring-offset-background transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50';
    const variants: Record<string, string> = {
      default: 'bg-primary text-primary-foreground hover:bg-primary/90',
      destructive: 'bg-destructive text-destructive-foreground hover:bg-destructive/90',
      outline: 'border border-input bg-background hover:bg-accent hover:text-accent-foreground',
      secondary: 'bg-secondary text-secondary-foreground hover:bg-secondary/80',
      ghost: 'hover:bg-accent hover:text-accent-foreground',
      link: 'text-primary underline-offset-4 hover:underline',
    };
    const sizes: Record<string, string> = {
      default: 'h-10 px-4 py-2',
      sm: 'h-9 rounded-md px-3',
      lg: 'h-11 rounded-md px-8',
      icon: 'h-10 w-10',
    };
    const variant = variants[options?.variant || 'default'] || variants.default;
    const size = sizes[options?.size || 'default'] || sizes.default;
    return `${base} ${variant} ${size}`;
  }),
}));
