/**
 * Feature 42 FR-002 (AC BP-BLUEPRINT-0112-AC-001) remainder: reauthentication,
 * passkey sign-in and the other transitional provider-Auth helpers make no
 * `supabase.auth` call in BFF or auth-unavailable mode.
 *
 * - BFF reauth runs the NestJS elevation ceremony (POST
 *   /api/v1/auth/web-session/elevate) with cookie + x-bp-csrf only;
 * - auth-unavailable reauth is denied without any request;
 * - passkey sign-in (its exchange is a browser verifyOtp with no specified
 *   NestJS ceremony) is disabled in both modes before WebAuthn starts.
 */
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const SRC = resolve(__dirname, '../..');
const authAccess: string[] = vi.hoisted(() => []);
const backendPost = vi.hoisted(() => vi.fn());

vi.mock('@/lib/auth/supabase-client', () => ({
  supabase: new Proxy(
    {},
    {
      get(_target, prop) {
        if (prop === 'auth') authAccess.push('auth');
        return new Proxy(() => undefined, {
          get(_t, inner) {
            authAccess.push(`${String(prop)}.${String(inner)}`);
            return () => {
              throw new Error('provider call outside legacy mode');
            };
          },
        });
      },
    }
  ),
}));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: { post: backendPost, get: vi.fn() } }));
vi.mock('@/lib/api/backend-api-client', () => ({
  backendApi: { post: backendPost, get: vi.fn() },
}));
vi.mock('@/lib/auth/usernameAuth', () => ({
  updateLastReauth: vi.fn(async () => undefined),
  isReauthRequired: vi.fn(async () => true),
}));

import { performReauth } from '@/lib/auth/reauth';
import { authenticateWithPasskey } from '@/lib/auth/passkey';
import { trySignInSilent, trySignInForExistingUser, signInWithPassword } from '@/lib/api/auth/core';
import {
  getCurrentUser,
  getCurrentSession,
  refreshSession,
  changePassword,
} from '@/lib/services/authService';
import { signUpInvitedUser, signInInvitedUser } from '@/pages/acceptInvitationHelpers';
import { clearCsrfProof, setCsrfProof } from './csrf-proof';
import { __resetWebSessionForTests, WebSessionError } from '@/lib/api/auth/web-session';
import { AUTH_OPERATION_DISABLED } from '@/lib/auth/authService';

const CSRF = 'B'.repeat(43);
const FACTOR = '6f1c2a3b-4d5e-4f60-8a7b-9c0d1e2f3a4b';
const ELEVATION = { purpose: 'ROLE_GRANT' as const, factorRef: FACTOR, code: '123456' };

function elevateFetch(status = 200) {
  let elevated = false;
  return vi.fn(async (url: string, _init: RequestInit) => {
    if (url.endsWith('/elevate')) elevated = true;
    return {
      status,
      json: async () =>
        elevated && url.endsWith('/status')
          ? {
              principal: {
                userId: FACTOR,
                tenantId: null,
                role: 'admin',
                mustChangePassword: false,
                subjectReference: 'S'.repeat(43),
              },
              csrfToken: CSRF,
            }
          : { purpose: 'ROLE_GRANT', expires_at: new Date(Date.now() + 900_000).toISOString() },
    } as Response;
  });
}

function stripComments(source: string): string {
  return source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1');
}

