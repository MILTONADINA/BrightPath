/**
 * ADR-005 decision 6 / feature 42 FR-008 and FR-016 (SC-004 "missing or stale
 * CSRF ... denied before any effect"), feature 56 FR-011 (replay policy).
 *
 * Another tab rotating the shared `__Host-bp_session` handle leaves this tab
 * holding a CSRF proof bound to the dead handle; the BFF refuses its next
 * unsafe request with a generic 403 FORBIDDEN. The shared client re-derives
 * the proof once from the session status and resends only as the request's
 * replay policy allows; it never weakens the check or blindly replays a write.
 */
import { describe, expect, it, vi } from 'vitest';
import {
  AxiosError,
  AxiosHeaders,
  type AxiosAdapter,
  type InternalAxiosRequestConfig,
} from 'axios';
import { createAuthenticatedApiClient } from './client';
import {
  captureReplayBinding,
  ReplayReconcileRequiredError,
  type GeneratedReplayPolicy,
  type ReplaySessionContext,
} from './replay-policy-guard';

const OLD = 'o'.repeat(43);
const NEW = 'n'.repeat(43);
const FORBIDDEN = {
  success: false,
  error: { code: 'FORBIDDEN', message: 'Web session request refused' },
};

function harness(opts: {
  server: () => string;
  rederive?: () => Promise<string | null>;
  forbiddenBody?: unknown;
  session?: ReplaySessionContext;
  mayReplay?: () => boolean;
}) {
  let held = OLD;
  const sent: InternalAxiosRequestConfig[] = [];
  const adapter: AxiosAdapter = async (config) => {
    const headers = AxiosHeaders.from(config.headers);
    sent.push({ ...config, headers });
    const unsafe = !['get', 'head'].includes(config.method ?? 'get');
    const ok = !unsafe || headers.get('x-bp-csrf') === opts.server();
    const response = {
      status: ok ? 200 : 403,
      statusText: '',
      headers: {},
      config,
      data: ok ? { success: true, data: { ok: true } } : (opts.forbiddenBody ?? FORBIDDEN),
    };
    if (!ok) throw new AxiosError('refused', 'ERR_BAD_REQUEST', config, null, response);
    return response;
  };
  const rederive = vi.fn(
    opts.rederive ??
      (async () => {
        held = opts.server();
        return held;
      }),
  );
  const client = createAuthenticatedApiClient({
    baseURL: '/api/v1',
    timeout: 1000,
    cookieSession: {
      getCsrfToken: () => held,
      refreshSession: async () => true,
      rederiveCsrfToken: rederive,
      mayReplay: opts.mayReplay,
    },
    getReplaySessionContext: () => opts.session,
  });
  client.defaults.adapter = adapter;
  return { client, sent, rederive, held: () => held };
}

const rotated = () => NEW;

