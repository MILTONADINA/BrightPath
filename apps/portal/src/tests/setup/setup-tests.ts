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
  var mockDatabase: { students: Map<string, unknown> } | undefined;
  var importLocks: Map<string, { userId: string; timestamp: number }> | undefined;
  var mockInsertedRecords: Map<string, Set<string>> | undefined;
  var authAttempts: Map<string, { count: number; lastAttempt: number }> | undefined;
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

// Mock database for bulk import tests
if (!global.mockDatabase) {
   
    (global as { mockDatabase?: { students: Map<string, unknown> } }).mockDatabase = {
     
    students: new Map<string, unknown>([
      ['STU999', { id: '999', admission_number: 'STU999', full_name: 'Existing Student', email: 'existing@example.com' }],
    ]),
  };
}

// Mock import locks for concurrency control
if (!global.importLocks) {
  (global as { importLocks?: Map<string, { userId: string; timestamp: number }> }).importLocks = new Map<string, { userId: string; timestamp: number }>();
}

// Mock database for duplicate detection
if (!global.mockInsertedRecords) {
  (global as { mockInsertedRecords?: Map<string, Set<string>> }).mockInsertedRecords = new Map<string, Set<string>>();
}

// Rate limiting tracking
if (!global.authAttempts) {
  (global as { authAttempts?: Map<string, { count: number; lastAttempt: number }> }).authAttempts = new Map<string, { count: number; lastAttempt: number }>();
}

