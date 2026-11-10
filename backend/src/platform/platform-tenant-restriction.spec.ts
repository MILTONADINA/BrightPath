import { randomUUID } from 'crypto';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { DomainException, ErrorCode } from '../common/errors';
import { PrismaService } from '../prisma/prisma.service';
import { isTenantRestrictedAt } from '../auth/tenant-restriction-state';
import { applyRestrictionTransition } from './platform-tenant-restriction.helper';
import { TenantRestrictionTransitionDto } from './dto/tenant-restriction-transition.dto';

// feature-36 FR-022 (BP-TENANT-RESTRICT-001, LB-06-F10): operator restrict and
// lift as separately catalogued, append-only, compare-and-set transitions.

const TENANT = '11111111-1111-4111-8111-111111111111';
const OPERATOR = '22222222-2222-4222-8222-222222222222';
const DAY = 24 * 60 * 60 * 1000;
const NOW = new Date('2026-11-10T09:00:00.000Z');

type Row = {
  id: string;
  tenant_id: string;
  version: number;
  operation: string;
  restriction_id: string | null;
  effective_at: Date;
  reason: string;
  actor_id: string;
  intent_id: string;
  created_at: Date;
};

/**
 * In-memory stand-in for tenant_restriction_transitions that enforces the same
 * unique keys as the migration (tenant+version, tenant+intent). It exposes only
 * create/read, so any update or delete attempt is a TypeError in the test.
 */
function fakeDb(seed: Partial<Row>[] = []) {
  const rows: Row[] = seed.map((r, i) => ({
    id: randomUUID(),
    tenant_id: TENANT,
    version: i + 1,
    operation: 'tenant.restrict',
    restriction_id: null,
    effective_at: NOW,
    reason: 'seed',
    actor_id: OPERATOR,
    intent_id: randomUUID(),
    created_at: NOW,
    ...r,
  }));
  const matches = (r: Row, where: Record<string, unknown>) =>
    Object.entries(where).every(([k, v]) => {
      if (k === 'effective_at') {
        return r.effective_at.getTime() <= (v as { lte: Date }).lte.getTime();
      }
      return (r as Record<string, unknown>)[k] === v;
    });
  const byVersionDesc = (a: Row, b: Row) => b.version - a.version;
  const generations = new Map<string, bigint>();
  const db = {
    rows,
    generations,
    tenants: {
      findUnique: jest.fn(async ({ where }: { where: { id: string } }) =>
        where.id === TENANT ? { id: TENANT } : null,
      ),
    },
    authority_generations: {
      upsert: jest.fn(
        async ({
          where,
          create,
          update,
        }: {
          where: { tenant_id: string };
          create: { tenant_id: string; generation: bigint };
          update: { generation: { increment: number } };
        }) => {
          const current = generations.get(where.tenant_id);
          const next =
            current === undefined
              ? create.generation
              : current + BigInt(update.generation.increment);
          generations.set(where.tenant_id, next);
          return { generation: next };
        },
      ),
    },
    $transaction: jest.fn(async (cb: (client: unknown) => Promise<unknown>) =>
      cb(db),
    ),
    tenant_restriction_transitions: {
      findUnique: jest.fn(
        async ({
          where,
        }: {
          where: {
            tenant_id_intent_id: { tenant_id: string; intent_id: string };
          };
        }) =>
          rows.find(
            (r) =>
              r.tenant_id === where.tenant_id_intent_id.tenant_id &&
              r.intent_id === where.tenant_id_intent_id.intent_id,
          ) ?? null,
      ),
      findFirst: jest.fn(
        async ({
          where,
          orderBy,
        }: {
          where: Record<string, unknown>;
          orderBy?: { version: 'desc' };
        }) => {
          const hits = rows.filter((r) => matches(r, where));
          if (orderBy) hits.sort(byVersionDesc);
          return hits[0] ?? null;
        },
      ),
      create: jest.fn(async ({ data }: { data: Partial<Row> }) => {
        const clash = rows.some(
          (r) =>
            r.tenant_id === data.tenant_id &&
            (r.version === data.version || r.intent_id === data.intent_id),
        );
        if (clash) {
          throw Object.assign(new Error('Unique constraint failed'), {
            code: 'P2002',
          });
        }
        const row: Row = {
          id: randomUUID(),
          created_at: NOW,
          restriction_id: null,
          ...data,
        } as Row;
        rows.push(row);
        return row;
      }),
    },
  };
  return db;
}

type Db = ReturnType<typeof fakeDb>;
const asPrisma = (db: Db) => db as unknown as PrismaService;

const restrictInput = (over: Record<string, unknown> = {}) => ({
  intent_id: randomUUID(),
  base_version: 0,
  effective_at: NOW.toISOString(),
  reason: 'containment: data integrity review',
  ...over,
});

const expectDomain = async (promise: Promise<unknown>, code: ErrorCode) => {
  const err = await promise.then(
    () => null,
    (e: unknown) => e,
  );
  expect(err).toBeInstanceOf(DomainException);
  expect((err as DomainException).code).toBe(code);
};

