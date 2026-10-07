/**
 * INV-SEC-030 / ADR-005 AUTH-WEB-AC-006: the portal's ceremony transport. A
 * fake fetch records every request, so this proves the client contract (what
 * is sent where, with which credentials, and how every answer is classified),
 * not the backend. The backend's own semantics are proved on real PostgreSQL.
 */
import { describe, expect, it, vi } from 'vitest';
import {
  createCeremonyApi,
  parseInvitationPreview,
  type CeremonyFailureKind,
} from '@/lib/auth/web-session/ceremonies';
import { CANARIES, csrfFor } from './web-session-fake-backend';

const TOKEN = `key1.${'A'.repeat(43)}`;
const INVITE = 'b'.repeat(64);
const PASSWORD = 'Correct-Horse-Battery-9!';
const CSRF = csrfFor('h1');
const SESSION = {
  principal: {
    userId: '20000000-0000-4000-8000-0000000000c1',
    email: 'teacher@school.example',
    tenantId: '30000000-0000-4000-8000-0000000000c1',
    scope: 'tenant',
    mustChangePassword: false,
    emailConfirmedAt: '2026-09-01T08:00:00.000Z',
  },
  csrfToken: csrfFor('h2'),
  accessExpiresAt: '2026-10-07T09:00:00.000Z',
  idleExpiresAt: '2026-10-07T10:00:00.000Z',
  expiresAt: '2026-10-07T18:00:00.000Z',
};

