import { useContext, useEffect, useState, type ReactNode } from 'react';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { BffSessionClient } from '@/lib/web-session/bff-session-client';
import type { Profile, UserRole } from './auth-types';

interface LoaderCallbacks {
  setProfile: (profile: Profile | null) => void;
  setRoles: (roles: UserRole[]) => void;
  setIsLoading: (value: boolean) => void;
}
const h = vi.hoisted(() => ({
  client: null as BffSessionClient | null,
  load: vi.fn(),
  audit: vi.fn(),
}));
vi.mock('@/lib/web-session/bff-session-client', async (original) => ({
  ...await original<typeof import('@/lib/web-session/bff-session-client')>(),
  getBffSessionClient: () => {
    if (!h.client) throw new Error('session fixture not installed');
    return h.client;
  },
}));
vi.mock('@/components/web-session/useStepUp', () => ({
  StepUpProvider: ({ children }: { children: ReactNode }) => children,
}));
vi.mock('./useProfileManager', async () => {
  const { useCallback } = await import('react');
  return {
    useProfileManager: ({ setIsLoading }: LoaderCallbacks) => ({
      fetchUserData: useCallback(async () => { h.load(); setIsLoading(false); }, [setIsLoading]),
      invalidateUserDataRequests: useCallback(() => undefined, []),
    }),
  };
});
vi.mock('@/lib/auth/securityAuditLogger', () => ({ logLoginFailure: h.audit, logLogout: h.audit }));
vi.mock('@/lib/web-session/local-private-state', () => ({
  purgeLocalPrivateState: async () => undefined,
  purgeLegacyProviderSession: () => undefined,
}));
vi.mock('@/lib/offline/offline-purge', () => ({ purgeLegacyOfflineQueueData: async () => undefined }));
vi.mock('@/lib/offline/pwa-journey-partitions', () => ({ purgeJourneyStores: async () => undefined }));
vi.mock('@/lib/offline/portal-offline-custody', () => ({ purgeCustodyDrafts: () => undefined }));

import { AuthProvider } from './AuthContext';
import { AuthContext } from '@/lib/auth/auth-context-object';
import { createBffSessionClient } from '@/lib/web-session/bff-session-client';
import { clearCsrfProof } from '@/lib/web-session/csrf-proof';
import { __resetWebSessionForTests } from '@/lib/api/auth/web-session';
import { answerBodyOf, statusBodyOf } from '@/lib/web-session/bff-preprincipal-wire.fixture';
import { loginWithUsernameOrEmail } from '@/lib/auth/usernameAuth';
import { LOGIN_UNAVAILABLE } from './auth-helpers';
import Auth from '@/pages/Auth';
import { Toaster } from '@/components/ui/toaster';

const principal = {
  userId: '20000000-0000-4000-8000-000000000001',
  tenantId: '30000000-0000-4000-8000-000000000001',
  role: 'school_admin', mustChangePassword: false,
};
const csrf = 'c'.repeat(43);
const reply = (status: number, body: unknown = null) => status === 204
  ? new Response(null, { status })
  : new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

function fixture() {
  const wire = { signedIn: false, status: 503, code: 'RELEASE_AUTHORITY_UNAVAILABLE', logoutStatus: 204 };
  const fetch = vi.fn(async (url: string, _init?: RequestInit): Promise<Response> => {
    if (url.endsWith('/login')) {
      wire.signedIn = true;
      return reply(200, answerBodyOf(principal, csrf));
    }
    if (url.endsWith('/refresh')) return reply(200, answerBodyOf(principal, csrf));
    if (url.endsWith('/status')) {
      if (!wire.signedIn) return reply(401);
      return wire.status === 200 ? reply(200, statusBodyOf(principal, csrf)) : reply(wire.status, { code: wire.code });
    }
    if (url.endsWith('/logout')) {
      if (wire.logoutStatus === 204) wire.signedIn = false;
      return reply(wire.logoutStatus);
    }
    throw new Error(`Unexpected data call: ${url}`);
  });
  let pendingLogout = false;
  const client = createBffSessionClient({ fetch, purge: async () => undefined, pendingLogout: {
    get: () => pendingLogout, set: (value) => { pendingLogout = value; },
  } });
  h.client = client;
  vi.stubGlobal('fetch', fetch);
  return { wire, fetch, client, calls: () => fetch.mock.calls.map(([url]) => url.split('/').pop()) };
}

