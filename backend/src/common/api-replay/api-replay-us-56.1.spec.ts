import { DomainException } from '../errors/domain.exception';
import { ErrorCode } from '../errors/error-codes';
import { runApiReplayIntent } from './api-replay-intent-transaction.helper';
import { resolveApiReplayPolicy } from './api-replay-policy.decorator';
import { businessEffect, FakeReplayDb } from './api-replay.spec-helper';

const T = '11111111-1111-4111-8111-111111111111';
const T2 = '44444444-4444-4444-8444-444444444444';
const O = '22222222-2222-4222-8222-222222222222';
const I = '33333333-3333-4333-8333-333333333333';
const cfg = { maxReplayWindowMs: 86_400_000, retentionMs: 172_800_000 };
const policy = resolveApiReplayPolicy({
  catalogueOperationId: 'TEST.CREATE',
  semantic: 'CREATE',
  schoolScoped: true,
  digestVersion: 1,
});
const bind = (over: Record<string, unknown> = {}) => ({
  tenantId: T,
  organizationId: O,
  intentId: I,
  idempotencyKey: 'k1',
  semanticDigest: 'd1',
  baseVersions: {},
  ...over,
});

function code(err: unknown): string | undefined {
  return err instanceof DomainException ? err.code : undefined;
}

describe('US-56.1 one intent, one durable result', () => {
  it('seeded same-key races on two instances yield one effect, one audit fact and identical results', async () => {
    for (let seed = 0; seed < 50; seed += 1) {
      const db = new FakeReplayDb();
      const n = 2 + (seed % 5);
      const results = await Promise.all(
        Array.from({ length: n }, () =>
          runApiReplayIntent(
            db as never,
            cfg,
            policy,
            bind(),
            businessEffect(T, I),
          ),
        ),
      );
      expect(db.businessIntents.size).toBe(1);
      expect(db.auditFacts).toBe(1);
      expect(results.filter((r) => !r.replayed)).toHaveLength(1);
      expect(new Set(results.map((r) => JSON.stringify(r.body))).size).toBe(1);
    }
  });

  it('a different digest under the same key is a typed conflict with no second effect', async () => {
    const db = new FakeReplayDb();
    await runApiReplayIntent(
      db as never,
      cfg,
      policy,
      bind(),
      businessEffect(T, I),
    );
    const err = await runApiReplayIntent(
      db as never,
      cfg,
      policy,
      bind({ semanticDigest: 'd2' }),
      businessEffect(T, I),
    ).catch((e: unknown) => e);
    expect(code(err)).toBe(ErrorCode.IDEMPOTENCY_KEY_CONFLICT);
    expect(db.businessIntents.size).toBe(1);
    expect(db.auditFacts).toBe(1);
  });

  it('a different school under the same key in the same tenant is a conflict', async () => {
    const db = new FakeReplayDb();
    await runApiReplayIntent(
      db as never,
      cfg,
      policy,
      bind(),
      businessEffect(T, I),
    );
    const err = await runApiReplayIntent(
      db as never,
      cfg,
      policy,
      bind({ organizationId: '55555555-5555-4555-8555-555555555555' }),
      businessEffect(T, I),
    ).catch((e: unknown) => e);
    expect(code(err)).toBe(ErrorCode.IDEMPOTENCY_KEY_CONFLICT);
  });

  it('another tenant using the same key string sees nothing of the first', async () => {
    const db = new FakeReplayDb();
    await runApiReplayIntent(
      db as never,
      cfg,
      policy,
      bind(),
      businessEffect(T, I),
    );
    const other = await runApiReplayIntent(
      db as never,
      cfg,
      policy,
      bind({ tenantId: T2 }),
      businessEffect(T2, I),
    );
    expect(other.replayed).toBe(false);
    expect(other.body).toEqual({ id: `${T2}:${I}` });
  });
});
