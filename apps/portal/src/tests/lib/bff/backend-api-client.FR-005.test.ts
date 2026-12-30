// FR-005 (feature 82, BP-BLUEPRINT-0418-001, ADR-005, CLAUDE.md rule 3):
// in BFF mode the portal's business transport (backendApi)
// - is same-origin `/api/v1` with the HttpOnly session cookie (withCredentials);
// - never sends an Authorization Bearer and never touches supabase-js;
// - sends the session-bound X-BP-CSRF header on every unsafe method;
// - on 401 rotates the cookie session once and replays once (no loop);
// - turns a 403 AUTH.REAUTH.REQUIRED / AUTH.MFA.REQUIRED body into
//   emitStepUpRequired({ code, correlationId });
// - refuses an absolute (cross-origin) business URL.
// Credential ceremonies with no BFF route fail closed with a typed result.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AxiosError, AxiosHeaders, type InternalAxiosRequestConfig } from 'axios';

const hoisted = vi.hoisted(() => {
  const providerAccess = { count: 0 };
  const adapter = {
    csrf: null as string | null,
    nextCsrf: null as string | null,
    principal: null as null | { userId: string; tenantId: string | null; role: string; mustChangePassword: boolean },
    refreshCalls: 0,
    refreshFails: false,
    statusCalls: 0,
  };
  return { providerAccess, adapter, emitStepUpRequired: vi.fn() };
});

vi.mock('@/lib/auth/supabase-client', () => ({
  supabase: new Proxy(
    {},
    {
      get() {
        hoisted.providerAccess.count += 1;
        throw new Error('supabase-js must not be used in BFF mode');
      },
    },
  ),
}));

vi.mock('@/lib/bff/web-session/session-mode.config', () => ({
  PORTAL_SESSION_MODE: 'bff',
  isBffSessionMode: () => true,
}));

vi.mock('@/lib/api/auth/web-session', () => ({
  currentCsrfToken: () => hoisted.adapter.csrf,
  // The client stamps each request with the session holder at first send (a replay as someone else is refused).
  currentWebSessionPrincipal: () => hoisted.adapter.principal,
  webSessionStatus: async () => {
    hoisted.adapter.statusCalls += 1;
    if (hoisted.adapter.nextCsrf !== null) hoisted.adapter.csrf = hoisted.adapter.nextCsrf;
    return hoisted.adapter.principal;
  },
  webSessionRefresh: async () => {
    hoisted.adapter.refreshCalls += 1;
    if (hoisted.adapter.refreshFails) throw new Error('unauthenticated');
    if (hoisted.adapter.nextCsrf !== null) hoisted.adapter.csrf = hoisted.adapter.nextCsrf;
    return hoisted.adapter.principal;
  },
  webSessionLogout: async () => undefined,
  onWebSessionChange: () => () => undefined,
}));

vi.mock('@/lib/bff/web-session/auth-adapter', () => ({
  getBffAuthAdapter: () => ({
    csrfToken: () => hoisted.adapter.csrf,
    async currentPrincipal() {
      hoisted.adapter.statusCalls += 1;
      if (hoisted.adapter.nextCsrf !== null) hoisted.adapter.csrf = hoisted.adapter.nextCsrf;
      return hoisted.adapter.principal;
    },
    async refresh() {
      hoisted.adapter.refreshCalls += 1;
      if (hoisted.adapter.refreshFails) throw new Error('unauthenticated');
      return hoisted.adapter.principal;
    },
    async signIn() {
      return { error: null, principal: hoisted.adapter.principal };
    },
    async signOut() {},
  }),
}));

vi.mock('@/lib/api/step-up-signal', () => ({
  emitStepUpRequired: hoisted.emitStepUpRequired,
}));

vi.mock('sonner', () => ({ toast: Object.assign(vi.fn(), { error: vi.fn(), success: vi.fn() }) }));
vi.mock('@/lib/config', () => ({ getConfig: () => ({ api: { timeout: 1000 } }) }));

import { backendApi, checkBackendHealth } from '@/lib/api/backend-api-client';
import {
  applyBffSessionCredentials,
  BFF_SAME_ORIGIN_API_BASE,
  BffCrossOriginRequestError,
  stepUpFromError,
} from '@/lib/bff/bff-transport';
import { BFF_CSRF_HEADER } from '@/lib/bff/web-session/contract';
import { createDisabledProviderClient, ProviderSdkDisabledError } from '@/lib/auth/provider-sdk-disabled';
import {
  BFF_CEREMONY_UNAVAILABLE_MESSAGE,
  BffCeremonyUnavailableError,
  ceremonyUnavailable,
} from '@/lib/bff/web-session/provider-ceremony';
import { getPortalAuthUser, getPortalAuthUserId } from '@/lib/bff/web-session/principal-identity';
import { DIRECT_SUPABASE_CALL_SITES } from '@/lib/bff/web-session/direct-supabase-inventory';