const envelope = (status: number, data: unknown) =>
  new Response(JSON.stringify({ success: status < 400, data, meta: {} }), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
const failure = (status: number, code: string | null, extra: Record<string, unknown> = {}) =>
  new Response(
    JSON.stringify({
      success: false,
      data: null,
      error: { ...(code ? { code } : {}), message: 'server words', ...extra },
      meta: {},
    }),
    { status, headers: { 'Content-Type': 'application/json' } },
  );

function harness(replies: Array<Response | Error>) {
  const calls: Array<{ url: string; init: RequestInit }> = [];
  const fetcher = vi.fn(async (url: string, init: RequestInit) => {
    calls.push({ url, init });
    const next = replies.shift();
    if (!next) throw new Error('unexpected request');
    if (next instanceof Error) throw next;
    return next;
  });
  return { api: createCeremonyApi(fetcher), calls };
}

const headerOf = (init: RequestInit, name: string) =>
  new Headers(init.headers).get(name);

describe('ceremony requests', () => {
  const LINKS = [
    ['recovery/request', (api: ReturnType<typeof createCeremonyApi>) => api.requestRecovery('teacher@school.example'), { email: 'teacher@school.example' }],
    ['recovery/complete', (api: ReturnType<typeof createCeremonyApi>) => api.completeRecovery(TOKEN, PASSWORD), { token: TOKEN, password: PASSWORD }],
    ['setup/complete', (api: ReturnType<typeof createCeremonyApi>) => api.completeSetup(TOKEN, PASSWORD), { token: TOKEN, password: PASSWORD }],
    ['invitation/preview', (api: ReturnType<typeof createCeremonyApi>) => api.previewInvitation(INVITE), { token: INVITE }],
    ['invitation/accept', (api: ReturnType<typeof createCeremonyApi>) => api.acceptInvitation(INVITE, PASSWORD), { token: INVITE, password: PASSWORD }],
  ] as const;

  it.each(LINKS)(
    '%s is a session-less same-origin POST with the secret only in the JSON body',
    async (route, call, body) => {
      const { api, calls } = harness([envelope(200, { username: 'u', display_name: 'U', email: null, role: 'principal', expires_at: '2026-10-08T00:00:00.000Z' })]);
      await call(api);
      expect(calls).toHaveLength(1);
      const { url, init } = calls[0];
      expect(url).toBe(`/api/v1/auth/web-session/${route}`);
      expect(init).toMatchObject({
        method: 'POST',
        // A cookie is never authority for a link ceremony, so none is sent.
        credentials: 'omit',
        cache: 'no-store',
        redirect: 'error',
      });
      expect(JSON.parse(String(init.body))).toEqual(body);
      expect(headerOf(init, 'X-BP-CSRF')).toBeNull();
      expect(headerOf(init, 'Authorization')).toBeNull();
      expect(headerOf(init, 'Content-Type')).toBe('application/json');
      // The capability never travels in the URL.
      expect(url).not.toContain(TOKEN);
      expect(url).not.toContain(INVITE);
      expect(url).not.toContain(PASSWORD);
      expect(url).not.toContain('?');
      expect(url).not.toContain('#');
    },
  );

  it('sends the cookie ceremonies with the cookie and the session-bound CSRF value', async () => {
    const { api, calls } = harness([
      envelope(200, { reauthenticatedAt: '2026-10-07T08:00:00.000Z', validForSeconds: 900 }),
      envelope(200, { passwordChanged: true, session: SESSION }),
    ]);
    await api.reauth(CSRF, PASSWORD);
    await api.changePassword(CSRF, PASSWORD, `${PASSWORD}-new`);
    expect(calls.map((call) => call.url)).toEqual([
      '/api/v1/auth/web-session/reauth',
      '/api/v1/auth/web-session/password/change',
    ]);
    for (const { init } of calls) {
      expect(init).toMatchObject({ method: 'POST', credentials: 'same-origin', cache: 'no-store', redirect: 'error' });
      expect(headerOf(init, 'X-BP-CSRF')).toBe(CSRF);
      expect(headerOf(init, 'Authorization')).toBeNull();
    }
    expect(JSON.parse(String(calls[0].init.body))).toEqual({ password: PASSWORD });
    expect(JSON.parse(String(calls[1].init.body))).toEqual({
      currentPassword: PASSWORD,
      newPassword: `${PASSWORD}-new`,
    });
  });
});

describe('ceremony outcomes', () => {
  const CODES: Array<[number, string, CeremonyFailureKind]> = [
    [401, 'CEREMONY_LINK_INVALID', 'link-invalid'],
    [503, 'CEREMONY_UNAVAILABLE', 'unavailable'],
    [400, 'PASSWORD_UPDATE_REJECTED', 'password-rejected'],
    [503, 'PASSWORD_UPDATE_INDETERMINATE', 'indeterminate'],
    [401, 'CURRENT_PASSWORD_INVALID', 'current-password-invalid'],
    [429, 'PASSWORD_VERIFICATION_LOCKED', 'locked'],
    [409, 'ACCOUNT_EXISTS', 'account-exists'],
    [403, 'INVITATION_UNAVAILABLE', 'invitation-unavailable'],
    [403, 'WEB_SESSION_CEREMONY_UNAVAILABLE', 'unsupported'],
  ];

  it.each(CODES)('maps %i %s to %s', async (status, code, kind) => {
    const { api } = harness([failure(status, code)]);
    const result = await api.completeRecovery(TOKEN, PASSWORD);
    expect(result).toMatchObject({ ok: false, failure: { kind } });
  });

  it('keeps a coded 401 (wrong password, spent link) apart from an uncoded 401 (no session)', async () => {
    const { api } = harness([failure(401, 'CURRENT_PASSWORD_INVALID'), failure(401, null)]);
    expect(await api.reauth(CSRF, PASSWORD)).toMatchObject({ failure: { kind: 'current-password-invalid' } });
    expect(await api.reauth(CSRF, PASSWORD)).toMatchObject({ failure: { kind: 'unauthenticated' } });
  });

  it('falls back on the status for anything else, and treats outages as unavailable', async () => {
    const { api } = harness([
      failure(401, null),
      failure(403, null),
      failure(429, null),
      failure(400, null),
      failure(500, 'INTERNAL_SERVER_ERROR'),
      new Response('<html>bad gateway</html>', { status: 502 }),
      new Error('network down'),
    ]);
    const kinds: string[] = [];
    for (let i = 0; i < 7; i += 1) {
      const result = await api.completeSetup(TOKEN, PASSWORD);
      kinds.push(result.ok ? 'ok' : result.failure.kind);
    }
    expect(kinds).toEqual([
      'unauthenticated',
      'refused',
      'throttled',
      'invalid-input',
      'unavailable',
      'unavailable',
      'unavailable',
    ]);
  });

  it('lists the password rules the server refused, bounded, and nothing else', async () => {
    const rules = Array.from({ length: 14 }, (_, i) => `rule ${i} ${'x'.repeat(300)}`);
    const { api } = harness([failure(400, 'VALIDATION.FAILED', { errors: { fields: [...rules, 42, null] } })]);
    const result = await api.completeRecovery(TOKEN, PASSWORD);
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.failure.kind).toBe('password-policy');
    expect(result.failure.hints).toHaveLength(10);
    expect(result.failure.hints?.every((rule) => rule.length <= 200)).toBe(true);
  });

  it('shows the server wording only for an unavailable invitation, and bounded', async () => {
    const { api } = harness([
      failure(403, 'INVITATION_UNAVAILABLE', { message: 'This role must be provisioned elsewhere' }),
      failure(401, 'CEREMONY_LINK_INVALID', { message: 'an account was found for a@b.c' }),
    ]);
    expect(await api.acceptInvitation(INVITE, PASSWORD)).toMatchObject({
      failure: { kind: 'invitation-unavailable', message: 'This role must be provisioned elsewhere' },
    });
    const refused = await api.acceptInvitation(INVITE, PASSWORD);
    expect(JSON.stringify(refused)).not.toContain('a@b.c');
  });

  it('never carries a secret in any outcome', async () => {
    const { api } = harness([
      failure(401, 'CEREMONY_LINK_INVALID'),
      new Response(null, { status: 204 }),
      failure(400, 'PASSWORD_UPDATE_REJECTED'),
    ]);
    const results = [
      await api.completeRecovery(TOKEN, PASSWORD),
      await api.completeSetup(TOKEN, PASSWORD),
      await api.completeRecovery(TOKEN, PASSWORD),
    ];
    const text = JSON.stringify(results);
    expect(text).not.toContain(TOKEN);
    expect(text).not.toContain(PASSWORD);
  });
});

