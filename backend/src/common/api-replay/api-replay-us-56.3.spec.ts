import { DomainException } from '../errors/domain.exception';
import { ErrorCode } from '../errors/error-codes';
import {
  assertCleanupCutoff,
  reapApiReplayIdentities,
} from './api-replay-retention.helper';
import { runApiReplayIntent } from './api-replay-intent-transaction.helper';
import { resolveApiReplayPolicy } from './api-replay-policy.decorator';
import {
  businessEffect,
  FakeReplayDb,
  uniqueViolation,
} from './api-replay.spec-helper';

const DAY = 86_400_000;
const cfg = { maxReplayWindowMs: DAY, retentionMs: 2 * DAY };
const T = '11111111-1111-4111-8111-111111111111';
const I = '33333333-3333-4333-8333-333333333333';

describe('US-56.3 identity is retained beyond the replay window', () => {
  it('refuses cleanup at or before the window boundary', () => {
    expect(() => assertCleanupCutoff(cfg, DAY)).toThrow(DomainException);
    expect(() => assertCleanupCutoff(cfg, DAY - 1)).toThrow(DomainException);
    expect(() => assertCleanupCutoff(cfg, DAY + 1)).not.toThrow();
  });

  it('refuses every cleanup when the configuration is not admitted', async () => {
    const prisma = { $executeRaw: jest.fn() };
    await expect(
      reapApiReplayIdentities(prisma, {
        maxReplayWindowMs: DAY,
        refusal: 'RETENTION_NOT_CONFIGURED',
      }),
    ).rejects.toBeInstanceOf(DomainException);
    expect(prisma.$executeRaw).not.toHaveBeenCalled();
  });

  it('permitted cleanup deletes only terminal rows past retain_until and the window (database clock)', async () => {
    const prisma = { $executeRaw: jest.fn().mockResolvedValue(3) };
    await expect(reapApiReplayIdentities(prisma, cfg)).resolves.toBe(3);
    const sql = (
      prisma.$executeRaw.mock.calls[0][0] as { strings: string[] }
    ).strings.join('?');
    expect(sql).toContain("state IN ('COMPLETED', 'RECONCILED')");
    expect(sql).toContain('retain_until < now()');
    expect(sql).toContain('created_at < now() - make_interval');
  });

  it('an old request replayed after permitted cleanup cannot silently create a new effect', async () => {
    const db = new FakeReplayDb();
    const policy = resolveApiReplayPolicy({
      catalogueOperationId: 'TEST.CREATE',
      semantic: 'CREATE',
      schoolScoped: false,
      digestVersion: 1,
    });
    const binding = {
      tenantId: T,
      organizationId: null,
      intentId: I,
      idempotencyKey: 'k',
      semanticDigest: 'd',
      baseVersions: {},
    };
    await runApiReplayIntent(
      db as never,
      cfg,
      policy,
      binding,
      businessEffect(T, I),
    );
    db.rows.clear(); // permitted cleanup removed the identity
    const err = await runApiReplayIntent(
      db as never,
      cfg,
      policy,
      binding,
      businessEffect(T, I),
    ).catch((e: unknown) => e);
    expect((err as DomainException).code).toBe(
      ErrorCode.IDEMPOTENCY_REQUEST_STALE,
    );
    expect(db.businessIntents.size).toBe(1);
  });

  it('a unique violation from an unrelated effect constraint is rethrown, not reported as stale', async () => {
    const db = new FakeReplayDb();
    const policy = resolveApiReplayPolicy({
      catalogueOperationId: 'TEST.CREATE',
      semantic: 'CREATE',
      schoolScoped: false,
      digestVersion: 1,
    });
    const binding = {
      tenantId: T,
      organizationId: null,
      intentId: I,
      idempotencyKey: 'k2',
      semanticDigest: 'd',
      baseVersions: {},
    };
    const violation = uniqueViolation(['tenant_id', 'name']);
    const err = await runApiReplayIntent(
      db as never,
      cfg,
      policy,
      binding,
      async () => {
        throw violation;
      },
    ).catch((e: unknown) => e);
    expect(err).toBe(violation);
    expect(db.rows.size).toBe(0);
  });
});
