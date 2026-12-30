/**
 * FR-011 (ADR-005, INV-SEC-015): portal login, refresh, recovery, MFA
 * elevation and logout are mediated by the NestJS BFF. The browser never
 * receives a provider token, every unsafe call carries the session-bound
 * CSRF value, and no request ever combines the cookie with a Bearer header.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { followUpStatus, sessionBodyOf } from '@/lib/web-session/bff-preprincipal-wire.fixture';
import {
  __resetWebSessionForTests,
  completeLink,
  currentCsrfToken,
  currentWebSessionPrincipal,
  requestRecovery,
  webSessionLogin,
  webSessionLogout,
  webSessionMfa,
  webSessionRefresh,
  webSessionStatus,
} from '@/lib/api/auth/web-session';
import { webSessionHeaders, WEB_SESSION_BASE } from '@/lib/api/auth/web-session-helpers';

const CSRF = 'c'.repeat(43);
const PRINCIPAL = {
  userId: '20000000-0000-4000-8000-000000000001',
  tenantId: '30000000-0000-4000-8000-000000000001',
  role: 'teacher',
  mustChangePassword: false,
};

type Call = { url: string; init: RequestInit };
let calls: Call[];

function jsonResponse(status: number, body: unknown): Response {
  return new Response(status === 204 ? null : JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

/** BFF twin returns the canonical browser-safe NestJS envelope. Canary rejection is tested separately. */
function installBff() {
  calls = [];
  // ADR-007 §7: the status read after a sign-in or refresh answer repeats that session (not recorded in `calls`).
  vi.stubGlobal(
    'fetch',
    followUpStatus(async (url: string, init?: RequestInit) => {
      calls.push({ url, init: init ?? {} });
      const path = url.slice(WEB_SESSION_BASE.length);
      if (path === '/auth/web-session/logout') return jsonResponse(204, null);
      if (path.startsWith('/auth/web-session/')) {
        return jsonResponse(200, {
          success: true,
          data: sessionBodyOf(PRINCIPAL, CSRF),
        });
      }
      if (path === '/auth/recovery/request') return jsonResponse(202, { success: true, data: { accepted: true } });
      return jsonResponse(200, { success: true, data: { status: 'completed', reauthentication_required: true } });
    }),
  );
}

function headersOf(call: Call): Record<string, string> {
  return (call.init.headers ?? {}) as Record<string, string>;
}

function hasHeader(call: Call, name: string): boolean {
  return Object.keys(headersOf(call)).some((k) => k.toLowerCase() === name.toLowerCase());
}

