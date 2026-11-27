/**
 * BPB-API-REPLAY FR-011 / US-56.5 — the shared portal transport resends after a
 * 401 refresh or a timeout only for safe methods, or per an explicit generated
 * replay policy with an unchanged binding; otherwise it fails closed with
 * RECONCILE_BEFORE_RETRY so the caller queries the original intent.
 */
import { describe, expect, it, vi } from 'vitest';
import {
  AxiosError,
  type AxiosResponse,
  type InternalAxiosRequestConfig,
} from 'axios';
import {
  captureReplayBinding,
  createAuthenticatedApiClient,
  decideClientReplay,
  replayBodyDigest,
  ReplayReconcileRequiredError,
  type GeneratedReplayPolicy,
  type ReplaySessionContext,
} from '@brightpath/shared/api';

const policy = (p: GeneratedReplayPolicy['policy']): GeneratedReplayPolicy => ({
  policy: p,
  catalogueOperationId: 'TEST.CREATE',
  intentId: '33333333-3333-4333-8333-333333333333',
});
const session: ReplaySessionContext = {
  principalId: 'actor-1',
  scope: 'tenant-1/school-1',
  sessionGeneration: 7,
};
const body = { intent_id: '33333333-3333-4333-8333-333333333333', name: 'x' };

describe('decideClientReplay (FR-011)', () => {
  const bound = captureReplayBinding(policy('AFTER_REFRESH'), session, 'key-1', body);

  it('resends a safe method without any policy', () => {
    for (const method of ['get', 'HEAD', 'options']) {
      expect(
        decideClientReplay({
          trigger: 'HTTP_401',
          method,
          policy: undefined,
          original: null,
          current: null,
          cause: null,
        }).action,
      ).toBe('REPLAY');
    }
  });

  it('fails closed for a non-safe method with no generated policy', () => {
    const d = decideClientReplay({
      trigger: 'HTTP_401',
      method: 'post',
      policy: undefined,
      original: null,
      current: null,
      cause: null,
    });
    expect(d.action).toBe('RECONCILE');
    if (d.action === 'RECONCILE') {
      expect(d.error.code).toBe('RECONCILE_BEFORE_RETRY');
      expect(d.error.reason).toBe('NO_GENERATED_POLICY');
    }
  });

  it('replays only when the policy allows the trigger and the binding is unchanged', () => {
    const ok = decideClientReplay({
      trigger: 'HTTP_401',
      method: 'post',
      policy: policy('AFTER_REFRESH'),
      original: bound,
      current: bound,
      cause: null,
    });
    expect(ok.action).toBe('REPLAY');
    for (const [trigger, p] of [
      ['TIMEOUT', 'AFTER_REFRESH'],
      ['HTTP_401', 'AFTER_DELAY'],
      ['HTTP_401', 'NEVER'],
      ['TIMEOUT', 'RECONCILE_BEFORE_RETRY'],
    ] as const) {
      const d = decideClientReplay({
        trigger,
        method: 'post',
        policy: policy(p),
        original: bound,
        current: bound,
        cause: null,
      });
      expect(d.action).toBe('RECONCILE');
    }
  });

  it('refuses when any binding field changed', () => {
    const fields = {
      principal: 'actor-2',
      scope: 'tenant-1/school-2',
      bodyDigest: 'changed',
      operation: 'OTHER.OP',
      intentId: 'other-intent',
      idempotencyKey: 'key-2',
      sessionGeneration: '8',
    };
    for (const [k, v] of Object.entries(fields)) {
      const d = decideClientReplay({
        trigger: 'HTTP_401',
        method: 'post',
        policy: policy('AFTER_REFRESH'),
        original: bound,
        current: bound ? { ...bound, [k]: v } : null,
        cause: null,
      });
      expect(d.action).toBe('RECONCILE');
      if (d.action === 'RECONCILE') expect(d.error.reason).toBe('BINDING_CHANGED');
    }
  });

  it('digests the object before send and the serialized body at replay identically', () => {
    expect(replayBodyDigest(body)).toBe(
      replayBodyDigest(JSON.stringify({ name: 'x', intent_id: body.intent_id })),
    );
    expect(replayBodyDigest(body)).not.toBe(replayBodyDigest({ ...body, name: 'y' }));
  });
});

type Reply = (config: InternalAxiosRequestConfig) => Promise<AxiosResponse>;

function transport(replies: Reply[], ctx: () => ReplaySessionContext | null = () => null) {
  const sent: InternalAxiosRequestConfig[] = [];
  const refreshAccessToken = vi.fn(async () => 'fresh-token');
  const sleep = vi.fn(async () => undefined);
  const client = createAuthenticatedApiClient({
    baseURL: 'http://api.test',
    timeout: 1000,
    getAccessToken: async () => 'token',
    refreshAccessToken,
    getReplaySessionContext: ctx,
    sleep,
  });
  client.defaults.adapter = async (config) => {
    sent.push(config);
    const reply = replies[sent.length - 1];
    if (!reply) throw new Error('unexpected extra send');
    return reply(config);
  };
  return { client, sent, refreshAccessToken, sleep };
}

