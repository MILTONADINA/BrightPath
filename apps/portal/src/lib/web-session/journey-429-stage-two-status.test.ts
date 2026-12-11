/**
 * INV-SEC-197 (journey diagnosis, Dec 11): the sign-in and refresh POSTs skip or pass
 * the per-route limiter, then the ADR-007 §7 stage-two status read can be throttled
 * (429). A 429 on that read is never a session verdict: the portal retries it with
 * bounded, jittered backoff honouring Retry-After, then shows a visible busy state.
 * Only a 401 (or another explicit session answer) signs the user out.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createBffSessionClient } from './bff-session-client';
import { getCsrfProof } from './csrf-proof';
import {
  answerBodyOf,
  isStatusUrl,
  statusBodyOf,
} from '@/lib/web-session/bff-preprincipal-wire.fixture';

const A = '20000000-0000-4000-8000-00000000000a';
const principal = { userId: A, tenantId: null, role: 'school_admin', mustChangePassword: false };
const respond = (status: number, json: unknown = null, headers: Record<string, string> = {}) =>
  ({ status, headers: new Headers(headers), json: async () => json }) as Response;

/** `statusAnswers` are consumed in order; once empty, `rest` answers every status read. */
function wire(statusAnswers: number[], rest = 200, retryAfter?: string) {
  const answers = [...statusAnswers];
  let csrf = 'a';
  const fetch = vi.fn(async (url: string, _init?: RequestInit) => {
    if (url.endsWith('/login'))
      return respond(200, answerBodyOf(principal, (csrf = 'a').repeat(43)));
    if (url.endsWith('/refresh'))
      return respond(200, answerBodyOf(principal, (csrf = 'b').repeat(43)));
    if (isStatusUrl(url)) {
      const status = answers.shift() ?? rest;
      if (status === 200) return respond(200, statusBodyOf(principal, csrf.repeat(43)));
      return respond(status, null, retryAfter === undefined ? {} : { 'Retry-After': retryAfter });
    }
    return respond(404);
  });
  const purge = vi.fn(async () => undefined);
  const client = createBffSessionClient({
    fetch,
    purge,
    pendingLogout: { get: () => false, set: () => undefined },
  });
  const calls = (path: string) =>
    fetch.mock.calls.filter(([url]) => String(url).endsWith(path)).length;
  return { client, purge, calls };
}

/** Runs `work` while the backoff timers fire, and reports how much (fake) time passed. */
async function timed<T>(work: () => Promise<T>): Promise<{ value: T; waited: number }> {
  const start = Date.now();
  const running = work();
  await vi.runAllTimersAsync();
  return { value: await running, waited: Date.now() - start };
}

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
});

describe('INV-SEC-197: a throttled session status read never ends or refuses a session', () => {
  it('sign-in: a 429 on the status read after login is retried and the sign-in stands', async () => {
    const { client, calls } = wire([429]);
    const { value } = await timed(() => client.login('admin@school.test', 'pw'));
    expect(value).toMatchObject({ ok: true });
    expect(calls('/login')).toBe(1);
    expect(calls('/status')).toBe(2);
    expect(client.getState().kind).toBe('authenticated');
  });

  it('sign-in: a status read that stays 429 is busy after bounded retries, never a refusal', async () => {
    const { client, calls } = wire([], 429);
    const { value } = await timed(() => client.login('admin@school.test', 'pw'));
    expect(value).toEqual({ ok: false, reason: 'busy' });
    expect(calls('/login')).toBe(1);
    expect(calls('/status')).toBe(4);
  });

  it('honours Retry-After: no retry sooner than the stated wait', async () => {
    const { client, calls } = wire([429], 200, '1');
    const { value, waited } = await timed(() => client.login('admin@school.test', 'pw'));
    expect(value).toMatchObject({ ok: true });
    expect(calls('/status')).toBe(2);
    expect(waited).toBeGreaterThanOrEqual(1000);
  });

  it('a Retry-After longer than the inline cap is not cut short: busy without a retry', async () => {
    const { client, calls } = wire([], 429, '30');
    const { value } = await timed(() => client.login('admin@school.test', 'pw'));
    expect(value).toEqual({ ok: false, reason: 'busy' });
    expect(calls('/status')).toBe(1);
  });

  it('refresh: a busy status read keeps the session and adopts the rotated proof', async () => {
    const { client, purge } = wire([200], 429);
    await timed(() => client.login('admin@school.test', 'pw'));
    expect(getCsrfProof()).toBe('a'.repeat(43));
    const { value } = await timed(() => client.refresh());
    expect(value).toBe('throttled');
    expect(getCsrfProof()).toBe('b'.repeat(43));
    expect(client.getState().kind).toBe('authenticated');
    expect(purge).not.toHaveBeenCalled();
  });

  it('signed in: a status read that stays 429 shows busy, keeps the session, and recovers', async () => {
    const { client, purge } = wire([200, 429, 429, 429, 429]);
    await timed(() => client.login('admin@school.test', 'pw'));
    const proof = getCsrfProof();
    const { value } = await timed(() => client.status());
    expect(value).toEqual({ kind: 'unavailable', reason: 'busy' });
    expect(purge).not.toHaveBeenCalled();
    expect(getCsrfProof()).toBe(proof);
    const { value: next } = await timed(() => client.status());
    expect(next.kind).toBe('authenticated');
  });

  it('signed in: a 401 on the status read still signs the user out', async () => {
    const { client, purge } = wire([200, 401]);
    await timed(() => client.login('admin@school.test', 'pw'));
    const { value } = await timed(() => client.status());
    expect(value).toEqual({ kind: 'reauth_required' });
    expect(purge).toHaveBeenCalledWith('reauth', A);
  });
});
