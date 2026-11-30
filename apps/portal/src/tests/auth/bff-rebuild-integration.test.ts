import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AxiosError, AxiosHeaders, type InternalAxiosRequestConfig } from 'axios';
import {
  __resetWebSessionForTests, currentCsrfToken, currentWebSessionPrincipal,
  webSessionLogin, webSessionRefresh, webSessionLogout, webSessionStatus,
} from '@/lib/api/auth/web-session';
import { getBffSessionClient, resetBffSessionClientForTest } from '@/lib/web-session/bff-session-client';
import { getCsrfProof, clearCsrfProof } from '@/lib/web-session/csrf-proof';
import { backendApi } from '@/lib/api/backend-api-client';
import { getPortalAuthUser } from '@/lib/bff/web-session/principal-identity';
import { resolvePortalSessionMode } from '@/lib/web-session/session-mode';
import { answerBodyOf, isStatusUrl, statusBodyOf, subjectRefOf } from '@/lib/web-session/bff-preprincipal-wire.fixture';

vi.mock('@/lib/config', () => ({ getConfig: () => ({ api: { timeout: 1000 } }) }));
vi.mock('@/lib/web-session/local-private-state', () => ({ purgeLocalPrivateState: async () => undefined }));
const principal = {
  userId: '20000000-0000-4000-8000-000000000001',
  tenantId: '30000000-0000-4000-8000-000000000001', role: 'teacher',
  mustChangePassword: false, assurance: 'aal2' as const, mfaRequired: false,
};
const proof = (s: string) => s.repeat(43);
const json = (data: unknown, status = 200) => new Response(
  status === 204 ? null : JSON.stringify({ success: true, data }),
  { status, headers: { 'Content-Type': 'application/json' } },
);
let calls: Array<{ url: string; init: RequestInit }>;
let csrf: string;
let fetcher: ReturnType<typeof vi.fn>;
const originalAdapter = backendApi.defaults.adapter;

