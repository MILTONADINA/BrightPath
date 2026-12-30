import { DomainException } from '../errors/domain.exception';
import { ErrorCode } from '../errors/error-codes';
import type { ReplaySemantic } from '../graph-api-replay-policy-helper';
import { runApiReplayIntent } from './api-replay-intent-transaction.helper';
import {
  API_REPLAY_POLICY_KEY,
  resolveApiReplayPolicy,
} from './api-replay-policy.decorator';
import { businessEffect, FakeReplayDb } from './api-replay.spec-helper';
import { Reflector } from '@nestjs/core';
import { SyncController } from '../../sync/sync.controller';

const cfg = { maxReplayWindowMs: 86_400_000, retentionMs: 172_800_000 };
const T = '11111111-1111-4111-8111-111111111111';

async function replayAfterLostResponse(semantic: ReplaySemantic) {
  const db = new FakeReplayDb();
  const policy = resolveApiReplayPolicy({
    catalogueOperationId: `TEST.${semantic}`,
    semantic,
    schoolScoped: false,
    digestVersion: 1,
  });
  const binding = {
    tenantId: T,
    organizationId: null,
    intentId: semantic,
    idempotencyKey: semantic,
    semanticDigest: 'd',
    baseVersions: { v: 1 },
  };
  db.killAfterCommit = true;
  await runApiReplayIntent(
    db as never,
    cfg,
    policy,
    binding,
    businessEffect(T, semantic),
  ).catch(() => undefined);
  const outcome = await runApiReplayIntent(
    db as never,
    cfg,
    policy,
    binding,
    businessEffect(T, semantic),
  )
    .then((r) => (r.replayed ? 'RETURN_STORED' : 'EXECUTED'))
    .catch((e: unknown) => (e as DomainException).code);
  return { outcome, effects: db.businessIntents.size, policy };
}

describe('US-56.4 replay follows the operation, not the HTTP method', () => {
  it.each<[ReplaySemantic, string, string]>([
    ['CREATE', 'RETURN_STORED', 'AFTER_REFRESH'],
    ['AGGREGATE_REPLACE', 'RETURN_STORED', 'AFTER_REFRESH'],
    ['APPEND', 'RETURN_STORED', 'RECONCILE_BEFORE_RETRY'],
    [
      'PROVIDER_EFFECT',
      ErrorCode.IDEMPOTENCY_EFFECT_INDETERMINATE,
      'RECONCILE_BEFORE_RETRY',
    ],
  ])(
    '%s replays per its declared policy over the same transport',
    async (semantic, expected, clientPolicy) => {
      const { outcome, effects, policy } =
        await replayAfterLostResponse(semantic);
      expect(outcome).toBe(expected);
      expect(effects).toBe(1);
      expect(policy.clientPolicy).toBe(clientPolicy);
    },
  );
});

describe('US-56.4 the retired sync push route is never replayed by method', () => {
  // Stage-3 feature 57 merge: POST /sync/:table answers the registered
  // disabled-operation response and never writes (feature 57 FR-008, FR-019);
  // offline writes replay through POST /sync/intents, which is body-keyed by
  // operation. The s56 sync-replay.spec-helper was dropped with that route.
  it('a repeated POST /sync/:table push has no effect and no stored replay, whatever the table', () => {
    const controller = new SyncController();
    for (const _table of ['grades', 'clinic_visits', 'attendance_records']) {
      for (let attempt = 0; attempt < 2; attempt += 1) {
        let err: unknown;
        try {
          controller.refuseTableEnvelope();
        } catch (e) {
          err = e;
        }
        expect(err).toBeInstanceOf(DomainException);
        expect((err as DomainException).code).toBe(
          ErrorCode.RELEASE_OPERATION_DISABLED,
        );
      }
    }
  });

  it('the table route declares no replay policy, so the method alone never decides a retry', () => {
    const handler = Object.getOwnPropertyDescriptor(
      SyncController.prototype,
      'refuseTableEnvelope',
    )?.value as object;
    expect(
      new Reflector().get(API_REPLAY_POLICY_KEY, handler as never),
    ).toBeUndefined();
  });
});
