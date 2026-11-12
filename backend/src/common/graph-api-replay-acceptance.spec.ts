/**
 * BPB-API-REPLAY D5 acceptance (feature 56; US-56.1, US-56.3, FR-004, FR-008).
 *
 * Every case drives the REAL intent primitive (runApiReplayIntent) and the REAL
 * retention reaper (reapApiReplayIdentities / assertCleanupCutoff) through the
 * transactional store double in graph-api-replay-store-helper.ts: one durable
 * database, several serverless instances, all-or-nothing commits, a blocking
 * unique key, the unique(tenant_id, intent_id) backstop and injectable process
 * death before and after commit.
 */
import { DomainException } from './errors/domain.exception';
import { ErrorCode } from './errors/error-codes';
import {
  type ApiReplayIntentBinding,
  runApiReplayIntent,
} from './api-replay/api-replay-intent-transaction.helper';
import {
  type ApiReplayPolicyInput,
  resolveApiReplayPolicy,
} from './api-replay/api-replay-policy.decorator';
import {
  assertCleanupCutoff,
  reapApiReplayIdentities,
} from './api-replay/api-replay-retention.helper';
import {
  API_REPLAY_RETENTION_ENV,
  API_REPLAY_WINDOW_ENV,
  API_REPLAY_WINDOW_FLOOR_MS,
  loadApiReplayConfig,
  retainUntilFor,
} from './api-replay/api-replay-window.config';
import { mapPossibleEffectTimeout } from './api-replay/api-replay-timeout.helper';
import {
  clientRetryVerdict,
  defaultClientPolicy,
  externalEffectBoundary,
  REPLAY_SEMANTICS,
  type ClientReplayBinding,
  type ReplaySemantic,
} from './graph-api-replay-policy-helper';
import {
  ProcessKilledError,
  recordedEffect,
  ReplayInstance,
  ReplayPostgresDouble,
} from './graph-api-replay-store-helper';

const H = 3_600_000;
const TENANT_A = '11111111-1111-4111-8111-111111111111';
const TENANT_B = '44444444-4444-4444-8444-444444444444';
const SCHOOL = '22222222-2222-4222-8222-222222222222';

/** The admitted configuration, read through the named loader (no constant). */
const CFG = loadApiReplayConfig({
  [API_REPLAY_WINDOW_ENV]: String(API_REPLAY_WINDOW_FLOOR_MS),
  [API_REPLAY_RETENTION_ENV]: String(36 * H),
});

function rng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
}

function uuidFor(n: number): string {
  const hex = n.toString(16).padStart(12, '0').slice(-12);
  return `33333333-3333-4333-8333-${hex}`;
}

function policyFor(
  semantic: ReplaySemantic,
  extra: Partial<ApiReplayPolicyInput> = {},
) {
  return resolveApiReplayPolicy({
    catalogueOperationId: `TEST.${semantic}`,
    semantic,
    schoolScoped: true,
    digestVersion: 1,
    ...extra,
  });
}

function bindingFor(
  tenantId: string,
  idempotencyKey: string,
  intentId: string,
  semanticDigest: string,
  baseVersions: Record<string, string | number> = {},
): ApiReplayIntentBinding {
  return {
    tenantId,
    organizationId: SCHOOL,
    intentId,
    idempotencyKey,
    semanticDigest,
    baseVersions,
  };
}

/** Runs one request on `instance` with the real primitive. */
function send(
  db: ReplayPostgresDouble,
  instance: ReplayInstance,
  semantic: ReplaySemantic,
  binding: ApiReplayIntentBinding,
  payload: string,
  cfg = CFG,
  before?: () => void,
) {
  return runApiReplayIntent(
    instance as never,
    cfg,
    policyFor(semantic),
    binding,
    recordedEffect(
      binding.tenantId,
      binding.organizationId,
      binding.intentId,
      payload,
      before,
    ),
    db.now(),
  );
}

const codeOf = (err: unknown) => (err as DomainException).code;

