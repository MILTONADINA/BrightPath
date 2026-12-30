import {
  bumpPrincipalAuthority,
  bumpPrincipalsAuthority,
  bumpTenantAuthority,
  principalOfRoleRow,
} from './authority-generation-bump.helper';
import { listScopedTopology } from './school-move.helper';
import * as gen from './authority-generation.helper';

const TENANT = 't-1';

describe('authority bump helpers', () => {
  let tx: {
    $queryRaw: jest.Mock;
    audit_logs: { create: jest.Mock };
    user_roles: { findFirst: jest.Mock };
  };
  beforeEach(() => {
    tx = {
      $queryRaw: jest.fn().mockResolvedValue([{ generation: 7n }]),
      audit_logs: { create: jest.fn().mockResolvedValue({}) },
      user_roles: { findFirst: jest.fn() },
    };
    jest.spyOn(gen, 'bumpGenerationRow').mockResolvedValue(7n);
    jest.spyOn(gen, 'countAuthorityMetric').mockImplementation(() => undefined);
  });
  afterEach(() => jest.restoreAllMocks());

  it('bumps each distinct principal once, in sorted order, ignoring blanks', async () => {
    await bumpPrincipalsAuthority(tx as never, {
      tenantId: TENANT,
      reason: 'ROLE',
      actorUserId: 'a',
      principalIds: ['b', 'a', 'b', '', 'c'],
    });
    expect(
      (gen.bumpGenerationRow as jest.Mock).mock.calls.map((c) => c[3]),
    ).toEqual(['a', 'b', 'c']);
    expect(
      (gen.bumpGenerationRow as jest.Mock).mock.calls.every(
        (c) => c[1] === TENANT && c[2] === 'principal',
      ),
    ).toBe(true);
    expect(tx.audit_logs.create).toHaveBeenCalledTimes(3);
  });

  it('does nothing for an empty principal list', async () => {
    await bumpPrincipalsAuthority(tx as never, {
      tenantId: TENANT,
      reason: 'ROLE',
      actorUserId: null,
      principalIds: [],
    });
    expect(gen.bumpGenerationRow).not.toHaveBeenCalled();
  });

  it('refuses a tenant-wide reason or an unknown reason on a principal bump, before any write', async () => {
    await expect(
      bumpPrincipalAuthority(tx as never, {
        tenantId: TENANT,
        principalId: 'p',
        reason: 'SUBSCRIPTION' as never,
        actorUserId: null,
      }),
    ).rejects.toThrow(/tenant-wide revocation must bump the tenant/);
    await expect(
      bumpPrincipalAuthority(tx as never, {
        tenantId: TENANT,
        principalId: 'p',
        reason: 'NOPE' as never,
        actorUserId: null,
      }),
    ).rejects.toThrow(/Unknown authority revocation reason/);
    await expect(
      bumpTenantAuthority(tx as never, {
        tenantId: TENANT,
        reason: 'NOPE' as never,
        actorUserId: null,
      }),
    ).rejects.toThrow(/Unknown authority revocation reason/);
    expect(gen.bumpGenerationRow).not.toHaveBeenCalled();
    expect(tx.audit_logs.create).not.toHaveBeenCalled();
  });

  it('records the custody decision for a principal bump but not for a tenant bump', async () => {
    await bumpPrincipalAuthority(tx as never, {
      tenantId: TENANT,
      principalId: 'p',
      reason: 'ROLE',
      actorUserId: 'a',
    });
    await expect(
      bumpTenantAuthority(tx as never, {
        tenantId: TENANT,
        reason: 'SUBSCRIPTION',
        actorUserId: 'a',
      }),
    ).resolves.toBe(7n);
    const principalChanges = tx.audit_logs.create.mock.calls[0][0].data.changes;
    const tenantChanges = tx.audit_logs.create.mock.calls[1][0].data.changes;
    expect(principalChanges).toMatchObject({
      subject_kind: 'principal',
      reason: 'ROLE',
      generation: '7',
    });
    expect(principalChanges.custody).toBeDefined();
    expect(tenantChanges).toMatchObject({
      subject_kind: 'tenant',
      reason: 'SUBSCRIPTION',
    });
    expect(tenantChanges.custody).toBeUndefined();
  });

  it('finds the principal of a role row inside the tenant, or null when gone', async () => {
    tx.user_roles.findFirst
      .mockResolvedValueOnce({ user_id: 'u1' })
      .mockResolvedValueOnce(null);
    await expect(principalOfRoleRow(tx as never, TENANT, 'r1')).resolves.toBe(
      'u1',
    );
    expect(tx.user_roles.findFirst).toHaveBeenCalledWith({
      where: { id: 'r1', tenant_id: TENANT },
      select: { user_id: true },
    });
    await expect(
      principalOfRoleRow(tx as never, TENANT, 'r2'),
    ).resolves.toBeNull();
  });
});

describe('listScopedTopology', () => {
  const node = (id: string) => ({
    id,
    type: 'school',
    parent_organization_id: null,
    name: id,
  });
  const prismaWith = (rows: unknown[]) => ({
    organizations: { findMany: jest.fn().mockResolvedValue(rows) },
  });

  it('limits a school-scoped caller to its schools within the tenant and pages by id', async () => {
    const prisma = prismaWith([node('a'), node('b'), node('c')]);
    const out = await listScopedTopology(
      prisma as never,
      TENANT,
      { tenantWide: false, organizationIds: ['a', 'b', 'c'] },
      'x',
      2,
    );
    expect(prisma.organizations.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          tenant_id: TENANT,
          id: { in: ['a', 'b', 'c'] },
          AND: [{ id: { gt: 'x' } }],
        },
        orderBy: { id: 'asc' },
        take: 3,
      }),
    );
    expect(out.items.map((i) => i.id)).toEqual(['a', 'b']);
    expect(out.next_cursor).toBe('b');
  });

  it('applies no school predicate for a tenant-wide caller and ends the cursor on the last page', async () => {
    const prisma = prismaWith([node('a')]);
    const out = await listScopedTopology(
      prisma as never,
      TENANT,
      { tenantWide: true, organizationIds: [] },
      undefined,
      10,
    );
    expect(prisma.organizations.findMany.mock.calls[0][0].where).toEqual({
      tenant_id: TENANT,
    });
    expect(out.next_cursor).toBeNull();
  });

  it('clamps the page size to 1..100', async () => {
    const prisma = prismaWith([]);
    await listScopedTopology(
      prisma as never,
      TENANT,
      { tenantWide: true, organizationIds: [] },
      undefined,
      0,
    );
    await listScopedTopology(
      prisma as never,
      TENANT,
      { tenantWide: true, organizationIds: [] },
      undefined,
      9999,
    );
    expect(
      prisma.organizations.findMany.mock.calls.map((c) => c[0].take),
    ).toEqual([2, 101]);
  });
});