describe('ceremony successes', () => {
  it('treats 202 and 204 as success without needing a body', async () => {
    const { api } = harness([
      new Response(JSON.stringify({ success: true, data: { accepted: true }, meta: {} }), { status: 202 }),
      new Response(null, { status: 204 }),
      new Response(null, { status: 204 }),
    ]);
    expect(await api.requestRecovery('a@b.example')).toEqual({ ok: true, value: true });
    expect(await api.completeRecovery(TOKEN, PASSWORD)).toEqual({ ok: true, value: true });
    expect(await api.acceptInvitation(INVITE, PASSWORD)).toEqual({ ok: true, value: true });
  });

  it('copies only the allowlisted invitation preview fields', async () => {
    const { api } = harness([
      envelope(200, {
        username: 'jdoe',
        display_name: 'J Doe',
        email: 'j@school.example',
        role: 'principal',
        status: 'pending',
        expires_at: '2026-10-09T00:00:00.000Z',
        invitation_token: INVITE,
        invited_by: 'someone',
        tenant_id: 'tenant',
      }),
    ]);
    const result = await api.previewInvitation(INVITE);
    expect(result).toEqual({
      ok: true,
      value: {
        username: 'jdoe',
        displayName: 'J Doe',
        email: 'j@school.example',
        role: 'principal',
        expiresAt: '2026-10-09T00:00:00.000Z',
      },
    });
    const text = JSON.stringify(result);
    expect(text).not.toContain(INVITE);
    expect(text).not.toContain('tenant');
  });

  it.each([
    [null],
    [{ username: 'u', display_name: 'U', email: 'u@x.example', role: 'r', expires_at: 'not a date' }],
    [{ username: '', display_name: 'U', email: null, role: 'r', expires_at: '2026-10-09T00:00:00.000Z' }],
    [{ username: 'u', display_name: 'U', email: 7, role: 'r', expires_at: '2026-10-09T00:00:00.000Z' }],
    [{ username: 'u', display_name: 'U', role: 'r', expires_at: '2026-10-09T00:00:00.000Z' }],
  ])('rejects a malformed invitation preview %#', (body) => {
    expect(parseInvitationPreview(body)).toBeNull();
  });

  it('adopts a replacement session only through the web-session contract allowlist', async () => {
    const { api } = harness([
      envelope(200, {
        passwordChanged: true,
        session: { ...SESSION, accessToken: CANARIES[0], refresh_token: CANARIES[1] },
      }),
    ]);
    const result = await api.changePassword(CSRF, PASSWORD, `${PASSWORD}-new`);
    expect(result.ok).toBe(true);
    const text = JSON.stringify(result);
    for (const canary of CANARIES) expect(text).not.toContain(canary);
    if (result.ok) expect(result.value.session?.principal.userId).toBe(SESSION.principal.userId);
  });

  it('reports a changed password with no usable replacement as signed out, never as an error', async () => {
    const { api } = harness([
      envelope(200, { passwordChanged: true, session: null }),
      envelope(200, { passwordChanged: true, session: { principal: 'nonsense' } }),
    ]);
    expect(await api.changePassword(CSRF, PASSWORD, 'n')).toEqual({ ok: true, value: { session: null } });
    expect(await api.changePassword(CSRF, PASSWORD, 'n')).toEqual({ ok: true, value: { session: null } });
  });

  it('refuses a success that does not say the password changed, and a malformed proof', async () => {
    const { api } = harness([
      envelope(200, { passwordChanged: false, session: SESSION }),
      envelope(200, { reauthenticatedAt: 'yesterday', validForSeconds: 900 }),
      envelope(200, { reauthenticatedAt: '2026-10-07T08:00:00.000Z', validForSeconds: 0 }),
    ]);
    expect(await api.changePassword(CSRF, PASSWORD, 'n')).toMatchObject({ ok: false, failure: { kind: 'unavailable' } });
    expect(await api.reauth(CSRF, PASSWORD)).toMatchObject({ ok: false, failure: { kind: 'unavailable' } });
    expect(await api.reauth(CSRF, PASSWORD)).toMatchObject({ ok: false, failure: { kind: 'unavailable' } });
  });
});
