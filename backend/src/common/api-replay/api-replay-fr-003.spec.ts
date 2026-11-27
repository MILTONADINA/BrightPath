import { DomainException } from '../errors/domain.exception';
import { ErrorCode } from '../errors/error-codes';
import { runApiReplayIntent } from './api-replay-intent-transaction.helper';
import { resolveApiReplayPolicy } from './api-replay-policy.decorator';
import { businessEffect, FakeReplayDb } from './api-replay.spec-helper';

const T = '11111111-1111-4111-8111-111111111111';
const O = '22222222-2222-4222-8222-222222222222';
const I = '33333333-3333-4333-8333-333333333333';
const cfg = { maxReplayWindowMs: 86_400_000, retentionMs: 172_800_000 };
const policy = resolveApiReplayPolicy({
  catalogueOperationId: 'TEST.CREATE',
  semantic: 'CREATE',
  schoolScoped: true,
  digestVersion: 1,
});

function binding(semanticDigest: string) {
  return {
    tenantId: T,
    organizationId: O,
    intentId: I,
    idempotencyKey: 'k1',
    semanticDigest,
    baseVersions: {},
  };
}

describe('FR-003 same digest replays; a different digest conflicts with no effect', () => {
  it('BP-BLUEPRINT-0391-001 FR-003 returns the stored result and does not run the effect again', async () => {
    const db = new FakeReplayDb();
    const first = await runApiReplayIntent(
      db as never,
      cfg,
      policy,
      binding('digest-a'),
      businessEffect(T, I),
    );
    const second = await runApiReplayIntent(
      db as never,
      cfg,
      policy,
      binding('digest-a'),
      businessEffect(T, I),
    );
    expect(first.replayed).toBe(false);
    expect(second).toEqual({ replayed: true, body: first.body });
    expect(db.businessIntents.size).toBe(1);
  });

  it('BP-BLUEPRINT-0391-001 FR-003 rejects a different digest and writes nothing more', async () => {
    const db = new FakeReplayDb();
    await runApiReplayIntent(
      db as never,
      cfg,
      policy,
      binding('digest-a'),
      businessEffect(T, I),
    );
    const err = await runApiReplayIntent(
      db as never,
      cfg,
      policy,
      binding('digest-b'),
      businessEffect(T, I),
    ).catch((e: unknown) => e);
    expect(err).toBeInstanceOf(DomainException);
    expect((err as DomainException).code).toBe(
      ErrorCode.IDEMPOTENCY_KEY_CONFLICT,
    );
    expect(db.businessIntents.size).toBe(1);
  });
});
