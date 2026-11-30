// ADR-007 §7 (PR #839 Codex P2): with only the pre-principal baseline ENABLED the status read answers the
// registered 503 (RELEASE_AUTHORITY_UNAVAILABLE). After a reload the in-memory CSRF proof is gone and only that
// refused read could recover it, so logout could never be sent and every later sign-in was refused.
import { beforeEach, describe, expect, it } from 'vitest';
import { createBffSessionClient } from '@/lib/web-session/bff-session-client';
import { clearCsrfProof } from '@/lib/web-session/csrf-proof';
import { noticeForState } from '@/lib/web-session/SessionNotice.helpers';
import { BFF_COPY, type BffSessionState } from '@/lib/web-session/bff-session-types';
import { answerBodyOf } from '@/lib/web-session/bff-preprincipal-wire.fixture';

const CSRF = 'A'.repeat(21) + '_' + 'b'.repeat(20) + '-';
const PRINCIPAL = {
  userId: '00000000-0000-4000-8000-000000000001',
  tenantId: '00000000-0000-4000-8000-000000000002',
  role: 'teacher',
  mustChangePassword: false,
};

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
}

const registered503 = () =>
  json({ statusCode: 503, error: 'Service Unavailable', code: 'RELEASE_AUTHORITY_UNAVAILABLE', message: 'not authorized' }, 503);

function harness(...replies: (() => Response)[]) {
  const calls: { url: string; method: string }[] = [];
  const flag = { value: false };
  const client = createBffSessionClient({
    fetch: async (url, init) => {
      calls.push({ url, method: init.method ?? 'GET' });
      const reply = replies.shift();
      if (!reply) throw new Error('unexpected request');
      return reply();
    },
    purge: async () => undefined,
    pendingLogout: { get: () => flag.value, set: (value) => { flag.value = value; } },
  });
  return { calls, flag, client };
}

describe('ADR-007 §7 reload-logout', () => {
  beforeEach(() => clearCsrfProof());

  it('ADR-007 §7 reload-logout: after a reload, logout then sign-in proceeds when status answers the registered 503', async () => {
    const { calls, flag, client } = harness(registered503, () => json(answerBodyOf(PRINCIPAL, CSRF)), registered503);
    expect(await client.logout()).toBe('release-unavailable');
    expect(flag.value).toBe(false);
    const result = await client.login('teacher@example.test', 'pw');
    expect(result).toMatchObject({ ok: true, principal: null });
    expect(calls.map((call) => `${call.method} ${call.url}`)).toEqual([
      'GET /api/v1/auth/web-session/status',
      'POST /api/v1/auth/web-session/login',
      'GET /api/v1/auth/web-session/status',
    ]);
  });

  it.each([
    ['another registered code', () => json({ code: 'SESSION_STORE_UNAVAILABLE' }, 503)],
    ['no code', () => json({ message: 'down' }, 503)],
    ['an unparseable body', () => new Response('<html>', { status: 503 })],
    ['a lost response', () => { throw new Error('offline'); }],
  ])('ADR-007 §7 reload-logout: %s keeps the pending logout and refuses sign-in', async (_label, refusal) => {
    const { calls, flag, client } = harness(refusal, refusal);
    expect(await client.logout()).toBe('unconfirmed');
    expect(flag.value).toBe(true);
    expect(await client.login('teacher@example.test', 'pw')).toEqual({ ok: false, reason: 'offline' });
    expect(calls.every((call) => call.url.endsWith('/status'))).toBe(true);
  });

  it('ADR-007 §7 reload-logout: boot after a reload with the registered 503 is operations-not-enabled, once, without a loop', async () => {
    const { calls, client } = harness(registered503);
    const state: BffSessionState = await client.bootstrap();
    expect(state).toEqual({ kind: 'operations_not_enabled' });
    expect(noticeForState(state)).toBe('notEnabled');
    expect(calls).toHaveLength(1);
  });

  it('ADR-007 §7 reload-logout: sign-out copy names the not-enabled service in plain sentence case', () => {
    expect(BFF_COPY.signOutReleaseUnavailable).toBe('Sign-out will complete when this service is enabled');
  });
});