function Shell() {
  const auth = useContext(AuthContext);
  const [error, setError] = useState<string | null>(null);
  if (!auth) throw new Error('AuthProvider missing');
  return <>
    {auth.user && <BusinessNavigation />}
    {error && <div role="alert">{error}</div>}
    <button onClick={() => void auth.signIn('admin@school.test', 'test-password-1').then((result) => setError(result.error?.message ?? null))}>Sign in</button>
    <button onClick={() => void loginWithUsernameOrEmail('admin@school.test', 'test-password-1')}>Page sign in</button>
  </>;
}
function BusinessNavigation() {
  useEffect(() => { h.load('business-navigation'); }, []);
  return <nav>Business navigation</nav>;
}
function mount(children: ReactNode = <Shell />) {
  render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    <MemoryRouter initialEntries={['/auth']}><AuthProvider>{children}</AuthProvider></MemoryRouter>
  </QueryClientProvider>);
}
async function login() {
  await waitFor(() => expect(h.client?.getState().kind).toBe('anonymous'));
  fireEvent.click(screen.getByRole('button', { name: 'Sign in' }));
}

beforeEach(() => { clearCsrfProof(); h.load.mockClear(); h.audit.mockClear(); });
afterEach(() => { cleanup(); __resetWebSessionForTests(); h.client = null; vi.unstubAllGlobals(); });

