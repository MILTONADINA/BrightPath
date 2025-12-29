// Standard ESM imports for test setup
import React from 'react';
import { cleanup } from '@testing-library/react';
import * as matchers from '@testing-library/jest-dom/matchers';
import { expect, afterEach, vi, beforeAll } from 'vitest';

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
        const request = {
          onsuccess: null as ((event: unknown) => void) | null,
          onerror: null as ((event: unknown) => void) | null,
          onupgradeneeded: null as ((event: unknown) => void) | null,
          result: null as IDBDatabase | null,
          error: null as DOMException | null,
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
                  createIndex: vi.fn(),
                  keyPath: options?.keyPath,
                };
              },
              transaction: (storeNames: string | string[], mode = 'readonly') => {
                const storeList = Array.isArray(storeNames) ? storeNames : [storeNames];
                return {
                  objectStore: (storeName: string) => {
                    if (!stores[storeName]) stores[storeName] = {};

                    return {
                      add: (value: unknown, key?: unknown) => {
                        const req = { onsuccess: null as ((event: Event) => void) | null, onerror: null as ((event: Event) => void) | null, result: null as IDBRequest['result'] };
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
                      put: (value: unknown, key?: unknown) => {
                        const req = { onsuccess: null as ((event: Event) => void) | null, onerror: null as ((event: Event) => void) | null, result: null as IDBRequest['result'] };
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
                              req.result = undefined;
                              req.onsuccess?.({ target: req } as Event);
                              return;
                            }
                            const finalKey = key || (value as { id?: string })?.id;
                            if (!stores[storeName]) stores[storeName] = {};
                            // Deep clone the value to prevent mutations from affecting stored data
                            stores[storeName][finalKey] = JSON.parse(JSON.stringify(value));
                            req.result = finalKey;
                            req.onsuccess?.({ target: req } as Event);
                          } catch (err) {
                            req.onerror?.({ target: req, error: err } as unknown as Event);
                          }
                        }, 0);
                        return req;
                      },
                      getAll: (query?: unknown) => {
                        const req = { onsuccess: null as ((event: Event) => void) | null, onerror: null as ((event: Event) => void) | null, result: null as IDBRequest['result'] };
                        setTimeout(() => {
                          try {
                            // Ensure store exists and get current values
                            if (!stores[storeName]) {
                              stores[storeName] = {};
                            }
                            const values = Object.values(stores[storeName]);
                            // Return clones to prevent mutations
                            req.result = values.map(item => JSON.parse(JSON.stringify(item)));
                            req.onsuccess?.({ target: req } as Event);
                          } catch (err) {
                            req.onerror?.({ target: req, error: err } as unknown as Event);
                          }
                        }, 0);
                        return req;
                      },
                      index: (indexName: string) => {
                        return {
                          getAll: (value?: unknown) => {
                            const req = { onsuccess: null as ((event: Event) => void) | null, onerror: null as ((event: Event) => void) | null, result: null as IDBRequest['result'] };
                            setTimeout(() => {
                              try {
                                const results = Object.values(stores[storeName]).filter((item: unknown) => {
                                  if (indexName === "tenant_id" && value !== undefined) {
                                    return (item as { tenant_id?: unknown })?.tenant_id === value;
                                  }
                                  if (indexName === "synced" && value !== undefined) {
                                    return (item as { synced?: unknown })?.synced === value;
                                  }
                                  return true;
                                });
                                // Return clones to prevent mutations
                                req.result = results.map(item => JSON.parse(JSON.stringify(item)));
                                req.onsuccess?.({ target: req } as Event);
                              } catch (err) {
                                req.onerror?.({ target: req, error: err } as unknown as Event);
                              }
                            }, 0);
                            return req;
                          },
                        };
                      },
                      get: (key: unknown) => {
                        const req = { onsuccess: null as ((event: Event) => void) | null, onerror: null as ((event: Event) => void) | null, result: null as IDBRequest['result'] };
                        setTimeout(() => {
                          try {
                            const stored = stores[storeName][key as string];
                            // Return a clone to prevent mutations
                            req.result = stored ? JSON.parse(JSON.stringify(stored)) : undefined;
                            req.onsuccess?.({ target: req } as Event);
                          } catch (err) {
                            req.onerror?.({ target: req, error: err } as unknown as Event);
                          }
                        }, 0);
                        return req;
                      },
                      delete: (key: unknown) => {
                        const req = { onsuccess: null as ((event: Event) => void) | null, onerror: null as ((event: Event) => void) | null };
                        setTimeout(() => {
                          try {
                            delete stores[storeName][key as string];
                            req.onsuccess?.({ target: req } as Event);
                          } catch (err) {
                            req.onerror?.({ target: req, error: err } as unknown as Event);
                          }
                        }, 0);
                        return req;
                      },
                      clear: () => {
                        const req = {
                          onsuccess: null as ((event: Event) => void) | null,
                          onerror: null as ((event: Event) => void) | null,
                          result: undefined as unknown,
                        };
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
                        req.result = undefined;
                        // Use setTimeout for async behavior but clear happens first
                        setTimeout(() => {
                          try {
                            req.onsuccess?.({ target: req } as Event);
                          } catch (err) {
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
  };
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
   
  (global as { mockDatabase?: { students: Map<string, any> } }).mockDatabase = {
     
    students: new Map<string, any>([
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
    const { rows = [], entityType } = body;
    const errors: unknown[] = [];
    const seenKeys = new Map<string, number>(); // Track first occurrence index
    const validRows: unknown[] = [];
    const duplicates: unknown[] = [];
    const warnings: unknown[] = [];
    const mockDb = (global as { mockDatabase?: { students: Map<string, unknown> } }).mockDatabase;

    rows.forEach((row: unknown, index: number) => {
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
      if (body.entityType === 'students') {
        if (!r.full_name || !r.admission_number) {
          errors.push({
            row: index,
            field: !r.full_name ? 'full_name' : 'admission_number',
            message: !r.full_name ? 'full_name is required' : 'admission_number is required',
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
vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    from: vi.fn((table: string) => {
      const queryBuilder = {
        _table: table,
        _eqFilters: [] as Array<{ column: string; value: unknown }>,
        select: vi.fn(function(this: unknown, columns = '*') {
          this._columns = columns;
          this._hasJoin = typeof columns === 'string' && columns.includes('!');
          return this;
        }),
        insert: vi.fn(function(this: unknown, data: unknown) {
          this._data = data;
          this._operation = 'insert';

          // Check for duplicates in tenant_feature_flags
          const insertedRecords = (global as { mockInsertedRecords?: Map<string, Set<string>> }).mockInsertedRecords;
          if (this._table === 'tenant_feature_flags') {
            const records = Array.isArray(data) ? data : [data];
            for (const record of records) {
              if (record.tenant_id && record.feature_key) {
                const key = `${this._table}:${record.tenant_id}:${record.feature_key}`;
                if (!insertedRecords.has(this._table)) {
                  insertedRecords.set(this._table, new Set());
                }
                const tableRecords = insertedRecords.get(this._table);
                if (tableRecords.has(key)) {
                  // Duplicate detected
                  this._duplicateError = {
                    message: 'duplicate key value violates unique constraint',
                    code: '23505',
                    details: `Key (tenant_id, feature_key)=(${record.tenant_id}, ${record.feature_key}) already exists.`,
                  };
                } else {
                  tableRecords.add(key);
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
          } as Record<string, unknown>;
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

// Mock Chakra UI components that have issues in test environment
vi.mock('@chakra-ui/react', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@chakra-ui/react')>();
  
  // Create accessible mock components for complex Chakra components
  const createMockComponent = (displayName: string, defaultRole?: string) => {
    const MockComponent = React.forwardRef<HTMLDivElement, { children?: React.ReactNode; [key: string]: unknown }>(
      ({ children, ...props }, ref) => {
        // Add appropriate ARIA attributes based on component type
        const ariaProps: Record<string, unknown> = {};
        if (defaultRole) ariaProps.role = defaultRole;
        
        return React.createElement('div', { 
          ref,
          'data-testid': displayName.toLowerCase(),
          ...ariaProps,
          ...props 
        }, children);
      }
    );
    MockComponent.displayName = displayName;
    return MockComponent;
  };

  // Create accessible checkbox mock
  const MockCheckbox = React.forwardRef<HTMLInputElement, { children?: React.ReactNode; isChecked?: boolean; onChange?: (e: React.ChangeEvent<HTMLInputElement>) => void; [key: string]: unknown }>(
    ({ children, isChecked, onChange, id, ...props }, ref) => {
      return React.createElement('label', { className: 'chakra-checkbox' },
        React.createElement('input', {
          ref,
          type: 'checkbox',
          checked: isChecked,
          onChange,
          id,
          'aria-checked': isChecked,
          ...props
        }),
        React.createElement('span', { className: 'chakra-checkbox__label' }, children)
      );
    }
  );
  MockCheckbox.displayName = 'Checkbox';

  // Create accessible input mock
  const MockInput = React.forwardRef<HTMLInputElement, { [key: string]: unknown }>(
    (props, ref) => {
      return React.createElement('input', {
        ref,
        className: 'chakra-input',
        ...props
      });
    }
  );
  MockInput.displayName = 'Input';

  // Create accessible menu button mock
  const MockMenuButton = React.forwardRef<HTMLButtonElement, { children?: React.ReactNode; [key: string]: unknown }>(
    ({ children, ...props }, ref) => {
      return React.createElement('button', {
        ref,
        type: 'button',
        'aria-haspopup': 'menu',
        ...props
      }, children);
    }
  );
  MockMenuButton.displayName = 'MenuButton';

  // Create accessible modal header mock
  const MockModalHeader = React.forwardRef<HTMLDivElement, { children?: React.ReactNode; [key: string]: unknown }>(
    ({ children, ...props }, ref) => {
      return React.createElement('header', {
        ref,
        ...props
      }, children);
    }
  );
  MockModalHeader.displayName = 'ModalHeader';

  // Create Modal mocks with proper structure
  const MockModal = React.forwardRef<HTMLDivElement, { isOpen?: boolean; onClose?: () => void; children?: React.ReactNode; [key: string]: unknown }>(
    ({ isOpen, onClose, children, ...props }, ref) => {
      if (!isOpen) return null;
      return React.createElement('div', {
        ref,
        role: 'dialog',
        'aria-modal': 'true',
        'data-testid': 'modal',
        ...props
      }, children);
    }
  );
  MockModal.displayName = 'Modal';

  const MockModalOverlay = React.forwardRef<HTMLDivElement, { [key: string]: unknown }>(
    (props, ref) => React.createElement('div', { ref, 'data-testid': 'modal-overlay', ...props })
  );
  MockModalOverlay.displayName = 'ModalOverlay';

  const MockModalContent = React.forwardRef<HTMLDivElement, { children?: React.ReactNode; [key: string]: unknown }>(
    ({ children, ...props }, ref) => React.createElement('div', { ref, role: 'document', 'data-testid': 'modal-content', ...props }, children)
  );
  MockModalContent.displayName = 'ModalContent';

  const MockModalBody = React.forwardRef<HTMLDivElement, { children?: React.ReactNode; [key: string]: unknown }>(
    ({ children, ...props }, ref) => React.createElement('div', { ref, 'data-testid': 'modal-body', ...props }, children)
  );
  MockModalBody.displayName = 'ModalBody';

  const MockModalFooter = React.forwardRef<HTMLDivElement, { children?: React.ReactNode; [key: string]: unknown }>(
    ({ children, ...props }, ref) => React.createElement('div', { ref, 'data-testid': 'modal-footer', ...props }, children)
  );
  MockModalFooter.displayName = 'ModalFooter';

  const MockModalCloseButton = React.forwardRef<HTMLButtonElement, { [key: string]: unknown }>(
    (props, ref) => React.createElement('button', { ref, type: 'button', 'aria-label': 'Close', 'data-testid': 'modal-close', ...props })
  );
  MockModalCloseButton.displayName = 'ModalCloseButton';

  // Create Drawer mocks
  const MockDrawerCloseButton = React.forwardRef<HTMLButtonElement, { [key: string]: unknown }>(
    (props, ref) => React.createElement('button', { ref, type: 'button', 'aria-label': 'Close drawer', 'data-testid': 'drawer-close', ...props })
  );
  MockDrawerCloseButton.displayName = 'DrawerCloseButton';

  // Create AlertDialog mocks (similar to Modal)
  const MockAlertDialog = React.forwardRef<HTMLDivElement, { isOpen?: boolean; onClose?: () => void; children?: React.ReactNode; [key: string]: unknown }>(
    ({ isOpen, onClose, children, ...props }, ref) => {
      if (!isOpen) return null;
      return React.createElement('div', {
        ref,
        role: 'alertdialog',
        'aria-modal': 'true',
        'data-testid': 'alertdialog',
        ...props
      }, children);
    }
  );
  MockAlertDialog.displayName = 'AlertDialog';

  const MockAlertDialogHeader = React.forwardRef<HTMLDivElement, { children?: React.ReactNode; [key: string]: unknown }>(
    ({ children, ...props }, ref) => React.createElement('header', { ref, 'data-testid': 'alertdialog-header', ...props }, children)
  );
  MockAlertDialogHeader.displayName = 'AlertDialogHeader';

  const MockAlertDialogBody = React.forwardRef<HTMLDivElement, { children?: React.ReactNode; [key: string]: unknown }>(
    ({ children, ...props }, ref) => React.createElement('div', { ref, 'data-testid': 'alertdialog-body', ...props }, children)
  );
  MockAlertDialogBody.displayName = 'AlertDialogBody';

  const MockAlertDialogFooter = React.forwardRef<HTMLDivElement, { children?: React.ReactNode; [key: string]: unknown }>(
    ({ children, ...props }, ref) => React.createElement('footer', { ref, 'data-testid': 'alertdialog-footer', ...props }, children)
  );
  MockAlertDialogFooter.displayName = 'AlertDialogFooter';

  const MockAlertDialogContent = React.forwardRef<HTMLDivElement, { children?: React.ReactNode; [key: string]: unknown }>(
    ({ children, ...props }, ref) => React.createElement('div', { ref, role: 'document', 'data-testid': 'alertdialog-content', ...props }, children)
  );
  MockAlertDialogContent.displayName = 'AlertDialogContent';

  const MockAlertDialogOverlay = React.forwardRef<HTMLDivElement, { [key: string]: unknown }>(
    (props, ref) => React.createElement('div', { ref, 'data-testid': 'alertdialog-overlay', ...props })
  );
  MockAlertDialogOverlay.displayName = 'AlertDialogOverlay';

  const MockAlertDialogCloseButton = React.forwardRef<HTMLButtonElement, { [key: string]: unknown }>(
    (props, ref) => React.createElement('button', { ref, type: 'button', 'aria-label': 'Close', 'data-testid': 'alertdialog-close', ...props })
  );
  MockAlertDialogCloseButton.displayName = 'AlertDialogCloseButton';

  // Create Menu mocks
  const MockMenu = React.forwardRef<HTMLDivElement, { children?: React.ReactNode; [key: string]: unknown }>(
    ({ children, ...props }, ref) => React.createElement('div', { ref, 'data-testid': 'menu', ...props }, children)
  );
  MockMenu.displayName = 'Menu';

  const MockMenuList = React.forwardRef<HTMLDivElement, { children?: React.ReactNode; [key: string]: unknown }>(
    ({ children, ...props }, ref) => React.createElement('div', { ref, role: 'menu', 'data-testid': 'menu-list', ...props }, children)
  );
  MockMenuList.displayName = 'MenuList';

  const MockMenuItem = React.forwardRef<HTMLButtonElement, { children?: React.ReactNode; [key: string]: unknown }>(
    ({ children, ...props }, ref) => React.createElement('button', { ref, role: 'menuitem', 'data-testid': 'menu-item', ...props }, children)
  );
  MockMenuItem.displayName = 'MenuItem';

  const MockMenuDivider = React.forwardRef<HTMLHRElement, { [key: string]: unknown }>(
    (props, ref) => React.createElement('hr', { ref, role: 'separator', 'data-testid': 'menu-divider', ...props })
  );
  MockMenuDivider.displayName = 'MenuDivider';

  const MockMenuGroup = React.forwardRef<HTMLDivElement, { children?: React.ReactNode; [key: string]: unknown }>(
    ({ children, ...props }, ref) => React.createElement('div', { ref, role: 'group', 'data-testid': 'menu-group', ...props }, children)
  );
  MockMenuGroup.displayName = 'MenuGroup';

  // Create Popover mocks
  const MockPopover = React.forwardRef<HTMLDivElement, { children?: React.ReactNode; [key: string]: unknown }>(
    ({ children, ...props }, ref) => React.createElement('div', { ref, 'data-testid': 'popover', ...props }, children)
  );
  MockPopover.displayName = 'Popover';

  const MockPopoverTrigger = React.forwardRef<HTMLButtonElement, { children?: React.ReactNode; [key: string]: unknown }>(
    ({ children, ...props }, ref) => React.createElement('button', { ref, type: 'button', 'aria-haspopup': 'dialog', 'data-testid': 'popover-trigger', ...props }, children)
  );
  MockPopoverTrigger.displayName = 'PopoverTrigger';

  const MockPopoverContent = React.forwardRef<HTMLDivElement, { children?: React.ReactNode; [key: string]: unknown }>(
    ({ children, ...props }, ref) => React.createElement('div', { ref, role: 'dialog', 'data-testid': 'popover-content', ...props }, children)
  );
  MockPopoverContent.displayName = 'PopoverContent';

  const MockPopoverHeader = React.forwardRef<HTMLDivElement, { children?: React.ReactNode; [key: string]: unknown }>(
    ({ children, ...props }, ref) => React.createElement('header', { ref, 'data-testid': 'popover-header', ...props }, children)
  );
  MockPopoverHeader.displayName = 'PopoverHeader';

  const MockPopoverBody = React.forwardRef<HTMLDivElement, { children?: React.ReactNode; [key: string]: unknown }>(
    ({ children, ...props }, ref) => React.createElement('div', { ref, 'data-testid': 'popover-body', ...props }, children)
  );
  MockPopoverBody.displayName = 'PopoverBody';

  const MockPopoverFooter = React.forwardRef<HTMLDivElement, { children?: React.ReactNode; [key: string]: unknown }>(
    ({ children, ...props }, ref) => React.createElement('footer', { ref, 'data-testid': 'popover-footer', ...props }, children)
  );
  MockPopoverFooter.displayName = 'PopoverFooter';

  const MockPopoverCloseButton = React.forwardRef<HTMLButtonElement, { [key: string]: unknown }>(
    (props, ref) => React.createElement('button', { ref, type: 'button', 'aria-label': 'Close', 'data-testid': 'popover-close', ...props })
  );
  MockPopoverCloseButton.displayName = 'PopoverCloseButton';

  const MockPopoverArrow = React.forwardRef<HTMLDivElement, { [key: string]: unknown }>(
    (props, ref) => React.createElement('div', { ref, 'data-testid': 'popover-arrow', ...props })
  );
  MockPopoverArrow.displayName = 'PopoverArrow';

  return {
    ...actual,
    // Accessible mocks for form components
    Checkbox: MockCheckbox,
    Input: MockInput,
    MenuButton: MockMenuButton,
    ModalHeader: MockModalHeader,
    // Modal components
    Modal: MockModal,
    ModalOverlay: MockModalOverlay,
    ModalContent: MockModalContent,
    ModalBody: MockModalBody,
    ModalFooter: MockModalFooter,
    ModalCloseButton: MockModalCloseButton,
    // Drawer components
    DrawerCloseButton: MockDrawerCloseButton,
    // AlertDialog components
    AlertDialog: MockAlertDialog,
    AlertDialogHeader: MockAlertDialogHeader,
    AlertDialogBody: MockAlertDialogBody,
    AlertDialogFooter: MockAlertDialogFooter,
    AlertDialogContent: MockAlertDialogContent,
    AlertDialogOverlay: MockAlertDialogOverlay,
    AlertDialogCloseButton: MockAlertDialogCloseButton,
    // Menu components
    Menu: MockMenu,
    MenuList: MockMenuList,
    MenuItem: MockMenuItem,
    MenuDivider: MockMenuDivider,
    MenuGroup: MockMenuGroup,
    // Popover components
    Popover: MockPopover,
    PopoverTrigger: MockPopoverTrigger,
    PopoverContent: MockPopoverContent,
    PopoverHeader: MockPopoverHeader,
    PopoverBody: MockPopoverBody,
    PopoverFooter: MockPopoverFooter,
    PopoverCloseButton: MockPopoverCloseButton,
    PopoverArrow: MockPopoverArrow,
    // Form components
    FormControl: createMockComponent('FormControl'),
    FormLabel: createMockComponent('FormLabel'),
    FormErrorMessage: createMockComponent('FormErrorMessage'),
    FormHelperText: createMockComponent('FormHelperText'),
    // Mock Dialog components with proper roles
    Dialog: {
      Root: createMockComponent('DialogRoot', 'dialog'),
      Trigger: createMockComponent('DialogTrigger', 'button'),
      Content: createMockComponent('DialogContent', 'document'),
      Header: createMockComponent('DialogHeader'),
      Body: createMockComponent('DialogBody'),
      Footer: createMockComponent('DialogFooter'),
      Title: createMockComponent('DialogTitle', 'heading'),
      Description: createMockComponent('DialogDescription'),
      CloseTrigger: createMockComponent('DialogCloseTrigger', 'button'),
      Backdrop: createMockComponent('DialogBackdrop'),
      Positioner: createMockComponent('DialogPositioner'),
    },
    // Mock Select components with proper ARIA roles and attributes
    Select: {
      Root: React.forwardRef<HTMLDivElement, { children?: React.ReactNode; [key: string]: unknown }>(
        ({ children, collection, ...props }, ref) => {
          return React.createElement('div', { 
            ref,
            'data-testid': 'selectroot',
            role: 'group',
            'aria-label': props['aria-label'] || 'Select',
            ...props 
          }, children);
        }
      ),
      Trigger: React.forwardRef<HTMLButtonElement, { children?: React.ReactNode; [key: string]: unknown }>(
        ({ children, ...props }, ref) => {
          return React.createElement('button', { 
            ref,
            type: 'button',
            'data-testid': 'selecttrigger',
            role: 'combobox',
            'aria-expanded': 'false',
            'aria-haspopup': 'listbox',
            'aria-controls': 'select-listbox',
            ...props 
          }, children);
        }
      ),
      Content: React.forwardRef<HTMLDivElement, { children?: React.ReactNode; [key: string]: unknown }>(
        ({ children, ...props }, ref) => {
          return React.createElement('div', { 
            ref,
            id: 'select-listbox',
            'data-testid': 'selectcontent',
            role: 'listbox',
            'aria-label': 'Options',
            ...props 
          }, children);
        }
      ),
      Item: React.forwardRef<HTMLDivElement, { children?: React.ReactNode; value?: string; [key: string]: unknown }>(
        ({ children, value, ...props }, ref) => {
          return React.createElement('div', { 
            ref,
            'data-testid': 'selectitem',
            role: 'option',
            'aria-selected': 'false',
            ...props 
          }, children);
        }
      ),
      ItemText: createMockComponent('SelectItemText'),
      ItemIndicator: createMockComponent('SelectItemIndicator'),
      Label: createMockComponent('SelectLabel'),
      ValueText: React.forwardRef<HTMLSpanElement, { placeholder?: string; [key: string]: unknown }>(
        ({ placeholder, ...props }, ref) => {
          return React.createElement('span', { 
            ref,
            'data-testid': 'selectvaluetext',
            ...props 
          }, placeholder);
        }
      ),
      Indicator: createMockComponent('SelectIndicator'),
      ClearTrigger: createMockComponent('SelectClearTrigger', 'button'),
      Positioner: createMockComponent('SelectPositioner'),
      Control: createMockComponent('SelectControl'),
    },
  };
});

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
  };
});
