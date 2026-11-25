import { DomainException } from '../errors/domain.exception';
import { ErrorCode } from '../errors/error-codes';
import {
  apiReplayStorageKey,
  runApiReplayIntent,
} from './api-replay-intent-transaction.helper';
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

describe('FR-005 an expired pending reservation becomes INDETERMINATE', () => {
  it('BP-BLUEPRINT-0391-001 FR-005 does not take the reservation over as proof the effect did not run', async () => {
    const db = new FakeReplayDb();
    const key = apiReplayStorageKey(T, 'k1');
    db.rows.set(key, {
      key,
      tenant_id: T,
      state: 'PENDING',
      expires_at: new Date(Date.now() - 60_000),
      semantic_digest: 'd1',
      digest_version: 1,
      catalogue_operation_id: 'TEST.CREATE',
      organization_id: O,
      response: null,
    });
    const err = await runApiReplayIntent(
      db as never,
      cfg,
      policy,
      binding,
      businessEffect(T, I),
    ).catch((e: unknown) => e);
    expect(err).toBeInstanceOf(DomainException);
    expect((err as DomainException).code).toBe(
      ErrorCode.IDEMPOTENCY_EFFECT_INDETERMINATE,
    );
    expect(db.rows.get(key)?.state).toBe('INDETERMINATE');
    expect(db.businessIntents.size).toBe(0);
  });

  it('BP-BLUEPRINT-0391-001 FR-005 a pending reservation that has not expired stays in progress', async () => {
    const db = new FakeReplayDb();
    const key = apiReplayStorageKey(T, 'k1');
    db.rows.set(key, {
      key,
      tenant_id: T,
      state: 'PENDING',
      expires_at: new Date(Date.now() + 60_000),
      semantic_digest: 'd1',
      digest_version: 1,
      catalogue_operation_id: 'TEST.CREATE',
      organization_id: O,
      response: null,
    });
    const err = await runApiReplayIntent(
      db as never,
      cfg,
      policy,
      binding,
      businessEffect(T, I),
    ).catch((e: unknown) => e);
    expect((err as DomainException).code).toBe(
      ErrorCode.IDEMPOTENCY_REQUEST_IN_PROGRESS,
    );
    expect(db.rows.get(key)?.state).toBe('PENDING');
    expect(db.businessIntents.size).toBe(0);
  });
});