describe('BPB-API-REPLAY acceptance', () => {
  it('BP-BLUEPRINT-0391-AC-001 1000 seeded same-key races yield one effect and typed conflicts for differing payloads', async () => {
    const r = rng(56);
    for (let i = 0; i < 1000; i++) {
      const db = new ReplayPostgresDouble();
      const instances = [db.instance('a'), db.instance('b'), db.instance('c')];
      const key = `race-${i}`;
      const n = 2 + Math.floor(r() * 5);
      const requests = Array.from({ length: n }, (_, j) => {
        const digest = j > 0 && r() < 0.3 ? 'other' : 'same';
        const intent = digest === 'same' ? uuidFor(i) : uuidFor(10_000 + i);
        const instance = instances[Math.floor(r() * instances.length)];
        return {
          digest,
          run: send(
            db,
            instance,
            'CREATE',
            bindingFor(TENANT_A, key, intent, digest),
            `payload:${digest}`,
          ),
        };
      });
      const outcomes = await Promise.allSettled(requests.map((q) => q.run));

      // Exactly one effect and one audit fact, whoever wins the reservation.
      expect(db.effects).toHaveLength(1);
      expect(db.auditFacts).toHaveLength(1);
      const winnerPayload = db.effects[0].payload;
      const winnerDigest = winnerPayload.replace('payload:', '');
      let executed = 0;
      outcomes.forEach((outcome, j) => {
        if (requests[j].digest === winnerDigest) {
          // Every identical request observes the one durable result.
          expect(outcome.status).toBe('fulfilled');
          const value = (
            outcome as PromiseFulfilledResult<{
              replayed: boolean;
              body: { payload: string };
            }>
          ).value;
          expect(value.body.payload).toBe(winnerPayload);
          if (!value.replayed) executed += 1;
        } else {
          // A differing payload under the key: typed conflict, no effect.
          expect(outcome.status).toBe('rejected');
          expect(codeOf((outcome as PromiseRejectedResult).reason)).toBe(
            ErrorCode.IDEMPOTENCY_KEY_CONFLICT,
          );
        }
      });
      expect(executed).toBe(1);
      expect(db.rows.size).toBe(1);

      // Another tenant using the same key string sees nothing of the first.
      const other = await send(
        db,
        instances[0],
        'CREATE',
        bindingFor(TENANT_B, key, uuidFor(i), 'same'),
        'payload:tenant-b',
      );
      expect(other).toEqual({
        replayed: false,
        body: {
          effectId: `${TENANT_B}:${uuidFor(i)}`,
          payload: 'payload:tenant-b',
        },
      });
    }
  });

  it('BP-BLUEPRINT-0391-FRESH002-AC-001 kill before commit leaves no partial state and kill after commit returns the original result', async () => {
    const intent = uuidFor(1);
    const binding = bindingFor(TENANT_A, 'k-kill', intent, 'd');

    // Kill before commit: no business, audit or idempotency state survives.
    const before = new ReplayPostgresDouble();
    const a = before.instance('a');
    const b = before.instance('b');
    a.killNext('before-commit');
    await expect(
      send(before, a, 'CREATE', binding, 'first'),
    ).rejects.toBeInstanceOf(ProcessKilledError);
    expect(before.rows.size).toBe(0);
    expect(before.effects).toHaveLength(0);
    expect(before.auditFacts).toHaveLength(0);
    // The retry on another instance is a clean first execution.
    await expect(send(before, b, 'CREATE', binding, 'first')).resolves.toEqual({
      replayed: false,
      body: { effectId: `${TENANT_A}:${intent}`, payload: 'first' },
    });
    expect(before.effects).toHaveLength(1);
    expect(before.auditFacts).toHaveLength(1);

    // Kill after commit and before the response: durable completion.
    const after = new ReplayPostgresDouble();
    const one = after.instance('one');
    const two = after.instance('two');
    one.killNext('after-commit');
    await expect(
      send(after, one, 'CREATE', binding, 'original'),
    ).rejects.toBeInstanceOf(ProcessKilledError);
    const row = after.rows.get(`api-replay:v1:${TENANT_A}:k-kill`);
    expect(row?.state).toBe('COMPLETED');
    expect(row?.response).toEqual({
      __apiReplay: 1,
      body: { effectId: `${TENANT_A}:${intent}`, payload: 'original' },
    });
    // The retry on a second instance returns the sole existing result.
    const retry = await send(after, two, 'CREATE', binding, 'retry-payload');
    expect(retry).toEqual({
      replayed: true,
      body: { effectId: `${TENANT_A}:${intent}`, payload: 'original' },
    });
    expect(after.effects).toHaveLength(1);
    expect(after.auditFacts).toHaveLength(1);

    // The completion record is persisted before any response is released.
    const order = new ReplayPostgresDouble();
    const result = await send(
      order,
      order.instance('x'),
      'CREATE',
      bindingFor(TENANT_A, 'k-order', uuidFor(2), 'd'),
      'p',
    );
    order.log.push('response');
    expect(result.replayed).toBe(false);
    expect(order.log).toEqual([
      `commit:api-replay:v1:${TENANT_A}:k-order:COMPLETED`,
      'response',
    ]);
  });

  it('BP-BLUEPRINT-0391-FRESH002-AC-002 lost response then revocation admits only authenticated reconciliation and never a replacement initiation', async () => {
    const db = new ReplayPostgresDouble();
    const first = db.instance('first');
    const second = db.instance('second');
    let actorActive = true;
    const providerCalls: string[] = [];
    const boundary = () => {
      const verdict = externalEffectBoundary({
        mode: 'INITIATE',
        headroomReserved: true,
        auditFactDurable: true,
        actorActive,
        profileEnabled: true,
        reconcileAuthorized: false,
        intentReserved: true,
      });
      if (!verdict.allow) {
        throw new DomainException(
          ErrorCode.IDEMPOTENCY_EFFECT_DENIED,
          'The actor is no longer authorized for this effect',
        );
      }
      providerCalls.push('send');
    };
    const intent = uuidFor(3);
    const binding = bindingFor(TENANT_A, 'k-email', intent, 'email-d');

    // The provider call possibly succeeded, then the response was lost.
    first.killNext('after-commit');
    await expect(
      send(db, first, 'PROVIDER_EFFECT', binding, 'email', CFG, boundary),
    ).rejects.toBeInstanceOf(ProcessKilledError);
    expect(providerCalls).toEqual(['send']);

    // Revocation after the lost response.
    actorActive = false;
    const retry = await send(
      db,
      second,
      'PROVIDER_EFFECT',
      binding,
      'email',
      CFG,
      boundary,
    ).catch((e: unknown) => e);
    // A provider effect is reconciled, never re-initiated: the retry receives
    // the reconciliation identity of the ORIGINAL intent.
    expect(codeOf(retry)).toBe(ErrorCode.IDEMPOTENCY_EFFECT_INDETERMINATE);
    expect((retry as DomainException).details).toMatchObject({
      reconciliation_identity: { intent_id: intent },
      client_replay_policy: 'RECONCILE_BEFORE_RETRY',
    });
    expect(providerCalls).toEqual(['send']);
    expect(db.effects).toHaveLength(1);
    expect(db.auditFacts).toHaveLength(1);

    // Only a narrowly authorized, authenticated reconciliation is admitted.
    const reconcile = (reconcileAuthorized: boolean) =>
      externalEffectBoundary({
        mode: 'RECONCILE',
        headroomReserved: true,
        auditFactDurable: true,
        actorActive,
        profileEnabled: true,
        reconcileAuthorized,
        intentReserved: db.rows.has(`api-replay:v1:${TENANT_A}:k-email`),
      });
    expect(reconcile(true)).toEqual({ allow: true, action: 'RECONCILE' });
    expect(reconcile(false)).toMatchObject({ allow: false });

    // A replacement initiation (fresh intent) by the revoked actor is denied
    // at the boundary and rolls back without any trace or provider call.
    const replacement = await send(
      db,
      second,
      'PROVIDER_EFFECT',
      bindingFor(TENANT_A, 'k-email-2', uuidFor(4), 'email-d'),
      'email',
      CFG,
      boundary,
    ).catch((e: unknown) => e);
    expect(codeOf(replacement)).toBe(ErrorCode.IDEMPOTENCY_EFFECT_DENIED);
    expect(db.rows.has(`api-replay:v1:${TENANT_A}:k-email-2`)).toBe(false);
    expect(providerCalls).toEqual(['send']);
    expect(db.effects).toHaveLength(1);
  });

  it('BP-BLUEPRINT-0391-FRESH002-AC-003 retention and restore are measured against the admitted replay window configuration', async () => {
    // No duration is invented: an unadmitted configuration refuses both the
    // reservation and every cleanup.
    const unadmitted = loadApiReplayConfig({});
    expect(unadmitted.refusal).toBe('RETENTION_NOT_CONFIGURED');
    const blocked = new ReplayPostgresDouble();
    const err = await send(
      blocked,
      blocked.instance('a'),
      'CREATE',
      bindingFor(TENANT_A, 'k-none', uuidFor(5), 'd'),
      'p',
      unadmitted,
    ).catch((e: unknown) => e);
    expect(codeOf(err)).toBe(ErrorCode.IDEMPOTENCY_WINDOW_NOT_CONFIGURED);
    expect(blocked.rows.size).toBe(0);
    await expect(
      reapApiReplayIdentities(blocked.instance('reaper'), unadmitted),
    ).rejects.toBeInstanceOf(DomainException);

    // Cleanup at or before the window boundary is refused.
    const windowMs = CFG.maxReplayWindowMs as number;
    expect(() => assertCleanupCutoff(CFG, windowMs)).toThrow(DomainException);
    expect(() => assertCleanupCutoff(CFG, windowMs - 1)).toThrow(
      DomainException,
    );
    expect(() => assertCleanupCutoff(CFG, windowMs + 1)).not.toThrow();

    const db = new ReplayPostgresDouble();
    const app = db.instance('app');
    const reaper = db.instance('reaper');
    const binding = bindingFor(TENANT_A, 'k-old', uuidFor(6), 'd');
    const createdAt = db.now();
    await send(db, app, 'CREATE', binding, 'original');
    const key = `api-replay:v1:${TENANT_A}:k-old`;
    // retain_until is measured from the admitted retention, beyond the window.
    expect(db.rows.get(key)?.retain_until).toEqual(
      retainUntilFor(CFG, createdAt),
    );
    expect(
      db.rows.get(key)!.retain_until!.getTime() - createdAt.getTime(),
    ).toBe(36 * H);

    // At the window boundary and up to retain_until the reaper keeps it.
    db.advance(windowMs);
    await expect(reapApiReplayIdentities(reaper, CFG)).resolves.toBe(0);
    db.advance(36 * H - windowMs);
    await expect(reapApiReplayIdentities(reaper, CFG)).resolves.toBe(0);
    expect(db.rows.has(key)).toBe(true);
    // While retained, a replay restores the original result.
    await expect(send(db, app, 'CREATE', binding, 'again')).resolves.toEqual({
      replayed: true,
      body: { effectId: `${TENANT_A}:${uuidFor(6)}`, payload: 'original' },
    });

    // Strictly past retain_until the permitted cleanup removes the identity.
    db.advance(1);
    await expect(reapApiReplayIdentities(reaper, CFG)).resolves.toBe(1);
    expect(db.rows.has(key)).toBe(false);

    // An old request replayed after permitted cleanup cannot silently create
    // a new effect: the per-table unique(tenant_id, intent_id) backstop.
    const stale = await send(db, app, 'CREATE', binding, 'again').catch(
      (e: unknown) => e,
    );
    expect(codeOf(stale)).toBe(ErrorCode.IDEMPOTENCY_REQUEST_STALE);
    expect(db.effects).toHaveLength(1);
    expect(db.auditFacts).toHaveLength(1);
    expect(db.rows.has(key)).toBe(false);
  });

  it('BP-BLUEPRINT-0392-AC-001 no method-wide POST retry exists and each class follows its own policy', async () => {
    const policies = REPLAY_SEMANTICS.map((s) => [s, defaultClientPolicy(s)]);
    expect(Object.fromEntries(policies)).toEqual({
      CREATE: 'AFTER_REFRESH',
      AGGREGATE_REPLACE: 'AFTER_REFRESH',
      APPEND: 'RECONCILE_BEFORE_RETRY',
      STATE_TRANSITION: 'RECONCILE_BEFORE_RETRY',
      FILE_TRANSFER: 'AFTER_DELAY',
      PROVIDER_EFFECT: 'RECONCILE_BEFORE_RETRY',
    });
    // The policy is a function of the semantic alone; no method parameter.
    expect(defaultClientPolicy.length).toBe(1);

    // Over the same transport, a lost response is replayed per class.
    const cases: Array<{
      semantic: ReplaySemantic;
      baseVersions: Record<string, string | number>;
      replay: 'RETURN_STORED' | 'RECONCILE';
    }> = [
      { semantic: 'CREATE', baseVersions: {}, replay: 'RETURN_STORED' },
      {
        semantic: 'AGGREGATE_REPLACE',
        baseVersions: { roster: 7 },
        replay: 'RETURN_STORED',
      },
      { semantic: 'APPEND', baseVersions: {}, replay: 'RETURN_STORED' },
      { semantic: 'PROVIDER_EFFECT', baseVersions: {}, replay: 'RECONCILE' },
    ];
    for (const [n, c] of cases.entries()) {
      const db = new ReplayPostgresDouble();
      const lost = db.instance('lost');
      const retry = db.instance('retry');
      const binding = bindingFor(
        TENANT_A,
        `k-${c.semantic}`,
        uuidFor(100 + n),
        'd',
        c.baseVersions,
      );
      lost.killNext('after-commit');
      await expect(
        send(db, lost, c.semantic, binding, c.semantic),
      ).rejects.toBeInstanceOf(ProcessKilledError);
      const out = await send(db, retry, c.semantic, binding, c.semantic).catch(
        (e: unknown) => e,
      );
      if (c.replay === 'RETURN_STORED') {
        expect(out).toMatchObject({ replayed: true });
      } else {
        expect(codeOf(out)).toBe(ErrorCode.IDEMPOTENCY_EFFECT_INDETERMINATE);
      }
      expect(db.effects).toHaveLength(1);
    }

    // A replace class without bound base versions is not admitted at all.
    const unbound = new ReplayPostgresDouble();
    const refused = await send(
      unbound,
      unbound.instance('a'),
      'AGGREGATE_REPLACE',
      bindingFor(TENANT_A, 'k-unbound', uuidFor(200), 'd'),
      'p',
    ).catch((e: unknown) => e);
    expect(codeOf(refused)).toBe(ErrorCode.IDEMPOTENCY_KEY_UNSUPPORTED);
    expect(unbound.effects).toHaveLength(0);
  });

  it('BP-BLUEPRINT-0393-AC-001 401 after commit and timeout before acknowledgement are resolved only per the generated policy', async () => {
    const b: ClientReplayBinding = {
      principal: 'u',
      scope: 's',
      bodyDigest: 'd',
      operation: 'o',
      intentId: 'i',
      idempotencyKey: 'k',
      sessionGeneration: 1,
    };
    expect(clientRetryVerdict('AFTER_REFRESH', 'HTTP_401', b, b).action).toBe(
      'REPLAY',
    );
    expect(
      clientRetryVerdict('AFTER_REFRESH', 'HTTP_401', b, {
        ...b,
        principal: 'v',
      }).action,
    ).toBe('QUERY_ORIGINAL_INTENT');
    expect(
      clientRetryVerdict('RECONCILE_BEFORE_RETRY', 'TIMEOUT', b, b).action,
    ).toBe('QUERY_ORIGINAL_INTENT');

    // 401 after the effect committed: an AFTER_REFRESH replay with the
    // unchanged binding returns the stored result, not a second effect.
    const db = new ReplayPostgresDouble();
    const binding = bindingFor(TENANT_A, 'k-401', uuidFor(300), 'd');
    const a = db.instance('a');
    a.killNext('after-commit');
    await expect(send(db, a, 'CREATE', binding, 'p')).rejects.toBeInstanceOf(
      ProcessKilledError,
    );
    await expect(
      send(db, db.instance('b'), 'CREATE', binding, 'p'),
    ).resolves.toMatchObject({ replayed: true });
    expect(db.effects).toHaveLength(1);

    // A timeout before acknowledgement after a possible effect yields the
    // reconciliation identity, never a generic gateway failure.
    const timeout = Object.assign(new Error('socket hang up ETIMEDOUT'), {
      name: 'TimeoutError',
    });
    const mapped = mapPossibleEffectTimeout(
      timeout,
      policyFor('PROVIDER_EFFECT'),
      uuidFor(301),
    ) as DomainException;
    expect(mapped.code).toBe(ErrorCode.IDEMPOTENCY_EFFECT_INDETERMINATE);
    expect(mapped.getStatus()).not.toBe(502);
    expect(mapped.getStatus()).not.toBe(504);
    expect(mapped.details).toMatchObject({
      reconciliation_identity: { intent_id: uuidFor(301) },
    });
  });
});