describe('FR-022 operator restrict and lift transitions (BP-TENANT-RESTRICT-001)', () => {
  it('FR-022 restrict appends version 1 at the explicit effective time with actor and intent', async () => {
    const db = fakeDb();
    const input = restrictInput();
    const row = await applyRestrictionTransition(asPrisma(db), {
      tenantId: TENANT,
      actorId: OPERATOR,
      input,
    });
    expect(row).toMatchObject({
      version: 1,
      operation: 'tenant.restrict',
      restriction_id: null,
      actor_id: OPERATOR,
      intent_id: input.intent_id,
      reason: input.reason,
    });
    expect(row.effective_at.toISOString()).toBe(NOW.toISOString());
  });

  it('FR-022 the DTO refuses a restriction without an explicit effective time', async () => {
    const dto = plainToInstance(TenantRestrictionTransitionDto, {
      reason: 'containment',
      intent_id: randomUUID(),
      base_version: 0,
    });
    const errors = await validate(dto);
    expect(errors.map((e) => e.property)).toContain('effective_at');
  });

  it('FR-022 a second restrict while restricted is refused and writes nothing', async () => {
    const db = fakeDb();
    await applyRestrictionTransition(asPrisma(db), {
      tenantId: TENANT,
      actorId: OPERATOR,
      input: restrictInput(),
    });
    await expectDomain(
      applyRestrictionTransition(asPrisma(db), {
        tenantId: TENANT,
        actorId: OPERATOR,
        input: restrictInput({ base_version: 1 }),
      }),
      ErrorCode.TENANT_RESTRICTION_CONFLICT,
    );
    expect(db.rows).toHaveLength(1);
  });

  it('FR-022 a stale base_version is refused by compare-and-set and writes nothing', async () => {
    const db = fakeDb([
      { operation: 'tenant.restrict.lift', restriction_id: null },
    ]);
    await expectDomain(
      applyRestrictionTransition(asPrisma(db), {
        tenantId: TENANT,
        actorId: OPERATOR,
        input: restrictInput({ base_version: 0 }),
      }),
      ErrorCode.TENANT_RESTRICTION_CONFLICT,
    );
    expect(db.rows).toHaveLength(1);
  });

  it('FR-022 lift needs an open restriction that belongs to the tenant', async () => {
    const db = fakeDb();
    await expectDomain(
      applyRestrictionTransition(asPrisma(db), {
        tenantId: TENANT,
        actorId: OPERATOR,
        restrictionId: randomUUID(),
        input: restrictInput({ base_version: 0 }),
      }),
      ErrorCode.TENANT_RESTRICTION_NOT_FOUND,
    );
    expect(db.rows).toHaveLength(0);
  });

  it('FR-022 lift at an explicit time appends a separate transition and deletes nothing', async () => {
    const db = fakeDb();
    const restrict = await applyRestrictionTransition(asPrisma(db), {
      tenantId: TENANT,
      actorId: OPERATOR,
      input: restrictInput(),
    });
    const liftAt = new Date(NOW.getTime() + DAY).toISOString();
    const lift = await applyRestrictionTransition(asPrisma(db), {
      tenantId: TENANT,
      actorId: OPERATOR,
      restrictionId: restrict.id,
      input: restrictInput({ base_version: 1, effective_at: liftAt }),
    });
    expect(lift).toMatchObject({
      version: 2,
      operation: 'tenant.restrict.lift',
      restriction_id: restrict.id,
    });
    // Append-only: the restrict row is still there, unchanged.
    expect(db.rows).toHaveLength(2);
    expect(db.rows[0]).toMatchObject({
      operation: 'tenant.restrict',
      version: 1,
    });
  });

  it('FR-022 a lift with nothing open is refused', async () => {
    const db = fakeDb();
    const restrict = await applyRestrictionTransition(asPrisma(db), {
      tenantId: TENANT,
      actorId: OPERATOR,
      input: restrictInput(),
    });
    await applyRestrictionTransition(asPrisma(db), {
      tenantId: TENANT,
      actorId: OPERATOR,
      restrictionId: restrict.id,
      input: restrictInput({ base_version: 1 }),
    });
    await expectDomain(
      applyRestrictionTransition(asPrisma(db), {
        tenantId: TENANT,
        actorId: OPERATOR,
        restrictionId: restrict.id,
        input: restrictInput({ base_version: 2 }),
      }),
      ErrorCode.TENANT_RESTRICTION_CONFLICT,
    );
    expect(db.rows).toHaveLength(2);
  });

  it('FR-022 replay with the same intent and payload returns the original transition and writes nothing', async () => {
    const db = fakeDb();
    const input = restrictInput();
    const first = await applyRestrictionTransition(asPrisma(db), {
      tenantId: TENANT,
      actorId: OPERATOR,
      input,
    });
    const replay = await applyRestrictionTransition(asPrisma(db), {
      tenantId: TENANT,
      actorId: OPERATOR,
      input,
    });
    expect(replay.id).toBe(first.id);
    expect(db.tenant_restriction_transitions.create).toHaveBeenCalledTimes(1);
  });

  it('FR-022 an intent reused with a different payload is refused', async () => {
    const db = fakeDb();
    const input = restrictInput();
    await applyRestrictionTransition(asPrisma(db), {
      tenantId: TENANT,
      actorId: OPERATOR,
      input,
    });
    await expectDomain(
      applyRestrictionTransition(asPrisma(db), {
        tenantId: TENANT,
        actorId: OPERATOR,
        input: { ...input, reason: 'a different reason' },
      }),
      ErrorCode.TENANT_RESTRICTION_CONFLICT,
    );
    expect(db.rows).toHaveLength(1);
  });

  it('FR-022 two concurrent restrict writers from the same base yield one transition and one conflict', async () => {
    const db = fakeDb();
    const settled = await Promise.allSettled([
      applyRestrictionTransition(asPrisma(db), {
        tenantId: TENANT,
        actorId: OPERATOR,
        input: restrictInput(),
      }),
      applyRestrictionTransition(asPrisma(db), {
        tenantId: TENANT,
        actorId: OPERATOR,
        input: restrictInput(),
      }),
    ]);
    const fulfilled = settled.filter((s) => s.status === 'fulfilled');
    const rejected = settled.filter((s) => s.status === 'rejected');
    expect(fulfilled).toHaveLength(1);
    expect(rejected).toHaveLength(1);
    expect((rejected[0] as PromiseRejectedResult).reason).toMatchObject({
      code: ErrorCode.TENANT_RESTRICTION_CONFLICT,
    });
    expect(db.rows).toHaveLength(1);
  });

  it('FR-022 an unknown tenant is refused before any transition is read or written', async () => {
    const db = fakeDb();
    await expectDomain(
      applyRestrictionTransition(asPrisma(db), {
        tenantId: randomUUID(),
        actorId: OPERATOR,
        input: restrictInput(),
      }),
      ErrorCode.TENANT_NOT_FOUND,
    );
    expect(db.tenant_restriction_transitions.create).not.toHaveBeenCalled();
  });

  it('FR-022 a restriction takes effect only at its explicit effective time', async () => {
    const db = fakeDb();
    const future = new Date(NOW.getTime() + 2 * DAY);
    await applyRestrictionTransition(asPrisma(db), {
      tenantId: TENANT,
      actorId: OPERATOR,
      input: restrictInput({ effective_at: future.toISOString() }),
    });
    expect(await isTenantRestrictedAt(asPrisma(db), TENANT, NOW)).toBe(false);
    expect(
      await isTenantRestrictedAt(
        asPrisma(db),
        TENANT,
        new Date(future.getTime() + 1),
      ),
    ).toBe(true);
  });
});

