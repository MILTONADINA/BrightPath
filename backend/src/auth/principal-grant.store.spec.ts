import { createPrismaGrantStore } from './principal-grant.store';

const AT = new Date('2026-01-01T00:00:00Z');

function makeClient(withTx = true) {
  const c: Record<string, any> = {
    access_grants: {
      findMany: jest.fn().mockResolvedValue([{ id: 'g1' }]),
      findFirst: jest.fn().mockResolvedValue({ id: 'g1' }),
      create: jest.fn().mockResolvedValue({ id: 'g2' }),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
    access_grant_events: {
      findFirst: jest.fn().mockResolvedValue(null),
      create: jest.fn().mockResolvedValue({}),
    },
    organizations: { findFirst: jest.fn() },
    access_duty_conflicts: { findMany: jest.fn().mockResolvedValue([]) },
    // Feature 82 FR-017: no duty-rule version is published.
    $queryRaw: jest.fn().mockResolvedValue([]),
  };
  if (withTx)
    c.$transaction = jest.fn((fn: (tx: unknown) => unknown) =>
      fn(makeClient(false)),
    );
  return c;
}

describe('createPrismaGrantStore', () => {
  it('opens an interactive transaction on the root client', async () => {
    const c = makeClient();
    const store = createPrismaGrantStore(c as never);
    const out = await store.transaction(async (s) => {
      expect(s).not.toBe(store);
      return 'done';
    });
    expect(out).toBe('done');
    expect(c.$transaction).toHaveBeenCalled();
  });

  it('runs inline on a transaction client', async () => {
    const c = makeClient(false);
    const store = createPrismaGrantStore(c as never);
    await expect(store.transaction(async (s) => s === store)).resolves.toBe(
      true,
    );
  });

  it('findLiveGrants is tenant-scoped and adds the school scope only when given', async () => {
    const c = makeClient();
    const store = createPrismaGrantStore(c as never);
    await store.findLiveGrants({
      tenantId: 't',
      principalId: 'p',
      organizationId: null,
      at: AT,
    });
    let where = c.access_grants.findMany.mock.calls[0][0].where;
    expect(where).toMatchObject({
      tenant_id: 't',
      principal_id: 'p',
      status: 'ACTIVE',
    });
    expect(where.AND[1].OR).toEqual([
      { scope_kind: 'TENANT', organization_id: null },
    ]);
    await store.findLiveGrants({
      tenantId: 't',
      principalId: 'p',
      organizationId: 'o',
      at: AT,
    });
    where = c.access_grants.findMany.mock.calls[1][0].where;
    expect(where.AND[1].OR).toContainEqual({
      scope_kind: 'SCHOOL',
      organization_id: 'o',
    });
  });

  it('point lookups always carry the tenant', async () => {
    const c = makeClient();
    const store = createPrismaGrantStore(c as never);
    await store.findGrant('t', 'g1');
    await store.findGrantByIntent('t', 'i');
    await expect(store.findEventByIntent('t', 'i')).resolves.toBeNull();
    expect(c.access_grants.findFirst.mock.calls[0][0].where).toEqual({
      id: 'g1',
      tenant_id: 't',
    });
    expect(c.access_grants.findFirst.mock.calls[1][0].where).toEqual({
      tenant_id: 't',
      intent_id: 'i',
    });
    expect(c.access_grant_events.findFirst.mock.calls[0][0].where).toEqual({
      tenant_id: 't',
      intent_id: 'i',
    });
  });

  it('listGrants clamps page size and applies optional filters', async () => {
    const c = makeClient();
    const store = createPrismaGrantStore(c as never);
    await store.listGrants({ tenantId: 't', organizationId: 'o', take: 500 });
    let args = c.access_grants.findMany.mock.calls[0][0];
    expect(args.take).toBe(100);
    expect(args.where).toEqual({
      tenant_id: 't',
      organization_id: 'o',
      scope_kind: 'SCHOOL',
    });
    await store.listGrants({
      tenantId: 't',
      organizationId: 'o',
      principalId: 'p',
      cursor: 'c',
      take: 0,
    });
    args = c.access_grants.findMany.mock.calls[1][0];
    expect(args.take).toBe(1);
    expect(args.where).toMatchObject({ principal_id: 'p', id: { gt: 'c' } });
  });

  it('organizationInTenant checks the tenant', async () => {
    const c = makeClient();
    const store = createPrismaGrantStore(c as never);
    c.organizations.findFirst
      .mockResolvedValueOnce({ id: 'o' })
      .mockResolvedValueOnce(null);
    await expect(store.organizationInTenant('t', 'o')).resolves.toBe(true);
    await expect(store.organizationInTenant('t2', 'o')).resolves.toBe(false);
    expect(c.organizations.findFirst.mock.calls[1][0].where).toEqual({
      id: 'o',
      tenant_id: 't2',
    });
  });

  it('FR-037: locks the person through the client it was built on', async () => {
    const c = makeClient(false);
    c.$executeRaw = jest.fn().mockResolvedValue(1);
    await createPrismaGrantStore(c as never).lockPerson('T1', 'P1');
    expect(c.$executeRaw.mock.calls[0][0].values).toEqual([
      'access-duty:t1:p1',
    ]);
  });

  it('FR-038: a duty-rule read past its cap refuses instead of answering with part', async () => {
    const c = makeClient(false);
    c.access_duty_conflicts.findMany.mockResolvedValue(
      Array.from({ length: 201 }, () => ({
        operation_a: 'a',
        operation_b: 'b',
      })),
    );
    await expect(
      createPrismaGrantStore(c as never).dutyConflicts('t', 'o'),
    ).rejects.toMatchObject({ code: 'ACCESS.GRANT.DUTY_CONFLICT' });
    expect(c.access_duty_conflicts.findMany.mock.calls[0][0].take).toBe(201);
  });

  it('dutyConflicts reads tenant-wide and school rules', async () => {
    const c = makeClient();
    await createPrismaGrantStore(c as never).dutyConflicts('t', 'o');
    expect(c.access_duty_conflicts.findMany.mock.calls[0][0].where).toEqual({
      tenant_id: 't',
      OR: [{ organization_id: null }, { organization_id: 'o' }],
    });
  });

  it('createGrant, transitionGrant and appendEvent write through', async () => {
    const c = makeClient();
    const store = createPrismaGrantStore(c as never);
    await expect(
      store.createGrant({ tenant_id: 't' } as never),
    ).resolves.toEqual({ id: 'g2' });
    c.access_grants.updateMany.mockResolvedValueOnce({ count: 0 });
    await expect(
      store.transitionGrant({
        tenantId: 't',
        grantId: 'g',
        expectedVersion: 2,
        expectedStatus: 'ACTIVE',
        patch: { status: 'REVOKED' },
      }),
    ).resolves.toBe(0);
    expect(c.access_grants.updateMany.mock.calls[0][0].where).toEqual({
      id: 'g',
      tenant_id: 't',
      version: 2,
      status: 'ACTIVE',
    });
    await store.appendEvent({ tenant_id: 't' } as never);
    expect(c.access_grant_events.create).toHaveBeenCalledWith({
      data: { tenant_id: 't' },
    });
  });
});