beforeEach(() => {
  __resetWebSessionForTests();
  resetBffSessionClientForTest();
  clearCsrfProof();
  localStorage.clear();
  sessionStorage.clear();
  csrf = proof('a');
  calls = [];
  fetcher = vi.fn(async (url: string, init: RequestInit) => {
    calls.push({ url, init });
    if (url.endsWith('/logout')) return json(null, 204);
    if (url.endsWith('/refresh')) csrf = proof('b');
    // ADR-007 §7: sign-in and refresh answer the reference and the CSRF value; status answers the principal.
    return json(isStatusUrl(url) ? statusBodyOf(principal, csrf) : answerBodyOf(principal, csrf));
  });
  vi.stubGlobal('fetch', fetcher);
});
afterEach(() => {
  backendApi.defaults.adapter = originalAdapter;
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

function captureApi(rejectFirst = false) {
  const seen: InternalAxiosRequestConfig[] = [];
  backendApi.defaults.adapter = async (config) => {
    seen.push({ ...config, headers: AxiosHeaders.from(config.headers) });
    const response = { status: rejectFirst && seen.length === 1 ? 401 : 200,
      statusText: 'fixture', headers: { 'content-type': 'application/json' }, data: {}, config };
    if (response.status === 401) throw new AxiosError('denied', 'ERR_BAD_RESPONSE', config, null, response);
    return response;
  };
  return seen;
}

describe('ADR-005 joined portal session and API transport', () => {
  it.each([undefined, 'bff', 'legacy', 'supabase-direct-transitional', 'garbage'])(
    'selects cookie sessions without provider fallback (%s)', (mode) => {
      expect(resolvePortalSessionMode({ mode, production: false })).toBe('bff');
      expect(resolvePortalSessionMode({ mode, production: true })).toBe('bff');
    },
  );

  it('honors explicit auth-unavailable even through the form compatibility API', async () => {
    vi.stubEnv('VITE_PORTAL_SESSION_MODE', 'off');
    await expect(webSessionLogin('staff@school.test', 'password')).rejects.toMatchObject({ failure: 'disabled' });
    await expect(webSessionStatus()).resolves.toBeNull();
    expect(fetcher).not.toHaveBeenCalled();
    expect(currentWebSessionPrincipal()).toBeNull();
  });

  it('shares UI login, API CSRF, principal reads and logout without provider storage', async () => {
    const storageWrites = vi.spyOn(Storage.prototype, 'setItem');
    await getBffSessionClient().login('staff@school.test', 'password');
    expect(currentWebSessionPrincipal()).toEqual({ ...principal, subjectReference: subjectRefOf(principal.userId) });
    expect(currentCsrfToken()).toBe(proof('a'));
    expect(getCsrfProof()).toBe(proof('a'));
    expect((await getPortalAuthUser()).user?.id).toBe(principal.userId);
    const seen = captureApi();
    await backendApi.post('/attendance', {}, { headers: { Authorization: 'Bearer seeded-canary' } });
    expect(seen[0].baseURL).toBe('/api/v1');
    expect(seen[0].withCredentials).toBe(true);
    expect(seen[0].headers.get('X-BP-CSRF')).toBe(proof('a'));
    expect(seen[0].headers.get('Authorization')).toBeUndefined();
    await webSessionRefresh();
    expect(currentCsrfToken()).toBe(proof('b'));
    await webSessionLogout();
    expect(getBffSessionClient().getState().kind).toBe('anonymous');
    expect(currentWebSessionPrincipal()).toBeNull();
    expect(getCsrfProof()).toBeNull();
    expect(JSON.stringify(storageWrites.mock.calls)).not.toMatch(/access_token|refresh_token|seeded-canary/);
    expect(localStorage.length).toBe(0);
    for (const { url, init } of calls) {
      expect(url).toMatch(/^\/api\/v1\/auth\/web-session\//);
      expect(init.credentials).toBe('include');
      expect(init.redirect).toBe('error');
      expect(new Headers(init.headers).has('Authorization')).toBe(false);
      if (url.endsWith('/refresh')) expect(new Headers(init.headers).get('X-BP-CSRF')).toBe(proof('a'));
      if (url.endsWith('/logout')) expect(new Headers(init.headers).get('X-BP-CSRF')).toBe(proof('b'));
    }
  });

  it('restores proof on reload before refresh and coalesces concurrent rotations', async () => {
    await Promise.all([webSessionRefresh(), webSessionRefresh()]);
    expect(calls.filter(({ url }) => url.endsWith('/refresh'))).toHaveLength(1);
    expect(calls[0].url).toMatch(/\/status$/);
    expect(currentCsrfToken()).toBe(proof('b'));
  });

  it.each(['https://attacker.invalid/api', '//attacker.invalid/api'])('refuses credentials to %s', async (url) => {
    await webSessionLogin('staff@school.test', 'password');
    const seen = captureApi();
    await expect(backendApi.get(url)).rejects.toThrow(/cross-origin/);
    expect(seen).toHaveLength(0);
  });

  it('a safe API read retries once after the same UI session rotates', async () => {
    await webSessionLogin('staff@school.test', 'password');
    const seen = captureApi(true);
    await backendApi.get('/users/me/profile');
    expect(seen).toHaveLength(2);
    expect(calls.filter(({ url }) => url.endsWith('/refresh'))).toHaveLength(1);
    expect(getBffSessionClient().getState().kind).toBe('authenticated');
    expect(currentCsrfToken()).toBe(proof('b'));
  });

  it('rejects an echoed token canary before it reaches state or storage', async () => {
    fetcher.mockImplementation(async () => json({ ...answerBodyOf(principal, proof('a')), access_token: 'provider-canary' }));
    await expect(webSessionLogin('staff@school.test', 'password')).rejects.toBeInstanceOf(Error);
    expect(currentWebSessionPrincipal()).toBeNull();
    expect(currentCsrfToken()).toBeNull();
    expect(JSON.stringify(getBffSessionClient().getState())).not.toContain('provider-canary');
    expect(localStorage.length).toBe(0);
  });

  it('a late status cannot resurrect logout and a lost refresh is never repeated', async () => {
    await webSessionLogin('staff@school.test', 'password');
    let resolve!: (value: Response) => void;
    fetcher.mockImplementationOnce(() => new Promise<Response>((r) => { resolve = r; }));
    const pendingStatus = webSessionStatus();
    await webSessionLogout();
    resolve(json(statusBodyOf(principal, proof('a'))));
    await pendingStatus;
    expect(currentWebSessionPrincipal()).toBeNull();
    await webSessionLogin('staff@school.test', 'password');
    fetcher.mockImplementationOnce(async () => { throw new TypeError('offline'); });
    await webSessionRefresh().catch(() => null);
    await webSessionRefresh().catch(() => null);
    expect(getBffSessionClient().getState().kind).toBe('reauth_required');
  });
});
