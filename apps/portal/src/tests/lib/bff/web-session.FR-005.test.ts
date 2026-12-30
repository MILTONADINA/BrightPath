// FR-005 (feature 82, BP-BLUEPRINT-0418-001, ADR-005, CLAUDE.md rule 3):
// the portal half of the same-origin BFF web session.
// - no provider token reaches JavaScript: a token-bearing body is dropped and
//   rejected, and nothing is written to Web Storage;
// - every cookie-authenticated mutation carries the backend's X-BP-CSRF header;
// - a production build resolves to BFF mode whatever the opt-in says;
// - unknown or missing session-mode config fails closed to BFF mode;
// - the BFF adapter never touches supabase.auth.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import path from 'node:path';

const providerAccess = vi.hoisted(() => ({ count: 0 }));
vi.mock('@/lib/auth/supabase-client', () => ({
  supabase: new Proxy(
    {},
    {
      get() {
        providerAccess.count += 1;
        throw new Error('supabase-js must not be used in BFF mode');
      },
    },
  ),
}));

import { createBffWebSessionClient, type BffFetch } from '@/lib/bff/web-session/client';
import {
  BFF_CSRF_HEADER,
  BFF_WEB_SESSION_PATHS,
  BffWebSessionError,
  carriesProviderToken,
} from '@/lib/bff/web-session/contract';
import {
  resolvePortalSessionMode,
  SUPABASE_DIRECT_TRANSITIONAL_OPT_IN,
} from '@/lib/bff/web-session/session-mode';
import { createBffAuthAdapter } from '@/lib/bff/web-session/auth-adapter';
import { DIRECT_SUPABASE_CALL_SITES } from '@/lib/bff/web-session/direct-supabase-inventory';
import { GENERIC_LOGIN_FAILURE } from '@/lib/auth/primary-auth-errors';
import { answerBodyOf, statusBodyOf, subjectRefOf } from '@/lib/web-session/bff-preprincipal-wire.fixture';

const CSRF = 'A'.repeat(21) + '_' + 'b'.repeat(20) + '-'; // 43 base64url chars
const PRINCIPAL = {
  userId: '00000000-0000-4000-8000-000000000001',
  tenantId: '00000000-0000-4000-8000-000000000002',
  role: 'teacher',
  mustChangePassword: false,
};
const FAKE_JWT = 'eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiJjYW5hcnkifQ.c2lnbmF0dXJl';
/** ADR-007 §7: sign-in and refresh answer ANSWER; the status read answers STATUS (the principal lives only there). */
const ANSWER = answerBodyOf(PRINCIPAL, CSRF);
const STATUS = statusBodyOf(PRINCIPAL, CSRF);
const SEEN = STATUS.principal;

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

type Call = { url: string; init: RequestInit };

function recordingFetch(...replies: Response[]) {
  const calls: Call[] = [];
  const fetchImpl: BffFetch = async (url, init) => {
    calls.push({ url, init });
    const reply = replies.shift();
    if (!reply) throw new Error('unexpected request');
    return reply;
  };
  return { calls, fetchImpl };
}

function headerOf(call: Call, name: string): string | null {
  return new Headers(call.init.headers).get(name);
}

