/**
 * US-56.5 (server side) — 401 after a committed effect and a timeout before
 * acknowledgement (BP-BLUEPRINT-0393-AC-001).
 *
 * The server half of the scenario: a timeout after a possible effect answers
 * with the indeterminate reconciliation identity (never a 502/504 or a resend
 * instruction), and an effect that committed before the client saw a 401 stays
 * durable: the bound replay returns the sole stored result and the
 * reconciliation read reports the intent's state.
 */
import { GatewayTimeoutException } from '@nestjs/common';
import { DomainException } from '../errors/domain.exception';
import { ErrorCode } from '../errors/error-codes';
import { ApiReplayReconciliationService } from './api-replay-reconciliation.service';
import { FakeReplayDb } from './api-replay.spec-helper';
import {
  ACTOR,
  I,
  O,
  T,
  effectHandler,
  httpContext,
  interceptor,
  request,
  run,
} from './api-replay-dispatch.spec-helper';
import { clientRetryVerdict } from '../graph-api-replay-policy-helper';
import * as sync from '../../sync/sync-replay.spec-helper';
import { SYNC_PUSH_REPLAY_OPERATIONS } from '../../sync/sync-push-replay-policy.helper';

// TEST-ONLY grant: OWNER-GRANT-001 is undecided, so production grants stay
// empty (asserted in api-replay-fr-010.spec.ts). Here the status read is
// granted to 'admin' only to show the durable row is reachable through it.
jest.mock('./api-replay.capabilities', () => {
  const actual = jest.requireActual('./api-replay.capabilities');
  return {
    ...actual,
    holdsApiReplayCapability: (roles: readonly string[], cap: string) =>
      cap === actual.API_REPLAY_CAPABILITIES.statusRead &&
      roles.includes('admin'),
  };
});

describe('US-56.5 clients retry only as the generated policy says (server side)', () => {
  it('a timeout after a possible effect returns the indeterminate reconciliation identity, never a gateway failure', async () => {
    const db = new FakeReplayDb();
    const req = request();
    const { next } = effectHandler(req, () => new GatewayTimeoutException());
    const err = await run(
      interceptor(db),
      httpContext(req).context,
      next,
    ).catch((e: unknown) => e);
    expect(err).toBeInstanceOf(DomainException);
    const domain = err as DomainException;
    expect(domain.code).toBe(ErrorCode.IDEMPOTENCY_EFFECT_INDETERMINATE);
    expect(domain.getStatus()).toBe(409);
    expect(domain.details).toEqual({
      reconciliation_identity: {
        catalogue_operation_id: 'TEST.CREATE',
        intent_id: I,
      },
      client_replay_policy: 'RECONCILE_BEFORE_RETRY',
    });
  });

  it('a 401 after a committed effect leaves the durable result: the bound replay returns it once and the reconciliation read reports it', async () => {
    const db = new FakeReplayDb();
    // 1. The effect commits; the client never sees the response (it gets a 401).
    const first = request();
    const firstRun = effectHandler(first);
    const committed = await run(
      interceptor(db),
      httpContext(first).context,
      firstRun.next,
    );
    // 2. After refresh, a replay with the UNCHANGED binding returns the sole
    //    stored result, flagged as a replay, without a second effect.
    const replay = request();
    const replayRun = effectHandler(replay);
    const { context, response } = httpContext(replay);
    const replayed = await run(interceptor(db), context, replayRun.next);
    expect(replayed).toEqual(committed);
    expect(replayRun.calls.count).toBe(0);
    expect(response.setHeader).toHaveBeenCalledWith(
      'Idempotent-Replay',
      'true',
    );
    expect(db.businessIntents.size).toBe(1);
    expect(db.auditFacts).toBe(1);

    // 3. The client may instead query the original intent: the narrow,
    //    tenant- and school-scoped reconciliation read reports COMPLETED.
    const findFirst = jest.fn(
      async (args: {
        where: {
          tenant_id: string;
          intent_id: string;
          organization_id?: unknown;
        };
      }) =>
        [...db.rows.values()].find(
          (r) =>
            r.tenant_id === args.where.tenant_id &&
            r.intent_id === args.where.intent_id,
        ) ?? null,
    );
    const service = new ApiReplayReconciliationService(
      {
        api_replay_external_effects: { findFirst: jest.fn(async () => null) },
        idempotency_keys: { findFirst },
      } as never,
      {} as never,
    );
    const status = await service.intentStatus(
      {
        tenantId: T,
        actorId: ACTOR,
        roles: ['admin'],
        scope: { tenantWide: false, organizationIds: [O] },
      },
      I,
    );
    expect(status).toEqual({
      intent_id: I,
      state: 'COMPLETED',
      effect_id: null,
      catalogue_operation_id: 'TEST.CREATE',
    });
    expect(findFirst.mock.calls[0][0].where).toMatchObject({
      tenant_id: T,
      intent_id: I,
      organization_id: { in: [O] },
    });
  });

  it('a replay after the principal changed is not served the stored result', async () => {
    const db = new FakeReplayDb();
    const first = request();
    await run(
      interceptor(db),
      httpContext(first).context,
      effectHandler(first).next,
    );
    const switched = request({
      user: { sub: '88888888-8888-4888-8888-888888888888', tenant_id: T },
    } as never);
    const err = await run(
      interceptor(db),
      httpContext(switched).context,
      effectHandler(switched).next,
    ).catch((e: unknown) => e);
    expect((err as DomainException).code).toBe(
      ErrorCode.IDEMPOTENCY_KEY_CONFLICT,
    );
  });
});

describe('US-56.5 the sync push route answers per its generated policy (server side)', () => {
  const binding = {
    principal: sync.ACTOR,
    scope: sync.TENANT,
    bodyDigest: 'digest',
    operation: 'SYNC.SECURITY_ROUNDS.PUSH',
    intentId: sync.INTENT,
    idempotencyKey: sync.KEY,
    sessionGeneration: 1,
  };

  it('the published sync policy never lets a client resend after a 401 or a timeout', () => {
    for (const op of Object.values(SYNC_PUSH_REPLAY_OPERATIONS)) {
      for (const trigger of ['HTTP_401', 'TIMEOUT'] as const) {
        expect(
          clientRetryVerdict(
            op.clientPolicy ?? 'NEVER',
            trigger,
            binding,
            binding,
          ),
        ).toEqual({ action: 'QUERY_ORIGINAL_INTENT' });
      }
    }
  });

  it('a timeout before acknowledgement yields the reconciliation identity; the bound replay then returns the sole committed result', async () => {
    const db = new sync.SyncReplayFakeDb();
    const instance = sync.syncInstance(db);
    db.timeoutAfterCommit = true;
    const err = (await sync
      .pushThrough(instance, sync.syncPushRequest())
      .catch((e: unknown) => e)) as DomainException;
    expect(err.code).toBe(ErrorCode.IDEMPOTENCY_EFFECT_INDETERMINATE);
    expect(err.details).toEqual({
      reconciliation_identity: {
        catalogue_operation_id: 'SYNC.SECURITY_ROUNDS.PUSH',
        intent_id: sync.INTENT,
      },
      client_replay_policy: 'RECONCILE_BEFORE_RETRY',
    });

    // After a 401 the committed effect stays durable: the same intent and key
    // observe the one stored result and never a second round.
    const replay = await sync.pushThrough(instance, sync.syncPushRequest());
    expect(replay.replayHeader).toBe(true);
    expect(replay.body).toMatchObject({ id: sync.ROUND_ID, created: true });
    expect(db.roundCreates).toBe(1);
  });
});