describe.each(['bff', 'off'])('FR-002 provider Auth gated in %s mode', (mode) => {
  let fetchMock: ReturnType<typeof elevateFetch>;

  beforeEach(() => {
    __resetWebSessionForTests();
    authAccess.length = 0;
    backendPost.mockReset();
    vi.stubEnv('VITE_PORTAL_SESSION_MODE', mode);
    fetchMock = elevateFetch();
    vi.stubGlobal('fetch', fetchMock);
    setCsrfProof(CSRF);
  });
  afterEach(() => {
    clearCsrfProof();
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it('reauth makes no provider call', async () => {
    const result = await performReauth('current-password', ELEVATION);
    expect(authAccess).toEqual([]);
    expect(result).toEqual({ required: false, success: true });
    expect(fetchMock).toHaveBeenCalled();
    const headers = (fetchMock.mock.calls[0][1] as RequestInit).headers as Record<string, string>;
    expect(Object.keys(headers).map((h) => h.toLowerCase())).not.toContain('authorization');
  });

  it('passkey sign-in is disabled before WebAuthn, backend or provider steps', async () => {
    const result = await authenticateWithPasskey('20000000-0000-4000-8000-000000000001');
    expect(result.success).toBe(false);
    expect(backendPost).not.toHaveBeenCalled();
    expect(fetchMock).not.toHaveBeenCalled();
    expect(authAccess).toEqual([]);
  });

  it('legacy auth helpers refuse before touching provider Auth', async () => {
    expect(await trySignInSilent('a@example.test', 'pw')).toBe(false);
    expect(await trySignInForExistingUser('a@example.test', 'pw')).toEqual({
      success: false,
      userId: null,
    });
    await expect(signInWithPassword('a@example.test', 'pw')).rejects.toThrow();
    expect(await getCurrentUser()).toBeNull();
    expect(await getCurrentSession()).toBeNull();
    if (mode === 'off') await expect(refreshSession()).rejects.toBeInstanceOf(WebSessionError);
    else await expect(refreshSession()).resolves.toEqual({ session: null });
    await expect(changePassword('old', 'new-password')).rejects.toThrow(AUTH_OPERATION_DISABLED);
    const invited = await signUpInvitedUser({ email: 'invitee@example.test' }, 'pw-123456');
    expect(invited.userId).toBeNull();
    await expect(signInInvitedUser('invitee@example.test', 'pw')).rejects.toThrow();
    expect(authAccess).toEqual([]);
  });
});

describe('FR-002 BFF reauth uses the NestJS elevation ceremony', () => {
  beforeEach(() => {
    __resetWebSessionForTests();
    authAccess.length = 0;
    vi.stubEnv('VITE_PORTAL_SESSION_MODE', 'bff');
  });
  afterEach(() => {
    clearCsrfProof();
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it('posts purpose + password + factor + code with cookie and CSRF only', async () => {
    const fetchMock = elevateFetch();
    vi.stubGlobal('fetch', fetchMock);
    setCsrfProof(CSRF);
    await performReauth('current-password', ELEVATION);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(fetchMock.mock.calls.filter(([, init]) => init.method === 'POST')).toHaveLength(1);
    expect(fetchMock.mock.calls[1][0]).toBe('/api/v1/auth/web-session/status');
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe('/api/v1/auth/web-session/elevate');
    expect(init.method).toBe('POST');
    expect(init.credentials).toBe('include');
    expect(init.redirect).toBe('error');
    const headers = init.headers as Record<string, string>;
    expect(new Headers(headers).get('x-bp-csrf')).toBe(CSRF);
    expect(Object.keys(headers).map((h) => h.toLowerCase())).not.toContain('authorization');
    expect(JSON.parse(String(init.body))).toEqual({
      purpose: 'ROLE_GRANT',
      password: 'current-password',
      factor_ref: FACTOR,
      code: '123456',
    });
    expect(authAccess).toEqual([]);
  });

  it('password-only reauth uses the BFF session, not a provider call or elevation', async () => {
    const fetchMock = elevateFetch();
    vi.stubGlobal('fetch', fetchMock);
    setCsrfProof(CSRF);
    const result = await performReauth('current-password');
    expect(result.success).toBe(false);
    const urls = fetchMock.mock.calls.map((c) => String(c[0]));
    expect(urls.some((url) => url.includes('/auth/web-session/'))).toBe(true);
    expect(urls.some((url) => url.includes('/elevate'))).toBe(false);
    for (const call of fetchMock.mock.calls) {
      const headers = ((call[1] as RequestInit).headers ?? {}) as Record<string, string>;
      expect(Object.keys(headers).map((h) => h.toLowerCase())).not.toContain('authorization');
    }
    expect(authAccess).toEqual([]);
  });

  it('no CSRF proof in memory means no request', async () => {
    const fetchMock = elevateFetch();
    vi.stubGlobal('fetch', fetchMock);
    const result = await performReauth('current-password', ELEVATION);
    expect(result.success).toBe(false);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it.each([401, 403, 429, 503, 0])('status %s is a denial and is never retried', async (status) => {
    const fetchMock =
      status === 0
        ? vi.fn(async () => {
            throw new TypeError('network');
          })
        : elevateFetch(status);
    vi.stubGlobal('fetch', fetchMock);
    setCsrfProof(CSRF);
    const result = await performReauth('current-password', ELEVATION);
    expect(result.success).toBe(false);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(authAccess).toEqual([]);
  });
});

describe('FR-002 every remaining browser provider-Auth call site is gated', () => {
  it.each([
    'lib/auth/reauth.ts',
    'lib/auth/passkey.ts',
    'lib/api/auth/core.ts',
    'lib/services/authService.ts',
    'lib/api/backend-api-client.ts',
    'pages/acceptInvitationHelpers.ts',
    'pages/hooks/useSchoolAdminSignup/useSchoolAdminSignup.ts',
    'pages/NewSignupFlow.tsx',
    'pages/ResumeSignup.tsx',
    'components/onboarding/steps/user/IdentityStep.tsx',
  ])('%s consults the session-mode gate', (relative) => {
    const code = stripComments(readFileSync(join(SRC, relative), 'utf8'));
    expect(code).not.toMatch(/\bsupabase\s*\.\s*auth\b/);
    expect(code).not.toMatch(
      /from\s+["']@\/(lib\/auth\/supabase-client|integrations\/supabase\/client)["']/
    );
  });
});
