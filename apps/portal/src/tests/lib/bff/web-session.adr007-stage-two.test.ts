// ADR-007 §7 (PR #839 review finding): sign-in and refresh answer only the subject
// reference and the CSRF value. The session status read runs at stage two; in a
// release-restricted runtime whose only ENABLED publication is the pre-principal
// baseline it is refused with the registered 503 (RELEASE_AUTHORITY_UNAVAILABLE).
// The ceremony then stands as "signed in, operations not enabled", not as an error.
import { describe, expect, it } from 'vitest';
import { createBffWebSessionClient, type BffFetch } from '@/lib/bff/web-session/client';
import { BFF_CSRF_HEADER, BFF_WEB_SESSION_PATHS } from '@/lib/bff/web-session/contract';
import { createBffSessionClient } from '@/lib/web-session/bff-session-client';
import { noticeForState } from '@/lib/web-session/SessionNotice.helpers';
import { BFF_COPY } from '@/lib/web-session/bff-session-types';
import { answerBodyOf, statusBodyOf, subjectRefOf } from '@/lib/web-session/bff-preprincipal-wire.fixture';

const CSRF = 'A'.repeat(21) + '_' + 'b'.repeat(20) + '-';
const PRINCIPAL = {
  userId: '00000000-0000-4000-8000-000000000001',
  tenantId: '00000000-0000-4000-8000-000000000002',
  role: 'teacher',
  mustChangePassword: false,
};
const ANSWER = answerBodyOf(PRINCIPAL, CSRF);

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
}

/** The registered 503 body (backend releaseAuthorityUnavailable()). */
const registered503 = () =>
  json(
    {
      statusCode: 503,
      error: 'Service Unavailable',
      code: 'RELEASE_AUTHORITY_UNAVAILABLE',
      message: 'This BrightPath release is not authorized to serve product traffic.',
    },
    503,
  );

function recordingFetch(...replies: Response[]) {
  const calls: { url: string; init: RequestInit }[] = [];
  const fetchImpl: BffFetch = async (url, init) => {
    calls.push({ url, init });
    const reply = replies.shift();
    if (!reply) throw new Error('unexpected request');
    return reply;
  };
  return { calls, fetchImpl };
}

describe('ADR-007 §7 stage-two status', () => {
  it('ADR-007 §7 stage-two status: login succeeds and keeps csrf when status answers the registered disabled 503', async () => {
    const { fetchImpl } = recordingFetch(json(ANSWER), registered503());
    const client = createBffWebSessionClient(fetchImpl);
    const result = await client.login('teacher@example.test', 'pw');
    expect(result.principal).toBeNull();
    expect(result).toMatchObject({ csrfToken: CSRF, subjectReference: subjectRefOf(PRINCIPAL.userId), operationsEnabled: false });
    expect(client.csrfToken()).toBe(CSRF);
  });

  it('ADR-007 §7 stage-two status: refresh succeeds and keeps csrf when status answers the registered disabled 503', async () => {
    const rotated = 'C'.repeat(43);
    const { calls, fetchImpl } = recordingFetch(json(ANSWER), registered503(), json(answerBodyOf(PRINCIPAL, rotated)), registered503());
    const client = createBffWebSessionClient(fetchImpl);
    await client.login('teacher@example.test', 'pw');
    const result = await client.refresh();
    expect(result.principal).toBeNull();
    expect(result.csrfToken).toBe(rotated);
    expect(client.csrfToken()).toBe(rotated);
    expect(calls[2].url).toBe(BFF_WEB_SESSION_PATHS.refresh);
    expect(new Headers(calls[2].init.headers).get(BFF_CSRF_HEADER)).toBe(CSRF);
  });

  it.each([
    ['another registered code', json({ code: 'SESSION_STORE_UNAVAILABLE' }, 503)],
    ['no code', json({ message: 'down' }, 503)],
    ['an unparseable body', new Response('<html>', { status: 503 })],
  ])('ADR-007 §7 stage-two status: status 503 with %s still fails', async (_label, refusal) => {
    const { fetchImpl } = recordingFetch(json(ANSWER), refusal);
    const client = createBffWebSessionClient(fetchImpl);
    await expect(client.login('teacher@example.test', 'pw')).rejects.toMatchObject({ kind: 'unavailable', status: 503 });
  });

  it('ADR-007 §7 stage-two status: a 401 from status still fails and drops the csrf', async () => {
    const { fetchImpl } = recordingFetch(json(ANSWER), json({ code: 'AUTH.SESSION.REQUIRED' }, 401));
    const client = createBffWebSessionClient(fetchImpl);
    await expect(client.login('teacher@example.test', 'pw')).rejects.toMatchObject({ kind: 'unauthenticated' });
    expect(client.csrfToken()).toBeNull();
  });

  it('ADR-007 §7 stage-two status: a status naming another subject still fails with contract', async () => {
    const other = statusBodyOf({ ...PRINCIPAL, userId: '20000000-0000-4000-8000-0000000000ff' }, CSRF);
    const { fetchImpl } = recordingFetch(json(ANSWER), json(other));
    const client = createBffWebSessionClient(fetchImpl);
    await expect(client.login('teacher@example.test', 'pw')).rejects.toMatchObject({ kind: 'contract' });
    expect(client.csrfToken()).toBeNull();
  });

  it('ADR-007 §7 stage-two status: logout works in the operations-not-enabled state', async () => {
    const { calls, fetchImpl } = recordingFetch(json(ANSWER), registered503(), new Response(null, { status: 204 }));
    const client = createBffWebSessionClient(fetchImpl);
    await client.login('teacher@example.test', 'pw');
    await client.logout();
    expect(calls[2].url).toBe(BFF_WEB_SESSION_PATHS.logout);
    expect(new Headers(calls[2].init.headers).get(BFF_CSRF_HEADER)).toBe(CSRF);
    expect(client.csrfToken()).toBeNull();
  });

  it('ADR-007 §7 stage-two status: the session client shows the not-enabled state, keeps no principal and logs out', async () => {
    const urls: string[] = [];
    const replies = [json(ANSWER), registered503(), new Response(null, { status: 204 })];
    const session = createBffSessionClient({
      fetch: async (url) => {
        urls.push(String(url));
        const reply = replies.shift();
        if (!reply) throw new Error('unexpected request');
        return reply;
      },
      purge: async () => undefined,
      pendingLogout: { get: () => false, set: () => undefined },
    });
    const login = await session.login('teacher@example.test', 'pw');
    expect(login).toEqual({ ok: true, principal: null, subjectReference: subjectRefOf(PRINCIPAL.userId) });
    expect(session.getState()).toEqual({ kind: 'operations_not_enabled' });
    expect(noticeForState(session.getState())).toBe('notEnabled');
    expect(BFF_COPY.notEnabled).toBe('This service is not enabled yet');
    await expect(session.logout()).resolves.toBe('revoked');
    expect(urls[urls.length - 1]).toBe(BFF_WEB_SESSION_PATHS.logout);
    expect(session.getState()).toEqual({ kind: 'anonymous' });
  });
});
