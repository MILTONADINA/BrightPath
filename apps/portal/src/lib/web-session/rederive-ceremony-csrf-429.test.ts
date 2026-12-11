/**
 * INV-SEC-197 after a ceremony: the step-up or MFA verification already stood and rotated the
 * session handle, so the status re-read that re-derives its CSRF proof (rederiveCeremonyCsrf,
 * bff-elevation.ts and bff-ceremonies-client.ts) treats a 429 as "retry within bounds", never as
 * a failed ceremony. A 401 is still an answer and is not retried.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { rederiveCeremonyCsrf } from './bff-session-http';
import { getCsrfProof, setCsrfProof } from './csrf-proof';
import { isStatusUrl, statusBodyOf } from '@/lib/web-session/bff-preprincipal-wire.fixture';
import { STATUS_THROTTLE_RETRIES } from './status-throttle-retry';

const A = '20000000-0000-4000-8000-00000000000a';
const principal = { userId: A, tenantId: null, role: 'school_admin', mustChangePassword: false };
const PROOF = 'c'.repeat(43);
const respond = (status: number, json: unknown = null, headers: Record<string, string> = {}) =>
  ({ status, headers: new Headers(headers), json: async () => json }) as Response;

/** Status reads answer `answers` in order; once empty, `rest`. */
function statusWire(answers: number[], rest = 200, retryAfter?: string) {
  const queue = [...answers];
  const fetch = vi.fn(async (url: string, _init?: RequestInit) => {
    if (!isStatusUrl(url)) return respond(404);
    const status = queue.shift() ?? rest;
    if (status === 200) return respond(200, statusBodyOf(principal, PROOF));
    return respond(status, null, retryAfter === undefined ? {} : { 'Retry-After': retryAfter });
  });
  return { fetch, reads: () => fetch.mock.calls.length };
}

async function timed<T>(work: () => Promise<T>): Promise<{ value: T; waited: number }> {
  const start = Date.now();
  const running = work();
  await vi.runAllTimersAsync();
  return { value: await running, waited: Date.now() - start };
}

describe('INV-SEC-197: the CSRF re-read after a ceremony survives a throttled status read', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    setCsrfProof('a'.repeat(43));
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('a 429 followed by a 200 completes the ceremony and adopts the rotated proof', async () => {
    const { fetch, reads } = statusWire([429]);
    const { value } = await timed(() => rederiveCeremonyCsrf(fetch));
    expect(value).toBeNull();
    expect(getCsrfProof()).toBe(PROOF);
    expect(reads()).toBe(2);
  });

  it('waits at least the stated Retry-After before the next read', async () => {
    const { fetch } = statusWire([429], 200, '2');
    const { value, waited } = await timed(() => rederiveCeremonyCsrf(fetch));
    expect(value).toBeNull();
    expect(waited).toBeGreaterThanOrEqual(2000);
  });

  it('stops after the bounded retries and reports the 429, with no proof kept', async () => {
    const { fetch, reads } = statusWire([], 429);
    const { value } = await timed(() => rederiveCeremonyCsrf(fetch));
    expect(value?.status).toBe(429);
    expect(reads()).toBe(1 + STATUS_THROTTLE_RETRIES);
    expect(getCsrfProof()).toBeNull();
  });

  it('a 401 is an answer: it is returned at once and never retried', async () => {
    const { fetch, reads } = statusWire([401]);
    const { value } = await timed(() => rederiveCeremonyCsrf(fetch));
    expect(value?.status).toBe(401);
    expect(reads()).toBe(1);
  });
});