describe('ADR-005 stale cross-tab CSRF proof recovery (shared client)', () => {
  it('FR-008 re-derives a stale proof once and refuses to replay a write without a generated policy', async () => {
    const h = harness({ server: rotated });
    const error = await h.client.post('/attendance', { a: 1 }).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ReplayReconcileRequiredError);
    expect(error).toMatchObject({ trigger: 'CSRF_REFRESH', reason: 'NO_GENERATED_POLICY' });
    expect(h.rederive).toHaveBeenCalledTimes(1);
    expect(h.sent).toHaveLength(1);
    expect(h.sent[0].headers.get('x-bp-csrf')).toBe(OLD);
    // The tab is no longer broken: its next write carries the fresh proof.
    const next = await h.client.post('/attendance', { a: 1 });
    expect(next.status).toBe(200);
    expect(h.sent[1].headers.get('x-bp-csrf')).toBe(NEW);
  });

  it('FR-011 resends once with the fresh proof when an AFTER_REFRESH policy and an unchanged binding allow it', async () => {
    const session = { principalId: 'u-1', scope: 't-1/s-1', sessionGeneration: 3 };
    const h = harness({ server: rotated, session });
    const replayPolicy: GeneratedReplayPolicy = {
      policy: 'AFTER_REFRESH',
      catalogueOperationId: 'attendance.mark',
      intentId: 'intent-1',
    };
    const body = { a: 1 };
    const headers = { 'Idempotency-Key': 'idem-key-0001' };
    const response = await h.client.post('/attendance', body, {
      headers,
      replayPolicy,
      __replayBinding: captureReplayBinding(replayPolicy, session, 'idem-key-0001', body),
    });
    expect(response.status).toBe(200);
    expect(h.sent).toHaveLength(2);
    expect(h.sent[1].headers.get('x-bp-csrf')).toBe(NEW);
  });

  it('FR-011 a policy that does not allow a refresh resend reconciles instead', async () => {
    const session = { principalId: 'u-1', scope: 't-1/s-1', sessionGeneration: 3 };
    const h = harness({ server: rotated, session });
    const replayPolicy: GeneratedReplayPolicy = {
      policy: 'NEVER',
      catalogueOperationId: 'attendance.mark',
      intentId: 'intent-1',
    };
    const error = await h.client
      .post('/attendance', {}, {
        headers: { 'Idempotency-Key': 'idem-key-0001' },
        replayPolicy,
        __replayBinding: captureReplayBinding(replayPolicy, session, 'idem-key-0001', {}),
      })
      .catch((e: unknown) => e);
    expect(error).toMatchObject({ trigger: 'CSRF_REFRESH', reason: 'POLICY_FORBIDS_TRIGGER' });
    expect(h.sent).toHaveLength(1);
  });

  it('FR-008 an unchanged proof after re-derivation is not a stale proof: the 403 surfaces as is', async () => {
    const h = harness({ server: () => 'x'.repeat(43), rederive: async () => OLD });
    const error = await h.client.post('/attendance', {}).catch((e: unknown) => e);
    expect(error).toMatchObject({ response: { status: 403 } });
    expect(h.rederive).toHaveBeenCalledTimes(1);
    expect(h.sent).toHaveLength(1);
  });

  it('FR-008 a failed or empty status read keeps the original refusal', async () => {
    for (const rederive of [async () => null, async () => Promise.reject(new Error('down'))]) {
      const h = harness({ server: rotated, rederive });
      const error = await h.client.post('/attendance', {}).catch((e: unknown) => e);
      expect(error).toMatchObject({ response: { status: 403 } });
      expect(h.sent).toHaveLength(1);
    }
  });

  it('FR-008 a structured 403 (a domain or MFA code) never re-derives the proof', async () => {
    for (const code of ['RESEARCH.AUTHORITY.MISSING', 'AUTH.AUTHORITY.REVOKED']) {
      const h = harness({ server: rotated, forbiddenBody: { success: false, error: { code } } });
      const error = await h.client.post('/attendance', {}).catch((e: unknown) => e);
      expect(error).toMatchObject({ response: { status: 403 } });
      expect(h.rederive).not.toHaveBeenCalled();
    }
  });

  it('FR-008 the proof is re-derived at most once per request (no refusal loop)', async () => {
    const session = { principalId: 'u-1', scope: 't-1/s-1', sessionGeneration: 3 };
    let n = 0;
    // The server rotates again on every request, so every proof is stale.
    const h = harness({ server: () => `${n++}`.padEnd(43, 'z'), session });
    const replayPolicy: GeneratedReplayPolicy = {
      policy: 'AFTER_REFRESH',
      catalogueOperationId: 'attendance.mark',
      intentId: 'intent-1',
    };
    const error = await h.client
      .post('/attendance', {}, {
        headers: { 'Idempotency-Key': 'idem-key-0001' },
        replayPolicy,
        __replayBinding: captureReplayBinding(replayPolicy, session, 'idem-key-0001', {}),
      })
      .catch((e: unknown) => e);
    expect(error).toMatchObject({ response: { status: 403 } });
    expect(h.rederive).toHaveBeenCalledTimes(1);
    expect(h.sent).toHaveLength(2);
  });
});

describe('ADR-005 a re-derived proof never carries a request across principals', () => {
  it('mayReplay false: the original 403 stands and the request is not resent', async () => {
    const session = { principalId: 'u-1', scope: 't-1/s-1', sessionGeneration: 3 };
    const h = harness({ server: rotated, session, mayReplay: () => false });
    const replayPolicy: GeneratedReplayPolicy = {
      policy: 'AFTER_REFRESH',
      catalogueOperationId: 'attendance.mark',
      intentId: 'intent-1',
    };
    const body = { a: 1 };
    const error = await h.client
      .post('/attendance', body, {
        headers: { 'Idempotency-Key': 'idem-key-0001' },
        replayPolicy,
        __replayBinding: captureReplayBinding(replayPolicy, session, 'idem-key-0001', body),
      })
      .catch((e: unknown) => e);
    expect(error).toMatchObject({ response: { status: 403 } });
    expect(h.sent).toHaveLength(1);
  });
});