const CSRF = 'A'.repeat(21) + '_' + 'b'.repeat(20) + '-';
const ROTATED_CSRF = 'C'.repeat(43);
const PRINCIPAL = {
  userId: '00000000-0000-4000-8000-000000000001',
  tenantId: '00000000-0000-4000-8000-000000000002',
  role: 'teacher',
  mustChangePassword: false,
};

type Reply = { status: number; data?: unknown; headers?: Record<string, string> };

function installAdapter(...replies: Reply[]) {
  const seen: InternalAxiosRequestConfig[] = [];
  backendApi.defaults.adapter = async (config: InternalAxiosRequestConfig) => {
    seen.push({ ...config, headers: AxiosHeaders.from(config.headers) } as InternalAxiosRequestConfig);
    const reply = replies.shift() ?? { status: 200, data: {} };
    const response = {
      data: reply.data ?? {},
      status: reply.status,
      statusText: String(reply.status),
      headers: reply.headers ?? {},
      config,
    };
    if (reply.status >= 400) {
      throw new AxiosError(`HTTP ${reply.status}`, 'ERR_BAD_RESPONSE', config, null, response as never);
    }
    return response;
  };
  return seen;
}

function header(config: InternalAxiosRequestConfig, name: string): unknown {
  return AxiosHeaders.from(config.headers).get(name);
}

beforeEach(() => {
  hoisted.providerAccess.count = 0;
  hoisted.adapter.csrf = CSRF;
  hoisted.adapter.nextCsrf = null;
  hoisted.adapter.principal = PRINCIPAL;
  hoisted.adapter.refreshCalls = 0;
  hoisted.adapter.refreshFails = false;
  hoisted.adapter.statusCalls = 0;
  hoisted.emitStepUpRequired.mockReset();
});

afterEach(() => {
  expect(hoisted.providerAccess.count).toBe(0);
  vi.unstubAllGlobals();
});

describe('FR-005 backendApi in BFF mode: cookie + CSRF, never a provider Bearer', () => {
  it('sends a safe read same-origin with the cookie and no Authorization or CSRF header', async () => {
    const seen = installAdapter({ status: 200, data: { ok: true } });
    await backendApi.get('/users/me/profile');
    expect(seen).toHaveLength(1);
    expect(seen[0].baseURL).toBe(BFF_SAME_ORIGIN_API_BASE);
    expect(seen[0].withCredentials).toBe(true);
    expect(header(seen[0], 'Authorization')).toBeFalsy();
    expect(header(seen[0], BFF_CSRF_HEADER)).toBeFalsy();
  });

  it.each(['post', 'put', 'patch', 'delete'] as const)('attaches X-BP-CSRF on %s', async (method) => {
    const seen = installAdapter({ status: 200 });
    await backendApi.request({ url: '/attendance/marks', method, data: {} });
    expect(header(seen[0], BFF_CSRF_HEADER)).toBe(CSRF);
    expect(header(seen[0], 'Authorization')).toBeFalsy();
    expect(seen[0].withCredentials).toBe(true);
  });

  it('re-derives the CSRF value from web-session status after a reload', async () => {
    hoisted.adapter.csrf = null;
    hoisted.adapter.nextCsrf = ROTATED_CSRF;
    const seen = installAdapter({ status: 200 });
    await backendApi.post('/messages', {});
    expect(hoisted.adapter.statusCalls).toBe(1);
    expect(header(seen[0], BFF_CSRF_HEADER)).toBe(ROTATED_CSRF);
  });

  it('strips a caller-supplied Authorization header', async () => {
    const seen = installAdapter({ status: 200 });
    await backendApi.get('/auth/roles', { headers: { Authorization: 'Bearer eyJhbGciOiJIUzI1NiJ9.x.y' } });
    expect(header(seen[0], 'Authorization')).toBeFalsy();
  });

  it('refuses an absolute cross-origin business URL before sending', async () => {
    const seen = installAdapter({ status: 200 });
    await expect(backendApi.get('https://evil.example/api/v1/users')).rejects.toBeInstanceOf(
      BffCrossOriginRequestError,
    );
    expect(seen).toHaveLength(0);
  });
});

describe('FR-005 backendApi in BFF mode: 401 rotates the cookie session once', () => {
  it('refreshes once and replays the request once', async () => {
    const seen = installAdapter({ status: 401 }, { status: 200, data: { ok: true } });
    const response = await backendApi.get('/timetable');
    expect(response.status).toBe(200);
    expect(hoisted.adapter.refreshCalls).toBe(1);
    expect(seen).toHaveLength(2);
    expect(header(seen[1], 'Authorization')).toBeFalsy();
  });

  it('does not loop when the replay is also 401', async () => {
    const seen = installAdapter({ status: 401 }, { status: 401 });
    await expect(backendApi.get('/timetable')).rejects.toMatchObject({ response: { status: 401 } });
    expect(hoisted.adapter.refreshCalls).toBe(1);
    expect(seen).toHaveLength(2);
  });

  it('rejects the original 401 without replay when the refresh fails', async () => {
    hoisted.adapter.refreshFails = true;
    const seen = installAdapter({ status: 401 });
    await expect(backendApi.get('/timetable')).rejects.toThrow('unauthenticated');
    expect(seen).toHaveLength(1);
  });
});