// Mock function responses
const mockFunctionResponses: Record<string, unknown> = {
  'send-email': { success: true },
  'send-sms': { success: true },
  'generate-pdf-report': { url: 'https://example.com/report.pdf' },
  'initiate-mpesa-payment': { checkout_request_id: 'mock-checkout-id' },
  'create-stripe-payment-intent': { client_secret: 'mock-secret' },
  'bulk-import-validate': (body: unknown) => {
    const bodyData = body as { rows?: unknown[]; entityType?: string };
    const rows = bodyData.rows || [];
    const entityType = bodyData.entityType;
    const errors: unknown[] = [];
    const seenKeys = new Map<string, number>(); // Track first occurrence index
    const validRows: unknown[] = [];
    const duplicates: unknown[] = [];
    const warnings: unknown[] = [];
    interface ImportRow {
      full_name?: string;
      admission_number?: string;
      email?: string;
      phone?: string;
      [key: string]: unknown;
    }
    const mockDb = (global as { mockDatabase?: { students: Map<string, unknown> } }).mockDatabase;

    rows.forEach((r: unknown, index: number) => {
      const row = r as ImportRow;
      const rowErrors: unknown[] = [];

      // Validate required fields
      if (entityType === 'students') {
        if (!row.full_name) {
          rowErrors.push({ row: index, field: 'full_name', message: 'full_name is required' });
        }
        if (!row.admission_number) {
          rowErrors.push({ row: index, field: 'admission_number', message: 'admission_number is required' });
        }
      }

      // Validate email format
      if (row.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(row.email)) {
        rowErrors.push({ row: index, field: 'email', message: 'Invalid email format' });
      }

      // Validate phone format (E.164: +1234567890 or 1234567890, min 7 digits, max 15)
      if (row.phone && !/^\+?[1-9]\d{6,14}$/.test(row.phone)) {
        rowErrors.push({ row: index, field: 'phone', message: 'Invalid phone format (E.164)' });
      }

      // Detect duplicates within file
      if (row.admission_number) {
        const key = `${entityType}:${row.admission_number}`;
        if (seenKeys.has(key)) {
          const firstIndex = seenKeys.get(key)!;
          duplicates.push({
            row: index,
            admission_number: row.admission_number,
            duplicateOf: firstIndex,
            message: 'Duplicate admission number in file',
          });
          rowErrors.push({ row: index, field: 'admission_number', message: 'Duplicate admission number in file' });
        } else {
          seenKeys.set(key, index);
        }
      }

      // Check for existing records in database
      if (entityType === 'students' && row.admission_number && mockDb?.students) {
        if (mockDb.students.has(row.admission_number)) {
          const existing = mockDb.students.get(row.admission_number);
          duplicates.push({
            row: index,
            admission_number: row.admission_number,
            existing: existing,
            message: 'Record already exists in database',
          });
          warnings.push({
            row: index,
            admission_number: row.admission_number,
            message: 'Will update existing record',
          });
        }
      }

      if (rowErrors.length > 0) {
        errors.push(...rowErrors);
      } else {
        validRows.push(row);
      }
    });

    return {
      valid: errors.length === 0,
      validRows: validRows.length,
      invalidRows: errors.length > 0 ? rows.length - validRows.length : 0,
      totalRows: rows.length,
      errors,
      duplicates: duplicates.length > 0 ? duplicates : undefined,
      warnings: warnings.length > 0 ? warnings : undefined,
    };
  },
  'bulk-import-execute': (body: unknown) => {
    // Track idempotency keys for caching
    if (!global.idempotencyCache) {
      (global as { idempotencyCache?: Map<string, unknown> }).idempotencyCache = new Map();
    }
    const cache = (global as { idempotencyCache?: Map<string, unknown> }).idempotencyCache;

    const idempotencyKey = body.idempotencyKey;
    if (idempotencyKey && cache.has(idempotencyKey)) {
      // Return cached result
      return cache.get(idempotencyKey);
    }

    // Validate rows and count successes/failures
    const rows = body.rows || [];
    const errors: unknown[] = [];
    const validRows = rows.filter((r: unknown, index: number) => {
      const row = r as { full_name?: string; admission_number?: string; [key: string]: unknown };
      if (body.entityType === 'students') {
        if (!row.full_name || !row.admission_number) {
          errors.push({
            row: index,
            field: !row.full_name ? 'full_name' : 'admission_number',
            message: !row.full_name ? 'full_name is required' : 'admission_number is required',
          });
          return false;
        }
      }
      return true;
    });
    const failedCount = rows.length - validRows.length;

    const result = {
      success: true,
      imported: validRows.length,
      created: validRows.length,
      updated: 0,
      failed: failedCount,
      totalRows: rows.length,
      errors: errors.length > 0 ? errors : undefined,
      importId: `mock-import-${Date.now()}`,
      auditLogId: `audit-log-${Date.now()}`,
      idempotencyKey: idempotencyKey || `mock-key-${Date.now()}`,
    };

    if (idempotencyKey) {
      cache.set(idempotencyKey, result);
    }

    // Also create a mock audit log entry
    if (!global.mockAuditLogs) {
      (global as { mockAuditLogs?: Map<string, unknown> }).mockAuditLogs = new Map();
    }
    const auditLogs = (global as { mockAuditLogs?: Map<string, unknown> }).mockAuditLogs;
    auditLogs.set(result.auditLogId, {
      id: result.auditLogId,
      status: 'completed',
      total_rows: rows.length,
      imported_rows: validRows.length,
      failed_rows: failedCount,
      entity_type: body.entityType,
      created_at: new Date().toISOString(),
    });

    return result;
  },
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
          // Handle import_audit_log queries
          if (this._table === 'import_audit_log' && this._eqFilters) {
            const auditLogs = (global as { mockAuditLogs?: Map<string, unknown> }).mockAuditLogs || new Map();
            const idFilter = this._eqFilters.find((f: unknown) => f.column === 'id');
            if (idFilter) {
              const auditLog = auditLogs.get(idFilter.value);
              if (auditLog) {
                return Promise.resolve({ data: auditLog, error: null });
              }
            }
          }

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
      signInWithPassword: vi.fn(({ email, password }: unknown) => {
        // Check rate limiting
        const authAttempts = (global as { authAttempts?: Map<string, { count: number; lastAttempt: number }> }).authAttempts;
        const now = Date.now();
        const attemptKey = email || 'unknown';

        if (!authAttempts.has(attemptKey)) {
          authAttempts.set(attemptKey, { count: 0, lastAttempt: now });
        }

        const attemptData = authAttempts.get(attemptKey);
        // Reset if more than 5 minutes have passed
        if (now - attemptData.lastAttempt > 5 * 60 * 1000) {
          attemptData.count = 0;
        }
        attemptData.lastAttempt = now;

        // Simulate successful login for valid credentials
        // Check for invalid emails or wrong passwords
        const isInvalidEmail = email === 'invalid@test.com' ||
                              email === 'nonexistent@a1.test' ||
                              !email ||
                              !email.includes('@');
        const isWrongPassword = password === 'wrong-password' ||
                               password === 'WrongPassword123!' ||
                               password === 'wrongpassword' ||
                               !password ||
                               password.length < 6;

        if (isInvalidEmail || isWrongPassword) {
          attemptData.count++;

          // Rate limit after 5 failed attempts
          if (attemptData.count >= 5) {
            return Promise.resolve({
              data: { user: null, session: null },
              error: {
                message: 'Too many login attempts. Please try again later.',
                name: 'AuthApiError',
                status: 429,
                code: 'rate_limit_exceeded'
              }
            });
          }

          currentSession = null;
          currentUser = null;
          return Promise.resolve({
            data: { user: null, session: null },
            error: {
              message: 'Invalid login credentials',
              name: 'AuthApiError',
              status: 400,
              code: 'invalid_credentials'
            }
          });
        }

        // Successful login - reset counter
        attemptData.count = 0;

        // Set user metadata based on email
        // Extract tenant from email domain (a1.test -> tenant-a1, b1.test -> tenant-b1)
        let tenantId = 'test-tenant-id';
        if (email.includes('@a1.test')) {
          tenantId = 'tenant-a1';
        } else if (email.includes('@b1.test')) {
          tenantId = 'tenant-b1';
        }

        const userWithMetadata = {
          ...mockUser,
          email: email,
          user_metadata: {
            ...mockUser.user_metadata,
            role: email.includes('admin') ? 'admin' :
                  email.includes('principal') ? 'principal' :
                  email.includes('parent') ? 'parent' : 'teacher',
            tenant_id: tenantId,
            full_name: email.includes('admin') ? 'Admin User' :
                      email.includes('principal') ? 'Principal User' : 'Test User',
          }
        };

        currentUser = userWithMetadata;
        const sessionWithUser = {
          ...mockSession,
          user: userWithMetadata,
        };
        currentSession = sessionWithUser;

        return Promise.resolve({
          data: { user: userWithMetadata, session: sessionWithUser },
          error: null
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
        const responseTemplate = mockFunctionResponses[functionName] || { success: true };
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
    rpc: vi.fn((functionName: string, params?: unknown) => {
      const locks = (global as { importLocks?: Map<string, { userId: string; timestamp: number }> }).importLocks;

      if (functionName === 'acquire_import_lock') {
        const { p_tenant_id, p_entity_type, p_user_id } = params || {};
        const lockKey = `${p_tenant_id}:${p_entity_type}`;

        // Check if lock already exists
        if (locks.has(lockKey)) {
          const existingLock = locks.get(lockKey);
          // Check if lock is expired (30 minutes = 1800000 ms)
          const lockAge = Date.now() - existingLock.timestamp;
          if (lockAge > 1800000) {
            // Lock expired, remove it
            locks.delete(lockKey);
          } else {
            // Lock still active
            return Promise.resolve({
              data: {
                success: false,
                error: 'Import already in progress for this entity type',
              },
              error: null,
            });
          }
        }

        // Acquire lock
        locks.set(lockKey, {
          userId: p_user_id,
          timestamp: Date.now(),
        });

        return Promise.resolve({
          data: { success: true },
          error: null,
        });
      }

      if (functionName === 'release_import_lock') {
        const { p_tenant_id, p_entity_type } = params || {};
        const lockKey = `${p_tenant_id}:${p_entity_type}`;
        locks.delete(lockKey);

        return Promise.resolve({
          data: { success: true },
          error: null,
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

  // Mock edge function webhook endpoints
  if (urlString.includes('/functions/v1/')) {
    const headers = options?.headers as Record<string, string> || {};
    const hasStripeSignature = headers['stripe-signature'];
    const hasWebhookSignature = headers['x-webhook-signature'];
    const hasWebhookTimestamp = headers['x-webhook-timestamp'];

    // Stripe webhook validation
    if (urlString.includes('stripe-webhook')) {
      if (!hasStripeSignature) {
        return Promise.resolve(new Response(
          JSON.stringify({ error: 'Missing signature' }),
          { status: 401, headers: { 'Content-Type': 'application/json' } }
        ));
      }

      if (hasStripeSignature === 'invalid_signature_value') {
        return Promise.resolve(new Response(
          JSON.stringify({ error: 'Invalid signature' }),
          { status: 401, headers: { 'Content-Type': 'application/json' } }
        ));
      }
    }

    // HMAC webhook validation
    if (urlString.includes('process-') || urlString.includes('cleanup-') || urlString.includes('send-event-')) {
      if (!hasWebhookSignature) {
        return Promise.resolve(new Response(
          JSON.stringify({ error: 'Missing x-webhook-signature' }),
          { status: 401, headers: { 'Content-Type': 'application/json' } }
        ));
      }

      if (!hasWebhookTimestamp) {
        return Promise.resolve(new Response(
          JSON.stringify({ error: 'Missing x-webhook-timestamp' }),
          { status: 401, headers: { 'Content-Type': 'application/json' } }
        ));
      }

      // Validate timestamp is numeric
      const timestamp = Number(hasWebhookTimestamp);
      if (isNaN(timestamp)) {
        return Promise.resolve(new Response(
          JSON.stringify({ error: 'Invalid timestamp format' }),
          { status: 401, headers: { 'Content-Type': 'application/json' } }
        ));
      }

      // Check for timestamps too old (>5 minutes)
      const now = Math.floor(Date.now() / 1000);
      if (timestamp < now - 300) {
        return Promise.resolve(new Response(
          JSON.stringify({ error: 'Timestamp expired or too old' }),
          { status: 401, headers: { 'Content-Type': 'application/json' } }
        ));
      }

      // Check for timestamps in the future
      if (timestamp > now + 60) { // Allow 1 minute clock skew
        return Promise.resolve(new Response(
          JSON.stringify({ error: 'Timestamp expired or in the future' }),
          { status: 401, headers: { 'Content-Type': 'application/json' } }
        ));
      }

      // Validate signature (invalid signatures should return 401)
      if (hasWebhookSignature === 'invalid_signature_value' || hasWebhookSignature === 'invalid_signature') {
        return Promise.resolve(new Response(
          JSON.stringify({ error: 'Invalid signature' }),
          { status: 401, headers: { 'Content-Type': 'application/json' } }
        ));
      }
    }

    // Mock successful webhook response
    return Promise.resolve(new Response(
      JSON.stringify({ success: true }),
      { status: 200, headers: { 'Content-Type': 'application/json' } }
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

