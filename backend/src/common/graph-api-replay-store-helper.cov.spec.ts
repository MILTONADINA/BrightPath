import { Prisma } from '@prisma/client';
import {
  type DurableIdentityRow,
  ReplayPostgresDouble,
  replayUniqueViolation,
} from './graph-api-replay-store-helper';

describe('replayUniqueViolation', () => {
  it('builds a P2002 with and without a target', () => {
    const bare = replayUniqueViolation();
    const targeted = replayUniqueViolation(['tenant_id', 'intent_id']);
    expect(bare).toBeInstanceOf(Prisma.PrismaClientKnownRequestError);
    expect(bare.code).toBe('P2002');
    expect(targeted.meta).toEqual({ target: ['tenant_id', 'intent_id'] });
  });
});

describe('ReplayPostgresDouble transactions and retention', () => {
  const retentionSql = (pattern: string, windowSecs: number, limit: number) =>
    Prisma.sql`DELETE FROM public.idempotency_keys WHERE key LIKE ${pattern} AND state IN ('COMPLETED', 'RECONCILED') AND retain_until IS NOT NULL AND retain_until < now() AND created_at < now() - make_interval(secs => ${windowSecs}) LIMIT ${limit}`;

  const oldRow = (key: string): DurableIdentityRow => ({
    key,
    tenant_id: 'tenant-1',
    organization_id: null,
    catalogue_operation_id: null,
    intent_id: null,
    semantic_digest: null,
    digest_version: null,
    state: 'COMPLETED',
    response: null,
    status_code: null,
    created_at: new Date(Date.UTC(2026, 0, 1)),
    expires_at: new Date(Date.UTC(2026, 11, 1)),
    retain_until: new Date(Date.UTC(2026, 1, 1)),
  });

  it('rejects an update of a key that does not exist', async () => {
    const db = new ReplayPostgresDouble();
    await expect(
      db.transact(db.instance('a'), async (tx) => {
        await tx.idempotency_keys.update({
          where: { key: 'missing-key' },
          data: { state: 'COMPLETED' },
        });
      }),
    ).rejects.toThrow('record to update not found');
    expect(db.rows.size).toBe(0);
  });

  it('rejects a second effect for the same intent inside one transaction', async () => {
    const db = new ReplayPostgresDouble();
    const effect = {
      tenant_id: 'tenant-1',
      organization_id: null,
      intent_id: 'intent-1',
      payload: 'p',
    };
    await expect(
      db.transact(db.instance('a'), async (tx) => {
        await tx.business_effects.create({ data: effect });
        await tx.business_effects.create({ data: effect });
      }),
    ).rejects.toMatchObject({ code: 'P2002' });
    expect(db.effects).toEqual([]);
  });

  it('refuses a retention statement it does not recognise', () => {
    const db = new ReplayPostgresDouble();
    expect(() => db.executeRetention(Prisma.sql`DELETE FROM other`)).toThrow(
      'unrecognised retention statement: DELETE FROM public.idempotency_keys',
    );
  });

  it('deletes only up to the limit and skips rows locked by a holder', () => {
    const db = new ReplayPostgresDouble();
    for (const key of ['api:a', 'api:b', 'api:c']) {
      db.rows.set(key, oldRow(key));
    }
    (db as unknown as { keyLocks: Map<string, Promise<void>> }).keyLocks.set(
      'api:a',
      Promise.resolve(),
    );
    expect(db.executeRetention(retentionSql('api:%', 60, 1))).toBe(1);
    expect([...db.rows.keys()].sort()).toEqual(['api:a', 'api:c']);
    expect(db.executeRetention(retentionSql('api:%', 60, 10))).toBe(1);
    expect([...db.rows.keys()]).toEqual(['api:a']);
  });
});