describe('FR-005 step-up: 403 STEP_UP_REQUIRED emits a typed signal', () => {
  it('emits AUTH.REAUTH.REQUIRED from the canonical envelope with the server correlation id', async () => {
    installAdapter({
      status: 403,
      data: { success: false, data: null, error: { code: 'AUTH.REAUTH.REQUIRED', message: 'Step-up required' } },
      headers: { 'x-request-id': 'req-123' },
    });
    await expect(backendApi.post('/users/u/roles', {})).rejects.toMatchObject({ response: { status: 403 } });
    expect(hoisted.emitStepUpRequired).toHaveBeenCalledTimes(1);
    expect(hoisted.emitStepUpRequired).toHaveBeenCalledWith({ code: 'AUTH.REAUTH.REQUIRED', correlationId: 'req-123' });
  });

  it('emits AUTH.MFA.REQUIRED from a flat body, falling back to the sent request id', async () => {
    installAdapter({ status: 403, data: { code: 'AUTH.MFA.REQUIRED' } });
    await expect(backendApi.get('/finance/ledger')).rejects.toBeDefined();
    expect(hoisted.emitStepUpRequired).toHaveBeenCalledTimes(1);
    const [signal] = hoisted.emitStepUpRequired.mock.calls[0] as [{ code: string; correlationId: string | null }];
    expect(signal.code).toBe('AUTH.MFA.REQUIRED');
    expect(typeof signal.correlationId).toBe('string');
  });

  it('does not emit for an ordinary 403 or a 401', async () => {
    installAdapter({ status: 403, data: { error: { code: 'FORBIDDEN' } } });
    await expect(backendApi.get('/x')).rejects.toBeDefined();
    expect(hoisted.emitStepUpRequired).not.toHaveBeenCalled();
    expect(stepUpFromError({ response: { status: 401, data: { code: 'AUTH.REAUTH.REQUIRED' } } })).toBeNull();
  });
});

describe('FR-005 transport helpers', () => {
  it('applyBffSessionCredentials leaves no CSRF header when none is known', () => {
    const config = { method: 'post', headers: { Authorization: 'Bearer t' } as Record<string, unknown> };
    applyBffSessionCredentials(config, null);
    expect(config.headers.Authorization).toBeUndefined();
    expect(config.headers[BFF_CSRF_HEADER]).toBeUndefined();
  });

  it('checkBackendHealth asks same-origin NestJS, with no provider key or cookie', async () => {
    const fetchMock = vi.fn(async () => new Response(null, { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);
    await expect(checkBackendHealth()).resolves.toBe(true);
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('/api/v1/health');
    expect(init.credentials).toBe('omit');
    expect(JSON.stringify(init.headers ?? {})).not.toMatch(/apikey/i);
  });
});

describe('FR-005 provider SDK stand-in and fail-closed ceremonies', () => {
  it('the disabled provider client throws on every member and is not a thenable', () => {
    const client = createDisabledProviderClient<Record<string, unknown>>();
    expect(() => client.auth).toThrow(ProviderSdkDisabledError);
    expect(() => client.from).toThrow(ProviderSdkDisabledError);
    expect(() => client.rpc).toThrow(ProviderSdkDisabledError);
    expect(() => client.storage).toThrow(ProviderSdkDisabledError);
    expect(() => client.channel).toThrow(ProviderSdkDisabledError);
    expect((client as { then?: unknown }).then).toBeUndefined();
  });

  it('ceremonyUnavailable returns a typed unavailable error with opaque copy', () => {
    const result = ceremonyUnavailable('signup');
    expect(result.data).toBeNull();
    expect(result.error).toBeInstanceOf(BffCeremonyUnavailableError);
    expect(result.error.kind).toBe('unavailable');
    expect(result.error.ceremony).toBe('signup');
    expect(result.error.message).toBe(BFF_CEREMONY_UNAVAILABLE_MESSAGE);
    expect(result.error.message).not.toMatch(/supabase|google|azure/i);
  });

  it('principal identity comes from the web session as an id-only projection', async () => {
    const { user, error } = await getPortalAuthUser();
    expect(error).toBeNull();
    expect(user?.id).toBe(PRINCIPAL.userId);
    expect(user?.email).toBeUndefined();
    expect(user?.user_metadata).toEqual({});
    hoisted.adapter.principal = null;
    await expect(getPortalAuthUserId()).resolves.toBeNull();
  });
});

describe('FR-005 remaining direct supabase-js code is transitional-only', () => {
  it('no inventoried call site is reachable in BFF mode', () => {
    expect(DIRECT_SUPABASE_CALL_SITES.length).toBeGreaterThan(0);
    for (const site of DIRECT_SUPABASE_CALL_SITES) {
      expect(site.reachableInBffMode).toBe(false);
      expect(['bff-session', 'fail-closed']).toContain(site.bffMode);
      expect(site.status).toBe('TRANSITIONAL_RELEASE_BLOCKER');
    }
  });
});