let setItem: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
  providerAccess.count = 0;
  setItem = vi.spyOn(Storage.prototype, 'setItem');
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('FR-005 web-session client: no provider token reaches JS', () => {
  it('drops a status body that carries a provider access token and raises a contract error', async () => {
    const { fetchImpl } = recordingFetch(
      json({ ...STATUS, access_token: FAKE_JWT }),
    );
    const client = createBffWebSessionClient(fetchImpl);

    const outcome = await client.status().then(
      (value) => ({ value, error: null }),
      (error: unknown) => ({ value: null, error }),
    );

    expect(outcome.value).toBeNull();
    expect(outcome.error).toBeInstanceOf(BffWebSessionError);
    expect((outcome.error as BffWebSessionError).kind).toBe('contract');
    expect(String((outcome.error as Error).message)).not.toContain(FAKE_JWT);
    expect(client.csrfToken()).toBeNull();
  });

  it.each([
    ['refresh_token', { refresh_token: 'opaque-provider-refresh' }],
    ['nested session', { session: { accessToken: 'x' } }],
    ['camelCase refreshToken', { refreshToken: 'x' }],
    ['provider_token', { provider_token: 'x' }],
    ['JWT under an innocent key', { note: FAKE_JWT }],
  ])('rejects a login body carrying %s', async (_label, extra) => {
    const { fetchImpl } = recordingFetch(json({ ...ANSWER, ...extra }));
    const client = createBffWebSessionClient(fetchImpl);

    await expect(client.login('teacher@example.test', 'pw')).rejects.toMatchObject({ kind: 'contract' });
    expect(client.csrfToken()).toBeNull();
  });

  it('projects only the browser-safe fields and writes nothing to Web Storage', async () => {
    const { fetchImpl } = recordingFetch(
      json({ ...ANSWER, other: 2 }),
      json({ principal: { ...SEEN, extra: 1 }, csrfToken: CSRF, other: 2 }),
    );
    const client = createBffWebSessionClient(fetchImpl);

    const status = await client.login('teacher@example.test', 'pw');

    expect(status).toEqual({ principal: SEEN, csrfToken: CSRF });
    expect(carriesProviderToken(status)).toBe(false);
    expect(setItem).not.toHaveBeenCalled();
  });

  it('uses same-origin web-session paths with credentials included and no Authorization header', async () => {
    const { calls, fetchImpl } = recordingFetch(json(ANSWER), json(STATUS), json(STATUS));
    const client = createBffWebSessionClient(fetchImpl);

    await client.login('teacher@example.test', 'pw');
    await client.status();

    // ADR-007 §7: the sign-in answer is followed by the stage-two status read.
    expect(calls.map((c) => c.url)).toEqual([
      BFF_WEB_SESSION_PATHS.login,
      BFF_WEB_SESSION_PATHS.status,
      BFF_WEB_SESSION_PATHS.status,
    ]);
    for (const call of calls) {
      expect(call.url.startsWith('/api/')).toBe(true);
      expect(call.init.credentials).toBe('include');
      expect(headerOf(call, 'Authorization')).toBeNull();
    }
  });

  it('rejects a malformed CSRF value as a contract error', async () => {
    const { fetchImpl } = recordingFetch(json({ ...STATUS, csrfToken: 'short' }));
    const client = createBffWebSessionClient(fetchImpl);

    await expect(client.status()).rejects.toMatchObject({ kind: 'contract' });
  });

  it('ADR-007 §7: a sign-in answer without a well-formed subject reference is a contract error', async () => {
    for (const answer of [{ csrfToken: CSRF }, { ...ANSWER, subjectReference: 'short' }, { principal: PRINCIPAL, csrfToken: CSRF }]) {
      const { calls, fetchImpl } = recordingFetch(json(answer));
      const client = createBffWebSessionClient(fetchImpl);
      await expect(client.login('teacher@example.test', 'pw')).rejects.toMatchObject({ kind: 'contract' });
      expect(calls).toHaveLength(1);
      expect(client.csrfToken()).toBeNull();
    }
  });

  it('ADR-007 §7: a status read naming another subject than the answer is a contract error', async () => {
    const { fetchImpl } = recordingFetch(
      json({ subjectReference: subjectRefOf('20000000-0000-4000-8000-0000000000ff'), csrfToken: CSRF }),
      json(STATUS),
    );
    const client = createBffWebSessionClient(fetchImpl);
    await expect(client.login('teacher@example.test', 'pw')).rejects.toMatchObject({ kind: 'contract' });
    expect(client.csrfToken()).toBeNull();
  });
});

describe('FR-005 web-session client: CSRF header on mutations', () => {
  it('sends X-BP-CSRF with the session value on refresh and logout, and none on login', async () => {
    const { calls, fetchImpl } = recordingFetch(
      json(ANSWER),
      json(STATUS),
      json(ANSWER),
      json(STATUS),
      new Response(null, { status: 204 }),
    );
    const client = createBffWebSessionClient(fetchImpl);

    await client.login('teacher@example.test', 'pw');
    await client.refresh();
    await client.logout();

    expect(BFF_CSRF_HEADER.toLowerCase()).toBe('x-bp-csrf');
    expect(headerOf(calls[0], BFF_CSRF_HEADER)).toBeNull();
    expect(calls[1].url).toBe(BFF_WEB_SESSION_PATHS.status);
    expect(headerOf(calls[1], BFF_CSRF_HEADER)).toBeNull();
    expect(calls[2].url).toBe(BFF_WEB_SESSION_PATHS.refresh);
    expect(calls[2].init.method).toBe('POST');
    expect(headerOf(calls[2], BFF_CSRF_HEADER)).toBe(CSRF);
    expect(calls[3].url).toBe(BFF_WEB_SESSION_PATHS.status);
    expect(calls[4].url).toBe(BFF_WEB_SESSION_PATHS.logout);
    expect(calls[4].init.method).toBe('POST');
    expect(headerOf(calls[4], BFF_CSRF_HEADER)).toBe(CSRF);
    expect(client.csrfToken()).toBeNull();
  });

  it('re-derives the CSRF value from status before a mutation after a reload', async () => {
    const { calls, fetchImpl } = recordingFetch(json(STATUS), json(ANSWER), json(STATUS));
    const client = createBffWebSessionClient(fetchImpl);

    await client.refresh();

    expect(calls[0].url).toBe(BFF_WEB_SESSION_PATHS.status);
    expect(calls[0].init.method).toBe('GET');
    expect(headerOf(calls[1], BFF_CSRF_HEADER)).toBe(CSRF);
  });
});

