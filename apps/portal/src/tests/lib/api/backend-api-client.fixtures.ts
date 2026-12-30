import type { Mock } from 'vitest';
/**
 * Tests for lib/api/backend-api-client.ts
 *
 * Tests the checkBackendHealth utility function and verifies the
 * backendApi axios instance is exported. The interceptors are
 * integration concerns tested separately; here we focus on the
 * exported interface and the health check helper.
 */

import { vi } from 'vitest';

const flushClientSessionData: Mock<() => Promise<void>> = vi.hoisted(() => vi.fn().mockResolvedValue(undefined));
const webSession = vi.hoisted(() => ({
  csrf: null as string | null,
  status: vi.fn(async () => ({ userId: 'user-1' })),
  refresh: vi.fn(async () => ({ userId: 'user-1' })),
  logout: vi.fn(async () => undefined),
  principal: null as { userId: string } | null,
  /** Sign-ins that replaced this tab's session (BffSessionClient.signIns.generation). */
  signIns: 0,
  /** The sign-in in flight, if a test holds one open; the handler waits for it. */
  signInInFlight: null as Promise<void> | null,
  listener: undefined as ((event: string, principal?: { userId: string } | null) => void) | undefined,
}));

// Mock supabase to avoid real network calls
vi.mock('@/lib/auth/supabase-client', () => ({
  supabase: {
    auth: {
      getSession: vi.fn().mockResolvedValue({ data: { session: null } }),
      refreshSession: vi.fn().mockResolvedValue({ data: { session: null } }),
      signOut: vi.fn().mockResolvedValue({ error: null }),
      onAuthStateChange: vi.fn(() => ({ data: { subscription: { unsubscribe: vi.fn() } } })),
    },
  },
}));

vi.mock('@/contexts/auth-helpers', () => ({ flushClientSessionData }));

vi.mock('@/lib/api/auth/web-session', () => ({
  currentCsrfToken: () => webSession.csrf,
  currentWebSessionPrincipal: () => webSession.principal,
  currentSignInGeneration: () => webSession.signIns,
  currentSessionHolderId: () => webSession.principal?.userId ?? null,
  webSessionSignInSettled: () => webSession.signInInFlight ?? Promise.resolve(),
  webSessionStatus: (...args: Parameters<typeof webSession.status>) => webSession.status(...args),
  webSessionRefresh: (...args: Parameters<typeof webSession.refresh>) => webSession.refresh(...args),
  webSessionLogout: (...args: Parameters<typeof webSession.logout>) => webSession.logout(...args),
  onWebSessionChange: (cb: (event: string, principal?: { userId: string } | null) => void) => {
    webSession.listener = cb;
    return () => undefined;
  },
  WebSessionError: class WebSessionError extends Error {},
}));

// Mock config
vi.mock('@/lib/config', () => ({
  getConfig: () => ({
    api: { timeout: 10000 },
  }),
}));

// Mock production-logger
vi.mock('@/lib/production-logger', () => ({
  prodConsole: {
    warn: vi.fn(),
    error: vi.fn(),
    log: vi.fn(),
  },
}));

// Mock toast
vi.mock('sonner', () => ({
  toast: { error: vi.fn() },
}));

import '@/lib/auth/terminal-unauthorized-handler';

const mockFetch: Mock<typeof fetch> = vi.fn();
globalThis.fetch = mockFetch;
export { flushClientSessionData,mockFetch,webSession };