const ok: Reply = async (config) => ({
  data: { success: true, data: { id: 'r1' } },
  status: 200,
  statusText: 'OK',
  headers: {},
  config,
});
const unauthorized: Reply = async (config) => {
  throw new AxiosError('401', 'ERR_BAD_REQUEST', config, null, {
    data: {},
    status: 401,
    statusText: 'Unauthorized',
    headers: {},
    config,
  });
};
const timedOut: Reply = async (config) => {
  throw new AxiosError('timeout of 1000ms exceeded', 'ECONNABORTED', config);
};

describe('createAuthenticatedApiClient replay (US-56.5)', () => {
  it('a 401 on an effectful call with no generated policy refreshes but never resends', async () => {
    const t = transport([unauthorized, ok]);
    const err = await t.client
      .post('/x', body, { headers: { 'Idempotency-Key': 'key-1' } })
      .catch((e: unknown) => e);
    expect(err).toBeInstanceOf(ReplayReconcileRequiredError);
    expect((err as ReplayReconcileRequiredError).code).toBe('RECONCILE_BEFORE_RETRY');
    expect(t.refreshAccessToken).toHaveBeenCalledTimes(1);
    expect(t.sent).toHaveLength(1);
  });

  it('a 401 on a GET still refreshes and replays', async () => {
    // FR-011: the browser replay carries the cookie session, not a bearer.
    const sent: InternalAxiosRequestConfig[] = [];
    const refreshSession = vi.fn(async () => true);
    const client = createAuthenticatedApiClient({
      baseURL: 'http://api.test',
      timeout: 1000,
      cookieSession: {
        getCsrfToken: async () => null,
        refreshSession,
      },
    });
    client.defaults.adapter = async (config) => {
      sent.push(config);
      const reply = [unauthorized, ok][sent.length - 1];
      return reply(config);
    };
    const res = await client.get('/x');
    expect(res.data).toEqual({ id: 'r1' });
    expect(refreshSession).toHaveBeenCalledTimes(1);
    expect(sent).toHaveLength(2);
    expect(sent[1].headers.Authorization).toBeUndefined();
  });

  it('a timeout on an effectful call is never resent and asks the caller to reconcile', async () => {
    const t = transport([timedOut, ok]);
    const err = await t.client.post('/x', body).catch((e: unknown) => e);
    expect(err).toBeInstanceOf(ReplayReconcileRequiredError);
    expect(t.sleep).not.toHaveBeenCalled();
    expect(t.sent).toHaveLength(1);
  });

  it('a timeout on a GET keeps the cold-start retry', async () => {
    const t = transport([timedOut, ok]);
    await t.client.get('/x');
    expect(t.sleep).toHaveBeenCalledTimes(1);
    expect(t.sent).toHaveLength(2);
  });

  it('an AFTER_REFRESH policy with an unchanged binding replays once under the same key', async () => {
    const t = transport([unauthorized, ok], () => session);
    const res = await t.client.post('/x', body, {
      headers: { 'Idempotency-Key': 'key-1' },
      replayPolicy: policy('AFTER_REFRESH'),
    });
    expect(res.data).toEqual({ id: 'r1' });
    expect(t.sent).toHaveLength(2);
    expect(t.sent[1].headers.get?.('Idempotency-Key') ?? t.sent[1].headers['Idempotency-Key']).toBe('key-1');
  });

  it('an AFTER_REFRESH policy refuses when the session generation changed across the refresh', async () => {
    let generation = 7;
    const t = transport([unauthorized, ok], () => ({ ...session, sessionGeneration: generation }));
    t.refreshAccessToken.mockImplementation(async () => {
      generation = 8;
      return 'fresh-token';
    });
    const err = await t.client
      .post('/x', body, {
        headers: { 'Idempotency-Key': 'key-1' },
        replayPolicy: policy('AFTER_REFRESH'),
      })
      .catch((e: unknown) => e);
    expect((err as ReplayReconcileRequiredError).reason).toBe('BINDING_CHANGED');
    expect(t.sent).toHaveLength(1);
  });

  it('an AFTER_REFRESH policy without an Idempotency-Key cannot bind and fails closed', async () => {
    const t = transport([unauthorized, ok], () => session);
    const err = await t.client
      .post('/x', body, { replayPolicy: policy('AFTER_REFRESH') })
      .catch((e: unknown) => e);
    expect((err as ReplayReconcileRequiredError).reason).toBe('BINDING_UNAVAILABLE');
    expect(t.sent).toHaveLength(1);
  });
});
