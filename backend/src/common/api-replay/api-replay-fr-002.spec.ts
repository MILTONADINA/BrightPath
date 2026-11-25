import { DomainException } from '../errors/domain.exception';
import {
  runApiReplayIntent,
  apiReplayStorageKey,
} from './api-replay-intent-transaction.helper';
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

function binding(tenantId: string) {
  return {
    tenantId,
    organizationId: O,
    intentId: I,
    idempotencyKey: 'same-key',
    semanticDigest: 'd1',
    baseVersions: {},
  };
}

describe('FR-002 the reservation is tenant-namespaced and uses no process lock', () => {
  it('BP-BLUEPRINT-0391-001 FR-002 stores the key under the tenant, never as a global identity', () => {
    expect(apiReplayStorageKey(T, 'same-key')).not.toBe(
      apiReplayStorageKey(T2, 'same-key'),
    );
    expect(apiReplayStorageKey(T, 'same-key')).toContain(T);
  });

  it('BP-BLUEPRINT-0391-001 FR-002 the same key in two tenants commits two effects', async () => {
    const db = new FakeReplayDb();
    const a = await runApiReplayIntent(
      db as never,
      cfg,
      policy,
      binding(T),
      businessEffect(T, I),
    );
    const b = await runApiReplayIntent(
      db as never,
      cfg,
      policy,
      binding(T2),
      businessEffect(T2, I),
    );
    expect(a.replayed).toBe(false);
    expect(b.replayed).toBe(false);
    expect(db.businessIntents.size).toBe(2);
    expect(db.rows.size).toBe(2);
  });

  it('BP-BLUEPRINT-0391-001 FR-002 a caller memory lock is not the reservation mechanism', () => {
    const source = runApiReplayIntent.toString();
    expect(source).not.toMatch(/Mutex|setTimeout|new Map/);
  });

  it('BP-BLUEPRINT-0391-001 FR-002 refuses an operation that cannot declare its identity before any write', async () => {
    const db = new FakeReplayDb();
    const bare = resolveApiReplayPolicy({
      catalogueOperationId: '',
      semantic: 'CREATE',
      schoolScoped: false,
      digestVersion: 1,
    });
    await expect(
      runApiReplayIntent(
        db as never,
        cfg,
        bare,
        binding(T),
        businessEffect(T, I),
      ),
    ).rejects.toBeInstanceOf(DomainException);
    expect(db.rows.size).toBe(0);
  });
});
