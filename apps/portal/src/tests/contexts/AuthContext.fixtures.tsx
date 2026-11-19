import type { Mock } from 'vitest';
/**
 * Tests for AuthContext — AuthProvider + useAuth hook
 *
 * Mocks Supabase client, backendApi, rate limiter, and security audit logger.
 * Uses renderHook with AuthProvider wrapper inside MemoryRouter.
 */

import { TestMemoryRouter as MemoryRouter } from '@/tests/helpers/TestMemoryRouter';
import React from 'react';
import { vi } from 'vitest';

// ---------- mocks (must be before imports) ----------

const mockNavigate: Mock = vi.fn();
vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => mockNavigate };
});

const onAuthStateChangeCb = vi.hoisted(
  () => [] as Array<(event: string, session: unknown) => void>,
);
const mockRateLimiterReset: Mock<() => Promise<void>> = vi.hoisted(() => vi.fn().mockResolvedValue(undefined));
vi.mock('@/lib/auth/supabase-client', () => {
  return {
    supabase: {
      auth: {
        signUp: vi.fn(),
        signInWithPassword: vi.fn(),
        signOut: vi.fn().mockResolvedValue({}),
        getSession: vi.fn().mockResolvedValue({ data: { session: null }, error: null }),
        getUser: vi.fn().mockResolvedValue({ data: { user: null }, error: null }),
        refreshSession: vi.fn().mockResolvedValue({ data: { session: null }, error: null }),
        signInWithOAuth: vi.fn(),
        onAuthStateChange: vi.fn((_cb: (event: string, session: unknown) => void) => {
          onAuthStateChangeCb.push(_cb);
          return { data: { subscription: { unsubscribe: vi.fn() } } };
        }),
      },
    },
    __onAuthStateChangeCb: onAuthStateChangeCb,
  };
});

vi.mock('@/lib/api/backendApi', () => ({
  backendApi: {
    defaults: { baseURL: '/api/v1', timeout: 10_000 },
    get: vi.fn().mockResolvedValue({ data: null }),
    post: vi.fn().mockResolvedValue({ data: null }),
  },
}));

vi.mock('@/lib/api/backend-api-client', () => ({
  backendApi: {
    get: vi.fn().mockResolvedValue({ data: null }),
    post: vi.fn().mockResolvedValue({ data: null }),
  },
}));

vi.mock('@/lib/rate-limiter', () => {
  class MockRateLimiter {
    isAllowed = vi.fn().mockResolvedValue({ allowed: true });
    reset = mockRateLimiterReset;
  }
  return { RateLimiter: MockRateLimiter };
});

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
}));

vi.mock('@/lib/auth/securityAuditLogger', () => ({
  logLoginSuccess: vi.fn(),
  logLoginFailure: vi.fn(),
  logLogout: vi.fn(),
}));

vi.mock('@/lib/csrf', () => ({
  clearCSRFToken: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('@/lib/posthog', () => ({
  trackEvent: vi.fn(),
}));

interface MockWebSession {
  listeners: Array<(event: string, principal: { userId: string } | null) => void>;
  status: Mock;
  login: Mock;
  logout: Mock;
  refresh: Mock;
  principal: { userId: string } | null;
}
const webSession: MockWebSession = vi.hoisted(() => ({
  listeners: [] as Array<(event: string, principal: { userId: string } | null) => void>,
  status: vi.fn(),
  login: vi.fn(),
  logout: vi.fn(),
  refresh: vi.fn(),
  principal: null as { userId: string } | null,
}));
vi.mock('@/lib/api/auth/web-session', () => {
  class WebSessionError extends Error {
    failure: string;
    constructor(failure: string) {
      super(failure);
      this.failure = failure;
    }
  }
  return {
    WebSessionError,
    onWebSessionChange: (listener: (event: string, principal: { userId: string } | null) => void) => {
      webSession.listeners.push(listener);
      return () => {
        webSession.listeners = webSession.listeners.filter((l) => l !== listener);
      };
    },
    webSessionStatus: () => webSession.status(),
    webSessionLogin: (...args: unknown[]) => webSession.login(...args),
    webSessionLogout: (...args: Parameters<typeof webSession.logout>) => webSession.logout(...args),
    webSessionRefresh: (...args: Parameters<typeof webSession.refresh>) => webSession.refresh(...args),
    currentWebSessionPrincipal: () => webSession.principal,
  };
});

const mockPurgeLegacyOfflineQueueData: Mock<() => Promise<void>> = vi.hoisted(() => vi.fn().mockResolvedValue(undefined));
vi.mock('@/lib/offline/offline-purge', () => ({
  purgeLegacyOfflineQueueData: mockPurgeLegacyOfflineQueueData,
  LEGACY_OFFLINE_STORAGE_PREFIXES: ['brightpath:offline-sync-lock:'],
  LEGACY_OFFLINE_DB_NAMES: [],
}));

// Import after mocks
import { AuthProvider,useAuth } from '@/contexts/AuthContext';
import {
QueryClient,
QueryClientProvider,
useMutation,
useQuery,
} from '@tanstack/react-query';

// ---------- wrapper ----------

// AuthProvider calls useQueryClient() (logout cache flush), so it must be
// rendered inside a QueryClientProvider — same as the App.tsx tree.
const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: false, gcTime: 0 } },
});

function wrapper({ children }: { children: React.ReactNode }) {
  return (
    <MemoryRouter>
      <QueryClientProvider client={queryClient}>
        <AuthProvider>{children}</AuthProvider>
      </QueryClientProvider>
    </MemoryRouter>
  );
}

const authorityProbeMounted: Mock = vi.fn();

function AuthoritySnapshotProbe() {
  const { getCurrentOrganizationId } = useAuth();
  React.useEffect(() => {
    authorityProbeMounted();
  }, []);
  const [draft, setDraft] = React.useState('');
  const query = useQuery({
    queryKey: ['authority-snapshot-probe'],
    queryFn: async () => ({ secret: 'fresh-query' }),
    enabled: false,
  });
  const mutation = useMutation({
    mutationFn: async () => ({ secret: 'old-mutation' }),
  });
  return (
    <>
      <span data-testid="authority-organization">
        {getCurrentOrganizationId() ?? 'organization-empty'}
      </span>
      <span data-testid="authority-query">{query.data?.secret ?? 'query-empty'}</span>
      <span data-testid="authority-mutation">
        {mutation.data?.secret ?? 'mutation-empty'}
      </span>
      <input
        aria-label="Authority draft"
        value={draft}
        onChange={(event) => setDraft(event.target.value)}
      />
      <button type="button" onClick={() => mutation.mutate()}>
        Store mutation result
      </button>
    </>
  );
}
export { authorityProbeMounted,AuthoritySnapshotProbe,mockNavigate,mockPurgeLegacyOfflineQueueData,mockRateLimiterReset,onAuthStateChangeCb,queryClient,webSession,wrapper };