describe('FR-005 session-mode selector', () => {
  it('resolves a production build to BFF mode even with the transitional opt-in', () => {
    expect(
      resolvePortalSessionMode({
        productionBuild: true,
        buildMode: 'production',
        requestedMode: SUPABASE_DIRECT_TRANSITIONAL_OPT_IN,
      }),
    ).toBe('bff');
    expect(
      resolvePortalSessionMode({
        productionBuild: true,
        buildMode: 'development',
        requestedMode: SUPABASE_DIRECT_TRANSITIONAL_OPT_IN,
      }),
    ).toBe('bff');
  });

  it.each([
    ['missing mode', { productionBuild: false, buildMode: 'development', requestedMode: undefined }],
    ['unknown mode', { productionBuild: false, buildMode: 'development', requestedMode: 'supabase' }],
    ['mistyped mode', { productionBuild: false, buildMode: 'test', requestedMode: 'SUPABASE-DIRECT-TRANSITIONAL' }],
    ['non-string mode', { productionBuild: false, buildMode: 'test', requestedMode: true }],
    ['unknown build mode', { productionBuild: false, buildMode: 'staging', requestedMode: SUPABASE_DIRECT_TRANSITIONAL_OPT_IN }],
    ['missing PROD flag', { productionBuild: undefined, buildMode: 'development', requestedMode: SUPABASE_DIRECT_TRANSITIONAL_OPT_IN }],
    ['string PROD flag', { productionBuild: 'false', buildMode: 'development', requestedMode: SUPABASE_DIRECT_TRANSITIONAL_OPT_IN }],
  ])('fails closed to BFF mode on %s', (_label, input) => {
    expect(resolvePortalSessionMode(input)).toBe('bff');
  });

  it('fails closed to BFF mode on absent config', () => {
    expect(resolvePortalSessionMode(undefined)).toBe('bff');
    expect(resolvePortalSessionMode(null)).toBe('bff');
  });

  it('allows the transitional supabase-js path only in a dev or test build with the exact opt-in', () => {
    for (const buildMode of ['development', 'test']) {
      expect(
        resolvePortalSessionMode({
          productionBuild: false,
          buildMode,
          requestedMode: SUPABASE_DIRECT_TRANSITIONAL_OPT_IN,
        }),
      ).toBe('supabase-direct');
    }
  });
});

describe('FR-005 BFF auth adapter', () => {
  it('signs in, reads status, refreshes and signs out without touching supabase-js', async () => {
    const { fetchImpl } = recordingFetch(
      json(ANSWER),
      json(STATUS),
      json(STATUS),
      json(ANSWER),
      json(STATUS),
      new Response(null, { status: 204 }),
    );
    const adapter = createBffAuthAdapter(createBffWebSessionClient(fetchImpl));

    expect(await adapter.signIn('teacher@example.test', 'pw')).toEqual({ error: null, principal: SEEN });
    expect(await adapter.currentPrincipal()).toEqual(SEEN);
    expect(await adapter.refresh()).toEqual(SEEN);
    await adapter.signOut();

    expect(providerAccess.count).toBe(0);
    expect(setItem).not.toHaveBeenCalled();
  });

  it('returns the opaque login failure on 401 and null principal when status is 401', async () => {
    const { fetchImpl } = recordingFetch(json({ message: 'detail' }, 401), json({}, 401));
    const adapter = createBffAuthAdapter(createBffWebSessionClient(fetchImpl));

    const result = await adapter.signIn('teacher@example.test', 'wrong');
    expect(result.principal).toBeNull();
    expect(result.error?.message).toBe(GENERIC_LOGIN_FAILURE);
    expect(await adapter.currentPrincipal()).toBeNull();
  });

  it('never accepts a token-bearing login as a session', async () => {
    const { fetchImpl } = recordingFetch(json({ ...ANSWER, access_token: FAKE_JWT }));
    const adapter = createBffAuthAdapter(createBffWebSessionClient(fetchImpl));

    const result = await adapter.signIn('teacher@example.test', 'pw');
    expect(result.principal).toBeNull();
    expect(result.error).not.toBeNull();
    expect(adapter.csrfToken()).toBeNull();
  });

  it('keeps the session modules free of supabase-js and Web Storage', () => {
    for (const source of [
      readFileSync(path.resolve(__dirname, '../../../lib/bff/web-session/client.ts'), 'utf8'),
      readFileSync(path.resolve(__dirname, '../../../lib/bff/web-session/contract.ts'), 'utf8'),
      readFileSync(path.resolve(__dirname, '../../../lib/bff/web-session/auth-adapter.ts'), 'utf8'),
      readFileSync(path.resolve(__dirname, '../../../lib/bff/web-session/session-mode.ts'), 'utf8'),
    ]) {
      expect(source).not.toMatch(/from ['"][^'"]*supabase[^'"]*['"]/);
      expect(source).not.toMatch(/\b(localStorage|sessionStorage|indexedDB)\b/);
    }
  });
});

describe('FR-005 direct supabase call-site inventory', () => {
  it('marks every remaining call site as a transitional release blocker', () => {
    expect(DIRECT_SUPABASE_CALL_SITES.length).toBeGreaterThan(0);
    const paths = DIRECT_SUPABASE_CALL_SITES.map((site) => site.path);
    expect(new Set(paths).size).toBe(paths.length);
    for (const site of DIRECT_SUPABASE_CALL_SITES) {
      expect(site.status).toBe('TRANSITIONAL_RELEASE_BLOCKER');
      expect(site.surfaces.length).toBeGreaterThan(0);
    }
  });
});
