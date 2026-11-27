import {
  LEAF_A1,
  TENANT_A,
  TENANT_B,
  makeQuotaDb,
  makeTwoTenantDb,
} from './two-tenant.fixture';

describe('two-tenant fixture honours every predicate it is given', () => {
  it('answers null for an unknown leaf and for a leaf of another tenant', async () => {
    const { prisma } = makeTwoTenantDb();
    await expect(
      prisma.organizations.findFirst({
        where: { id: 'unknown-leaf', tenant_id: TENANT_A },
      }),
    ).resolves.toBeNull();
    await expect(
      prisma.organizations.findFirst({
        where: { id: LEAF_A1, tenant_id: TENANT_B },
      }),
    ).resolves.toBeNull();
    await expect(
      prisma.organizations.findFirst({
        where: { id: LEAF_A1, tenant_id: TENANT_A },
      }),
    ).resolves.toEqual({ id: LEAF_A1 });
  });

  it('refuses SQL it does not model rather than guessing', async () => {
    const { prisma } = makeTwoTenantDb();
    await expect(
      prisma.$queryRaw({ strings: ['SELECT 1'], values: [] }),
    ).rejects.toThrow('unmodelled SQL');
  });

  it('refuses a restore that would lower a generation unless the trigger mutation is enabled', async () => {
    const strict = makeTwoTenantDb();
    const bumpSql = {
      strings: ['INSERT INTO public.authority_generations'],
      values: [TENANT_A, 'tenant', TENANT_A],
    };
    await strict.prisma.$queryRaw(bumpSql);
    const saved = strict.backup(TENANT_A);
    await strict.prisma.$queryRaw(bumpSql);
    expect(() => strict.restore(TENANT_A, saved)).toThrow(
      'authority generation may not decrease',
    );
    expect(strict.backup(TENANT_A)[0].generation).toBe(2n);
    expect(() => strict.restore(TENANT_A, [])).toThrow(
      'authority generation may not decrease',
    );

    const lax = makeTwoTenantDb({ allowGenerationDecrease: true });
    await lax.prisma.$queryRaw(bumpSql);
    const laxSaved = lax.backup(TENANT_A);
    await lax.prisma.$queryRaw(bumpSql);
    lax.restore(TENANT_A, laxSaved);
    expect(lax.backup(TENANT_A)[0].generation).toBe(1n);
  });
});

describe('quota fixture', () => {
  it('counts staff and refuses to update a reservation that is not in the expected state', async () => {
    const { prisma, reservations } = makeQuotaDb({ [TENANT_A]: 5 }, {});
    await prisma.$transaction(async (tx: any) => {
      await expect(tx.staff.count()).resolves.toBe(0);
      await tx.quota_reservations.create({
        data: {
          tenant_id: TENANT_A,
          intent_id: 'i1',
          counter_key: 'students',
          state: 'held',
          units: 1,
        },
      });
    });
    const id = reservations[0].id;
    await expect(
      prisma.quota_reservations.updateMany({
        where: { id, tenant_id: TENANT_A, state: 'released' },
        data: { state: 'x' },
      }),
    ).resolves.toEqual({ count: 0 });
    await expect(
      prisma.quota_reservations.updateMany({
        where: { id, tenant_id: TENANT_A, state: 'held' },
        data: { state: 'released' },
      }),
    ).resolves.toEqual({ count: 1 });
    expect(reservations[0].state).toBe('released');
  });
});
