import { DomainException } from '../errors/domain.exception';
import { ErrorCode } from '../errors/error-codes';
import type { ReplaySemantic } from '../graph-api-replay-policy-helper';
import { runApiReplayIntent } from './api-replay-intent-transaction.helper';
import { resolveApiReplayPolicy } from './api-replay-policy.decorator';
import { businessEffect, FakeReplayDb } from './api-replay.spec-helper';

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
