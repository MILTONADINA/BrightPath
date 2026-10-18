/**
 * INV-SEC-028 / ADR-005 AUTH-WEB-AC-001 unit canary for the portal auth state
 * in web-session mode: the real AuthProvider, web-session store and roles
 * loader over the fake transition backend; business API calls are recorded by
 * a mocked backendApi. Proves the portal never obtains, stores or renders a
 * provider credential across sign-in and sign-out. Not browser evidence.
 */
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { act, render, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { TestMemoryRouter as MemoryRouter } from '@/tests/helpers/TestMemoryRouter';
import type { AuthContextType } from '@/contexts/auth-types';
import { supabase } from '@/lib/auth/supabase-client';
import {
  CANARIES,
  EMAIL,
  FakeBffBackend,
  JWT_SHAPE,
  PASSWORD,
  scriptReadableState,
  TENANT_ID,
  USER_ID,
} from './web-session-fake-backend';

const businessCalls = vi.hoisted(() => [] as Array<{ method: string; url: string }>);
const businessApi = vi.hoisted(() => ({
  defaults: { baseURL: '/api/v1', timeout: 10_000 },
  get: vi.fn(async (url: string) => {
    businessCalls.push({ method: 'GET', url });
    if (url === '/users/me/profile') {
      return {
        data: {
          id: '20000000-0000-4000-8000-0000000000c1',
          tenant_id: '30000000-0000-4000-8000-0000000000c1',
          school_id: null,
          full_name: 'Teacher',
          email: 'teacher@school.example',
          phone: null,
          avatar_url: null,
          status: 'active',
        },
      };
    }
    if (url === '/auth/roles') {
      return { data: { roles: ['teacher'], authorityVersion: `v1:${'a'.repeat(64)}` } };
    }
    return { data: null };
  }),
  post: vi.fn(async (url: string) => {
    businessCalls.push({ method: 'POST', url });
    return { data: null };
  }),
}));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: businessApi }));
vi.mock('@/lib/api/backend-api-client', () => ({ backendApi: businessApi }));
vi.mock('@/lib/rate-limiter', () => {
  class MockRateLimiter {
    isAllowed = vi.fn().mockResolvedValue({ allowed: true });
    reset = vi.fn().mockResolvedValue(undefined);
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
vi.mock('@/lib/csrf', () => ({ clearCSRFToken: vi.fn().mockResolvedValue(undefined) }));
vi.mock('@/lib/posthog', () => ({ trackEvent: vi.fn() }));
vi.mock('@/lib/offline/offlineQueue', () => ({
  offlineQueue: { clearAll: vi.fn().mockResolvedValue(undefined) },
}));
vi.mock('@/lib/offline/offlineStorage', () => ({
  offlineStorage: { clearAll: vi.fn().mockResolvedValue(undefined) },
  STORES: {},
}));

describe('portal auth state in web-session mode (AUTH-WEB-AC-001 unit canary)', () => {
  const backend = new FakeBffBackend();
  let auth: AuthContextType | null = null;

  beforeAll(() => {
    vi.stubEnv('VITE_ENABLE_BFF_WEB_SESSION', 'true');
    vi.stubGlobal('fetch', backend.fetch);
    vi.stubGlobal('BroadcastChannel', undefined);
    localStorage.clear();
    sessionStorage.clear();
  });
  afterAll(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  function expectNoProviderCredential(): void {
    const visible =
      scriptReadableState() +
      JSON.stringify({
        user: auth?.user,
        session: auth?.session,
        profile: auth?.profile,
        roles: auth?.roles,
      });
    for (const canary of CANARIES) expect(visible).not.toContain(canary);
    expect(visible).not.toMatch(JWT_SHAPE);
  }

  it('signs in and out through the web-session endpoints without any provider credential in the browser', async () => {
    backend.leakTokens = true; // even a defective projection cannot leak through
    const { AuthProvider, useAuth } = await import('@/contexts/AuthContext');
    function Probe() {
      auth = useAuth();
      return null;
    }
    const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
    render(
      <MemoryRouter>
        <QueryClientProvider client={client}>
          <AuthProvider>
            <Probe />
          </AuthProvider>
        </QueryClientProvider>
      </MemoryRouter>,
    );
    await waitFor(() => expect(auth?.isLoading).toBe(false));
    expect(auth?.user).toBeNull();
    expect(backend.calls.map((call) => call.route)).toEqual(['current', 'csrf']);

    await act(async () => {
      expect((await auth!.signIn(EMAIL, PASSWORD)).error).toBeNull();
    });
    await waitFor(() => expect(auth?.profile?.id).toBe(USER_ID));
    expect(auth?.user?.id).toBe(USER_ID);
    expect(auth?.session).toBeNull();
    expect(auth?.getCurrentTenantId()).toBe(TENANT_ID);
    await waitFor(() => expect(auth?.roles).toEqual([{ role: 'teacher' }]));
    expect(businessCalls).toEqual(
      expect.arrayContaining([
        { method: 'POST', url: '/auth/session/login' },
        { method: 'GET', url: '/users/me/profile' },
        { method: 'GET', url: '/auth/roles' },
      ]),
    );
    expect(supabase.auth.signInWithPassword).not.toHaveBeenCalled();
    expect(supabase.auth.getSession).not.toHaveBeenCalled();
    expectNoProviderCredential();

    await act(async () => {
      await auth!.signOut();
    });
    expect(backend.jar).toBeNull();
    await waitFor(() => expect(auth?.user).toBeNull());
    expect(auth?.profile).toBeNull();
    expect(supabase.auth.signOut).not.toHaveBeenCalled();
    expectNoProviderCredential();
  });

  it('reports unavailable sign-in when the backend runtime is disabled and never falls back', async () => {
    backend.available = false;
    const result = await auth!.signIn(EMAIL, PASSWORD);
    expect(result.error?.message).toBe('Sign-in is temporarily unavailable. Please try again later.');
    expect(supabase.auth.signInWithPassword).not.toHaveBeenCalled();
    expect(auth?.user).toBeNull();
    const signup = await auth!.signUp(EMAIL, PASSWORD, 'Teacher', {
      schoolName: 'School',
      countryCode: 'KE',
      currency: 'KES',
      schoolType: 'primary',
    });
    expect(signup.error?.name).toBe('WebSessionCeremonyUnavailableError');
    expect(supabase.auth.signUp).not.toHaveBeenCalled();
    expectNoProviderCredential();
  });
});