describe('FR-003 authority generation bumped with restriction transitions (BP-REVOCATION-001)', () => {
  it('FR-003 a restrict bumps the tenant generation from 0 to 1 inside its transaction', async () => {
    const db = fakeDb();
    expect(db.generations.get(TENANT)).toBeUndefined();
    await applyRestrictionTransition(asPrisma(db), {
      tenantId: TENANT,
      actorId: OPERATOR,
      input: restrictInput(),
    });
    expect(db.generations.get(TENANT)).toBe(BigInt(1));
    expect(db.$transaction).toHaveBeenCalledTimes(1);
  });

  it('FR-003 a lift bumps the generation again; a stale-base lift changes nothing', async () => {
    const db = fakeDb();
    const restrict = await applyRestrictionTransition(asPrisma(db), {
      tenantId: TENANT,
      actorId: OPERATOR,
      input: restrictInput(),
    });
    expect(db.generations.get(TENANT)).toBe(BigInt(1));

    await applyRestrictionTransition(asPrisma(db), {
      tenantId: TENANT,
      actorId: OPERATOR,
      restrictionId: restrict.id,
      input: restrictInput({ base_version: 1 }),
    });
    expect(db.generations.get(TENANT)).toBe(BigInt(2));

    await expectDomain(
      applyRestrictionTransition(asPrisma(db), {
        tenantId: TENANT,
        actorId: OPERATOR,
        restrictionId: restrict.id,
        input: restrictInput({ base_version: 1 }),
      }),
      ErrorCode.TENANT_RESTRICTION_CONFLICT,
    );
    expect(db.generations.get(TENANT)).toBe(BigInt(2));
  });

  it('FR-003 a replayed intent returns the original transition and does not bump again', async () => {
    const db = fakeDb();
    const input = restrictInput();
    await applyRestrictionTransition(asPrisma(db), {
      tenantId: TENANT,
      actorId: OPERATOR,
      input,
    });
    await applyRestrictionTransition(asPrisma(db), {
      tenantId: TENANT,
      actorId: OPERATOR,
      input,
    });
    expect(db.generations.get(TENANT)).toBe(BigInt(1));
    expect(db.$transaction).toHaveBeenCalledTimes(1);
  });
});