describe('pending-school fallback in the mounted portal provider', () => {
  it('registered first status refusal shows honest activation notice and makes no other calls', async () => {
    const f = fixture(); mount(); await login();
    expect(await screen.findByRole('heading', { name: 'School access not available yet' })).toBeTruthy();
    expect(screen.getByRole('status').textContent).toContain('platform operator must activate it');
    expect(screen.getByRole('status').textContent).toContain('may also be temporarily unavailable');
    expect(screen.queryByRole('navigation')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Sign in' })).toBeNull();
    expect(f.calls()).toEqual(['status', 'login', 'status']);
    expect(h.load).not.toHaveBeenCalled();
    expect(h.audit).not.toHaveBeenCalled();
    expect(JSON.parse(String(f.fetch.mock.calls[1][1]?.body))).toEqual({ email: 'admin@school.test', password: 'test-password-1' });
    expect(f.fetch.mock.calls[1][1]).toMatchObject({ credentials: 'include', mode: 'same-origin', cache: 'no-store' });
  });

  it('the real Auth page transport also reaches the shell notice without a principal or extra data call', async () => {
    const f = fixture(); mount();
    await waitFor(() => expect(f.client.getState().kind).toBe('anonymous'));
    fireEvent.click(screen.getByRole('button', { name: 'Page sign in' }));
    await screen.findByRole('heading', { name: 'School access not available yet' });
    expect(f.calls()).toEqual(['status', 'login', 'status']);
    expect(h.load).not.toHaveBeenCalled();
  });

  it('the actual Auth form and toaster are replaced by the notice, without more data calls', async () => {
    const f = fixture(); mount(<><Auth /><Toaster /></>);
    await waitFor(() => expect(f.client.getState().kind).toBe('anonymous'));
    fireEvent.change(screen.getByRole('textbox', { name: /Email/ }), { target: { value: 'admin@school.test' } });
    fireEvent.change(screen.getByLabelText(/^Password/), { target: { value: 'test-password-1' } });
    fireEvent.click(screen.getByRole('button', { name: 'Sign in' }));
    await screen.findByRole('heading', { name: 'School access not available yet' });
    await act(async () => { await new Promise((resolve) => setTimeout(resolve, 10)); });
    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.queryByRole('textbox', { name: /Email/ })).toBeNull();
    expect(f.calls()).toEqual(['status', 'login', 'status']);
    expect(h.load).not.toHaveBeenCalled();
  });

  it('active status proceeds through the existing principal/profile lifecycle', async () => {
    const f = fixture(); f.wire.status = 200; mount(); await login();
    expect(await screen.findByRole('navigation')).toBeTruthy();
    await waitFor(() => expect(h.load).toHaveBeenCalled());
    expect(screen.queryByRole('heading', { name: 'School access not available yet' })).toBeNull();
    expect(f.client.getState().kind).toBe('authenticated');
  });

  it('another 503 keeps the existing error rather than claiming pending activation', async () => {
    const f = fixture(); f.wire.code = 'DEPENDENCY_UNAVAILABLE'; mount(); await login();
    expect((await screen.findByRole('alert')).textContent).toBe(LOGIN_UNAVAILABLE);
    expect(screen.queryByRole('heading', { name: 'School access not available yet' })).toBeNull();
    expect(h.load).not.toHaveBeenCalled();
  });

  it('retry only reads status, stays closed while pending, then proceeds when available', async () => {
    const f = fixture(); mount(); await login();
    await screen.findByRole('heading', { name: 'School access not available yet' });
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    await waitFor(() => expect(f.calls()).toEqual(['status', 'login', 'status', 'status']));
    expect(h.load).not.toHaveBeenCalled();
    await waitFor(() => expect(screen.getByRole('button', { name: 'Retry' }).hasAttribute('disabled')).toBe(false));
    f.wire.status = 200;
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    await screen.findByRole('navigation');
    expect(f.calls()).toEqual(['status', 'login', 'status', 'status', 'status']);
  });

  it('sign-out uses the successful sign-in proof and no business call', async () => {
    const f = fixture(); mount(); await login();
    await screen.findByRole('heading', { name: 'School access not available yet' });
    fireEvent.click(screen.getByRole('button', { name: 'Sign out' }));
    await screen.findByRole('button', { name: 'Sign in' });
    expect(f.calls()).toEqual(['status', 'login', 'status', 'logout']);
    expect(f.fetch.mock.calls[3][1]?.headers).toMatchObject({ 'x-bp-csrf': csrf });
    expect(h.load).not.toHaveBeenCalled();
    expect(h.audit).not.toHaveBeenCalled();
  });

  it('unconfirmed sign-out stays in the closed notice and reports the uncertainty', async () => {
    const f = fixture(); f.wire.logoutStatus = 503; mount(); await login();
    await screen.findByRole('heading', { name: 'School access not available yet' });
    fireEvent.click(screen.getByRole('button', { name: 'Sign out' }));
    expect((await screen.findByRole('alert')).textContent).toContain('could not confirm sign-out');
    expect(screen.queryByRole('navigation')).toBeNull();
    expect(h.load).not.toHaveBeenCalled();
  });

  it('a cold status refusal is not treated as a confirmed sign-in', async () => {
    const f = fixture(); f.wire.signedIn = true; mount();
    await waitFor(() => expect(f.client.getState().kind).toBe('operations_not_enabled'));
    expect(screen.queryByRole('heading', { name: 'School access not available yet' })).toBeNull();
    expect(f.calls()).toEqual(['status']);
  });

  it('a retry completing after sign-out cannot reopen business content', async () => {
    const f = fixture(); mount(); await login();
    await screen.findByRole('heading', { name: 'School access not available yet' });
    let finish: (value: Response) => void = () => { throw new Error('retry not started'); };
    f.fetch.mockImplementationOnce(() => new Promise<Response>((resolve) => { finish = resolve; }));
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    await act(async () => { await f.client.logout(); finish(reply(200, statusBodyOf(principal, csrf))); });
    await screen.findByRole('button', { name: 'Sign in' });
    expect(f.client.getState().kind).toBe('anonymous');
    expect(screen.queryByRole('navigation')).toBeNull();
    expect(h.load).not.toHaveBeenCalled();
  });

  it('a retry refusal completing after rotation cannot replace the newer authenticated state', async () => {
    const f = fixture(); mount(); await login();
    await screen.findByRole('heading', { name: 'School access not available yet' });
    let finish: (value: Response) => void = () => { throw new Error('retry not started'); };
    f.fetch.mockImplementationOnce(() => new Promise<Response>((resolve) => { finish = resolve; }));
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    f.wire.status = 200;
    await act(async () => {
      await expect(f.client.refresh()).resolves.toBe('refreshed');
      finish(reply(503, { code: 'RELEASE_AUTHORITY_UNAVAILABLE' }));
    });
    await screen.findByRole('navigation');
    expect(f.client.getState().kind).toBe('authenticated');
    expect(screen.queryByRole('heading', { name: 'School access not available yet' })).toBeNull();
  });
});
