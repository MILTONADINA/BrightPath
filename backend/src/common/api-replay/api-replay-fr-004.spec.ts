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
const binding = {
  tenantId: T,
  organizationId: O,
  intentId: I,
  idempotencyKey: 'k1',
  semanticDigest: 'd1',
  baseVersions: {},
};

describe('FR-004 completion persisted with the effect in one transaction', () => {
  it('BP-BLUEPRINT-0391-001 FR-004 kill before commit leaves no business, audit or idempotency state', async () => {
    const db = new FakeReplayDb();
    await expect(
      runApiReplayIntent(db as never, cfg, policy, binding, async (tx) => {
        await businessEffect(T, I)(tx);
        throw new Error('process killed before commit');
      }),
    ).rejects.toThrow('process killed before commit');
    expect(db.rows.size).toBe(0);
    expect(db.businessIntents.size).toBe(0);
    expect(db.auditFacts).toBe(0);
    const retry = await runApiReplayIntent(
      db as never,
      cfg,
      policy,
      binding,
      businessEffect(T, I),
    );
    expect(retry.replayed).toBe(false);
    expect(db.businessIntents.size).toBe(1);
  });

  it('BP-BLUEPRINT-0391-001 FR-004 kill after commit is recovered on a second instance from the durable completion', async () => {
    const db = new FakeReplayDb();
    db.killAfterCommit = true;
    await expect(
      runApiReplayIntent(
        db as never,
        cfg,
        policy,
        binding,
        businessEffect(T, I),
      ),
    ).rejects.toThrow('process killed after commit');
    const row = db.rows.get(`api-replay:v1:${T}:k1`);
    expect(row?.state).toBe('COMPLETED');
    const second = await runApiReplayIntent(
      db as never,
      cfg,
      policy,
      binding,
      businessEffect(T, I),
    );
    expect(second).toEqual({ replayed: true, body: { id: `${T}:${I}` } });
    expect(db.businessIntents.size).toBe(1);
    expect(db.auditFacts).toBe(1);
  });

  it('BP-BLUEPRINT-0391-001 FR-004 the completion row is written before the response is released', async () => {
    const db = new FakeReplayDb();
    const result = await runApiReplayIntent(
      db as never,
      cfg,
      policy,
      binding,
      businessEffect(T, I),
    );
    expect(result.replayed).toBe(false);
    expect(db.rows.get(`api-replay:v1:${T}:k1`)).toMatchObject({
      state: 'COMPLETED',
      intent_id: I,
      catalogue_operation_id: 'TEST.CREATE',
      organization_id: O,
    });
  });
});