describe('FR-011 portal web-session client', () => {
  beforeEach(() => {
    __resetWebSessionForTests();
    installBff();
  });
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('no provider token reaches JS from login, status or refresh', async () => {
    const p1 = await webSessionLogin('staff@school.example', 'pw');
    const p2 = await webSessionStatus();
    const p3 = await webSessionRefresh();
    for (const p of [p1, p2, p3, currentWebSessionPrincipal()]) {
      expect(JSON.stringify(p)).not.toContain('provider-');
      expect(Object.keys(p ?? {}).sort()).toEqual(['assurance', 'mfaRequired', 'mustChangePassword', 'role', 'subjectReference', 'tenantId', 'userId']);
      expect(p).not.toHaveProperty('access_token');
    }
    expect(currentCsrfToken()).toBe(CSRF);
    // Nothing token-like is persisted in browser storage either.
    const stored = JSON.stringify({ ...localStorage, ...sessionStorage });
    expect(stored).not.toContain('provider-');
  });

  it('every request is same-origin, cookie-mediated and never carries Authorization', async () => {
    await webSessionLogin('staff@school.example', 'pw');
    await webSessionStatus();
    await webSessionRefresh();
    await requestRecovery('staff@school.example');
    await completeLink('recovery', 't'.repeat(43), 'new pw', 'intent:abcdefgh');
    await completeLink('setup', 't'.repeat(43), 'new pw', 'intent:abcdefgh');
    await webSessionMfa.enroll('Phone');
    await webSessionMfa.challenge('f1', '123456');
    // INV-SEC-275: replace/remove are refused locally (no request); see
    // components/auth-ceremonies/mfa/inv-sec-275-no-native-mfa-route.test.ts.
    await expect(webSessionMfa.replace('f1', 'f2')).rejects.toBeDefined();
    await expect(webSessionMfa.remove('f1')).rejects.toBeDefined();
    await webSessionLogout();
    expect(calls.length).toBe(9);
    for (const call of calls) {
      expect(call.url.startsWith('/api/v1/')).toBe(true);
      expect(call.init.credentials).toBe('include');
      expect(hasHeader(call, 'Authorization')).toBe(false);
    }
  });

  it('sends the session CSRF value on every unsafe request once a session exists', async () => {
    await webSessionLogin('staff@school.example', 'pw');
    calls = [];
    await webSessionRefresh();
    await completeLink('recovery', 't'.repeat(43), 'new pw', 'intent:abcdefgh');
    await webSessionMfa.challenge('f1', '123456');
    await webSessionMfa.enroll('Phone');
    await webSessionLogout();
    // refresh, recovery completion, MFA challenge, MFA enrolment, logout: five unsafe requests.
    expect(calls.length).toBe(5);
    for (const call of calls) {
      expect(call.init.method).toBe('POST');
      expect(new Headers(call.init.headers).get('X-BP-CSRF')).toBe(CSRF);
    }
  });

  it('GET status carries no CSRF header and the anonymous login carries none', async () => {
    await webSessionLogin('staff@school.example', 'pw');
    await webSessionStatus();
    expect(hasHeader(calls[0], 'X-BP-CSRF')).toBe(false);
    expect(calls[1].init.method).toBe('GET');
    expect(hasHeader(calls[1], 'X-BP-CSRF')).toBe(false);
  });

  it('the header builder can never produce a cookie-plus-Bearer combination', () => {
    for (const method of ['GET', 'POST'] as const) {
      const h = webSessionHeaders({ method, csrf: CSRF, body: {} });
      expect(Object.keys(h).map((k) => k.toLowerCase())).not.toContain('authorization');
    }
  });

  it('passes the password exactly as typed (paste, Unicode, long)', async () => {
    for (const pw of ['  pasted  ', 'Pa55-é中', 'x'.repeat(1024)]) {
      calls = [];
      await webSessionLogin('staff@school.example', pw);
      expect(JSON.parse(String(calls[0].init.body)).password).toBe(pw);
    }
  });

  it('mutating ceremonies send a stable intent id as the idempotency key', async () => {
    await webSessionLogin('staff@school.example', 'pw');
    calls = [];
    await completeLink('setup', 't'.repeat(43), 'new pw', 'intent:stable-1');
    expect(headersOf(calls[0])['X-Idempotency-Key']).toBe('intent:stable-1');
    expect(JSON.parse(String(calls[0].init.body)).intent_id).toBe('intent:stable-1');
  });

  it('logout forgets the CSRF value and principal even if the network fails', async () => {
    await webSessionLogin('staff@school.example', 'pw');
    vi.stubGlobal('fetch', vi.fn(async () => {
      throw new TypeError('offline');
    }));
    await expect(webSessionLogout()).rejects.toBeDefined();
    expect(currentCsrfToken()).toBeNull();
    expect(currentWebSessionPrincipal()).toBeNull();
  });

  it('a denied login and a throttled login show the same generic message', async () => {
    const messages: string[] = [];
    for (const status of [401, 429]) {
      vi.stubGlobal('fetch', vi.fn(async () => jsonResponse(status, { code: 'X' })));
      try {
        await webSessionLogin('staff@school.example', 'pw');
      } catch (e) {
        messages.push((e as Error).message);
      }
    }
    expect(messages).toHaveLength(2);
    expect(messages[0]).toBe(messages[1]);
  });
});
