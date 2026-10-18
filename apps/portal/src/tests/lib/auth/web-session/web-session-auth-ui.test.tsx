/**
 * INV-SEC-028 / ADR-005 AUTH-WEB-AC-001 unit canaries for the portal UI in
 * web-session mode: the real /auth sign-in screen (pages/Auth.tsx, the screen
 * users actually see) and the real AuthProvider, web-session store and roles
 * loader over the fake transition backend. Business API calls are recorded by
 * a mocked backendApi. Not browser evidence.
 */
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Route, Routes } from 'react-router-dom';
import { TestMemoryRouter as MemoryRouter } from '@/tests/helpers/TestMemoryRouter';
import type { AuthContextType } from '@/contexts/auth-types';
import { supabase } from '@/lib/auth/supabase-client';
import { createWebSessionApi } from '@/lib/auth/web-session/api';
import { getWebSessionStore, WebSessionStore } from '@/lib/auth/web-session/store';
import { offlineQueue } from '@/lib/offline/offlineQueue';
import {
  CANARIES,
  csrfFor,
  EMAIL,
  FakeBffBackend,
  JWT_SHAPE,
  PASSWORD,
  scriptReadableState,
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
  prodConsole: { log: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn(), info: vi.fn() },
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

const settle = () => new Promise((done) => setTimeout(done, 20));

describe('portal sign-in UI and auth state in web-session mode (AUTH-WEB-AC-001 unit canaries)', () => {
  let backend = new FakeBffBackend();
  let auth: AuthContextType | null = null;
  /** One entry per render: 'loading', the signed-in user id, or null (signed out). */
  const rendered: Array<string | null> = [];

  beforeAll(() => {
    vi.stubEnv('VITE_ENABLE_BFF_WEB_SESSION', 'true');
    vi.stubGlobal('fetch', (input: string, init: RequestInit) => backend.fetch(input, init));
    vi.stubGlobal('BroadcastChannel', undefined);
  });
  beforeEach(() => {
    backend = new FakeBffBackend(); // empty cookie jar: every case starts signed out
    getWebSessionStore().clear();
    businessCalls.length = 0;
    rendered.length = 0;
    auth = null;
    vi.mocked(offlineQueue.clearAll).mockClear();
    localStorage.clear();
    sessionStorage.clear();
  });
  afterAll(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  async function renderPortalAt(path: string): Promise<void> {
    const { AuthProvider, useAuth } = await import('@/contexts/AuthContext');
    const { default: Auth } = await import('@/pages/Auth');
    function Probe() {
      auth = useAuth();
      rendered.push(auth.isLoading ? 'loading' : (auth.user?.id ?? null));
      return null;
    }
    const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
    render(
      <MemoryRouter initialEntries={[path]}>
        <QueryClientProvider client={client}>
          <AuthProvider>
            <Probe />
            <Routes>
              <Route path="/auth" element={<Auth />} />
              <Route path="*" element={<div data-testid="past-sign-in" />} />
            </Routes>
          </AuthProvider>
        </QueryClientProvider>
      </MemoryRouter>,
    );
    await waitFor(() => expect(auth?.isLoading).toBe(false));
  }

  function expectNoProviderCredential(): void {
    const visible =
      scriptReadableState() +
      JSON.stringify({ user: auth?.user, session: auth?.session, profile: auth?.profile });
    for (const canary of CANARIES) expect(visible).not.toContain(canary);
    expect(visible).not.toMatch(JWT_SHAPE);
  }

  it('signs in from the real /auth screen through the BFF login route, never the provider client', async () => {
    backend.leakTokens = true; // even a defective projection cannot leak through
    await renderPortalAt('/auth');
    expect(auth?.user).toBeNull();

    fireEvent.change(screen.getByLabelText(/^Email/), { target: { value: EMAIL } });
    fireEvent.change(screen.getByLabelText(/^Password/), { target: { value: PASSWORD } });
    fireEvent.click(screen.getByRole('button', { name: 'Sign in' }));

    await waitFor(() => expect(auth?.user?.id).toBe(USER_ID));
    expect(backend.routeCount('login')).toBe(1);
    expect(getWebSessionStore().snapshot().status).toBe('signed-in');
    expect(supabase.auth.signInWithPassword).not.toHaveBeenCalled();
    expect(businessCalls).toContainEqual({ method: 'POST', url: '/auth/session/login' });
    // The redirect hook moves the signed-in user off the sign-in screen.
    expect(await screen.findByTestId('past-sign-in')).toBeTruthy();
    expectNoProviderCredential();
  });

  it('keeps web-session sign-in failures identity-opaque or honestly unavailable', async () => {
    const { GENERIC_LOGIN_FAILURE, loginWithUsernameOrEmail } = await import('@/lib/auth/usernameAuth');
    expect(await loginWithUsernameOrEmail(EMAIL, 'not the password')).toEqual({
      success: false,
      error: GENERIC_LOGIN_FAILURE,
    });
    expect(await loginWithUsernameOrEmail('nobody@school.example', PASSWORD)).toEqual({
      success: false,
      error: GENERIC_LOGIN_FAILURE,
    });
    backend.available = false; // backend runtime disabled: 503, never a fallback
    expect(await loginWithUsernameOrEmail(EMAIL, PASSWORD)).toEqual({
      success: false,
      error: 'Sign-in is temporarily unavailable. Please try again later.',
    });
    expect(backend.routeCount('login')).toBe(3);
    expect(getWebSessionStore().snapshot().status).toBe('signed-out');
    expect(supabase.auth.signInWithPassword).not.toHaveBeenCalled();
    expect(businessCalls).not.toContainEqual({ method: 'POST', url: '/auth/session/login' });
  });

  it('recovers a cross-tab rotation it lost without flushing client data or dropping the user', async () => {
    await renderPortalAt('/dashboard');
    await act(async () => {
      expect((await auth!.signIn(EMAIL, PASSWORD)).error).toBeNull();
    });
    await waitFor(() => expect(auth?.profile?.id).toBe(USER_ID));
    vi.mocked(offlineQueue.clearAll).mockClear();
    rendered.length = 0;

    // Another tab (its own store over the shared cookie jar, no channel notice
    // yet) rotates first, so this tab's refresh carries a stale CSRF value.
    const otherTab = new WebSessionStore(createWebSessionApi(backend.fetch), null);
    expect(await otherTab.bootstrap()).toBe('signed-in');
    expect(await otherTab.refresh()).toBe(true);
    await act(async () => {
      await auth!.refreshToken();
      await settle();
    });

    expect(backend.calls.slice(-2).map((call) => call.route)).toEqual(['refresh', 'current']);
    // A transient signed-out would have flushed the shared IndexedDB queue,
    // read stores and query cache, and rendered the user as signed out.
    expect(offlineQueue.clearAll).not.toHaveBeenCalled();
    expect(rendered).not.toContain(null);
    expect(auth?.user?.id).toBe(USER_ID);
    expect(await getWebSessionStore().getCsrfToken()).toBe(csrfFor(backend.jar!));
  });

  it("waits out another tab's in-flight rotation without flushing client data or dropping the user", async () => {
    await renderPortalAt('/dashboard');
    await act(async () => {
      expect((await auth!.signIn(EMAIL, PASSWORD)).error).toBeNull();
    });
    await waitFor(() => expect(auth?.profile?.id).toBe(USER_ID));
    vi.mocked(offlineQueue.clearAll).mockClear();
    rendered.length = 0;

    // The other tab's provider call is slow, so the shared session stays
    // REFRESHING: this tab's refresh and first re-read are answered 401, as the
    // real server does for a held claim. The provider answers within the first
    // bounded wait (250 ms on the store's real clock).
    const otherTab = new WebSessionStore(createWebSessionApi(backend.fetch), null);
    expect(await otherTab.bootstrap()).toBe('signed-in');
    const held = backend.holdNextRefresh();
    const rotation = otherTab.refresh();
    setTimeout(() => void held.release(), 100);
    await act(async () => {
      await auth!.refreshToken();
      await settle();
    });

    expect(await rotation).toBe(true);
    expect(backend.calls.slice(-4).map((call) => call.route)).toEqual([
      'refresh', // the other tab, held
      'refresh', // this tab: 401, the shared row is REFRESHING
      'current', // 401 while the other tab is held
      'current', // after one bounded wait: the rotated session
    ]);
    expect(offlineQueue.clearAll).not.toHaveBeenCalled();
    expect(rendered).not.toContain(null);
    expect(auth?.user?.id).toBe(USER_ID);
    expect(await getWebSessionStore().getCsrfToken()).toBe(csrfFor(backend.jar!));
  });
});
