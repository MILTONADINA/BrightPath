// Standard ESM imports for test setup
import { cleanup } from '@testing-library/react';
import * as matchers from '@testing-library/jest-dom/matchers';
import { expect, afterEach, vi, beforeAll } from 'vitest';
import { installIndexedDBMock } from './indexeddb-mock';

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
installIndexedDBMock();

// Cleanup after each test
afterEach(async () => {
  cleanup();
  // Wait for all pending microtasks to complete
  await new Promise(resolve => setTimeout(resolve, 0));
  // Flush any remaining async operations
  const waitForMicrotasks = (globalThis as { __waitForMicrotasks?: () => Promise<void> }).__waitForMicrotasks;
  if (typeof waitForMicrotasks === 'function') {
    await waitForMicrotasks();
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
interface MockUserMetadata {
  full_name?: string;
  role?: string;
  tenant_id?: string;
  school_id?: string | null;
}

const mockUser = {
  id: 'test-user-id',
  email: 'test@example.com',
  email_confirmed_at: new Date().toISOString(),
  created_at: new Date().toISOString(),
  updated_at: new Date().toISOString(),
  app_metadata: {},
  user_metadata: {} as MockUserMetadata,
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

interface MockCredentials {
  email?: string;
  password?: string;
}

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
interface MockQueryResult {
  data: unknown;
  error: unknown;
  count: null;
  status: number;
  statusText: string;
}
type MockQueryResolve = ((value: MockQueryResult) => unknown) | null;

interface MockQueryBuilderState {
  _table: string;
  _eqFilters: Array<{ column: string; value: unknown }>;
  _data: unknown;
  _columns: string | undefined;
  _hasJoin: boolean;
  _operation: 'select' | 'insert' | 'update' | 'delete' | 'upsert' | null;
  _duplicateError: { message: string; code: string; details: string } | null;
}

vi.mock('@/lib/auth/supabase-client', async () => {
  const { supabaseRpcDouble } = await import('./supabase-rpc-double');
  return {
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
        update: vi.fn(function(this: MockQueryBuilderState, data: unknown) {
          this._data = data;
          this._operation = 'update';
          return this;
        }),
        delete: vi.fn(function(this: MockQueryBuilderState) {
          this._operation = 'delete';
          return this;
        }),
        upsert: vi.fn(function(this: MockQueryBuilderState, data: unknown) {
          this._data = data;
          this._operation = 'upsert';
          return this;
        }),
        eq: vi.fn(function(this: MockQueryBuilderState, column: string, value: unknown) {
          this._eqFilters.push({ column, value });
          return this;
        }),
        neq: vi.fn(function(this: MockQueryBuilderState, _column: string, _value: unknown) {
          return this;
        }),
        gt: vi.fn(function(this: MockQueryBuilderState, _column: string, _value: unknown) {
          return this;
        }),
        gte: vi.fn(function(this: MockQueryBuilderState, _column: string, _value: unknown) {
          return this;
        }),
        lt: vi.fn(function(this: MockQueryBuilderState, _column: string, _value: unknown) {
          return this;
        }),
        lte: vi.fn(function(this: MockQueryBuilderState, _column: string, _value: unknown) {
          return this;
        }),
        like: vi.fn(function(this: MockQueryBuilderState, _column: string, _pattern: string) {
          return this;
        }),
        ilike: vi.fn(function(this: MockQueryBuilderState, _column: string, _pattern: string) {
          return this;
        }),
        is: vi.fn(function(this: MockQueryBuilderState, _column: string, _value: unknown) {
          return this;
        }),
        in: vi.fn(function(this: MockQueryBuilderState, _column: string, _values: unknown[]) {
          return this;
        }),
        contains: vi.fn(function(this: MockQueryBuilderState, _column: string, _value: unknown) {
          return this;
        }),
        or: vi.fn(function(this: MockQueryBuilderState, _conditions: string) {
          return this;
        }),
        order: vi.fn(function(this: MockQueryBuilderState, _column: string, _options?: unknown) {
          return this;
        }),
        limit: vi.fn(function(this: MockQueryBuilderState, _count: number) {
          return this;
        }),
        range: vi.fn(function(this: MockQueryBuilderState, _from: number, _to: number) {
          return this;
        }),
        single: vi.fn(function(this: MockQueryBuilderState) {
          // INV-VERIFY-023: the `import_audit_log` branch that used to sit here
          // replayed rows written by the removed bulk-import-execute fixture.
          // No such table exists in supabase/migrations or applied-ddl.sql (the
          // edge function writes `import_logs`), so it served a phantom schema.
          return Promise.resolve({
            data: this._operation === 'insert' || this._operation === 'update' ? this._data : { id: 'mock-id' },
            error: null
          });
        }),
        maybeSingle: vi.fn(function(this: MockQueryBuilderState) {
          // Check for duplicate error
          if (this._duplicateError) {
            return Promise.resolve({
              data: null,
              error: this._duplicateError
            });
          }

          let resultData: Record<string, unknown> | null = null;
          if (this._operation === 'insert' || this._operation === 'update') {
            // If data is an array, return first item; otherwise return the data itself
            const baseData: unknown = Array.isArray(this._data) ? (this._data[0] || null) : this._data;
            if (baseData) {
              // Add default fields for common tables
              resultData = { ...(baseData as Record<string, unknown>) };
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
        then: vi.fn(function(this: MockQueryBuilderState, resolve?: MockQueryResolve) {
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
      const builderMembers: Record<string, unknown> = queryBuilder;
      Object.keys(builderMembers).forEach(key => {
        const original = builderMembers[key];
        if (typeof original === 'function' &&
            !['single', 'maybeSingle', 'then'].includes(key)) {
          builderMembers[key] = function(this: unknown, ...args: unknown[]) {
            original.call(this, ...args);
            return this;
          };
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
      signIn: vi.fn(({ password }: MockCredentials) => {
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
      signUp: vi.fn(({ email, password }: MockCredentials) => {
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
      invoke: vi.fn((functionName: string, options?: { body?: unknown }) => {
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
    rpc: vi.fn(supabaseRpcDouble),
  },
  };
});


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
  readonly root = null;
  readonly rootMargin = '';
  readonly thresholds: ReadonlyArray<number> = [];
  constructor() {}
  disconnect() {}
  observe() {}
  takeRecords(): IntersectionObserverEntry[] {
    return [];
  }
  unobserve() {}
};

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
