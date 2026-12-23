import { ForbiddenException } from '@nestjs/common';
import {
  assertActorCanDeprovision,
  deprovisionProfile,
} from './users-deprovision.helper';
import {
  assuranceTxModels,
  authorityAwareQueryRaw,
} from './users-assurance.spec-helper';
import { noCanonicalGrants } from '../staff/no-canonical-grants.spec-helper';

/**
 * INV-TENANCY-002 — DELETE /users/:id drops every role the target holds in the
 * tenant, archives their profile and ends their sessions. Actor authority,
 * target authority and the destructive write were all compared on `tenant_id`
 * alone, so a school-A admin de-provisioned a school-B user.
 */
describe('user de-provisioning — organization scope', () => {
  const makePrisma = (
    rowsFor: (userId: string, orgFilter?: unknown) => unknown[],
    options: { grantsElsewhere?: number } = {},
  ) => {
    const client: Record<string, unknown> = {
      user_roles: {
        findMany: jest.fn(
          async ({
            where,
          }: {
            where: { user_id: string; organization_id?: unknown };
          }) => rowsFor(where.user_id, where.organization_id),
        ),
        deleteMany: jest.fn().mockResolvedValue({ count: 1 }),
        // INV-TENANCY-001 (class IDENTITY_LIFECYCLE): the tenant-scoped count
        // proves the confined revocation landed (0), and the cross-tenant count
        // decides the global disable. Telling them apart is what this fake
        // must do; a single value made the two answers indistinguishable.
        count: jest.fn(({ where }: { where: { tenant_id?: unknown } }) =>
          Promise.resolve(
            'tenant_id' in where ? 0 : (options.grantsElsewhere ?? 1),
          ),
        ),
        findFirst: jest.fn().mockResolvedValue(null),
      },
      profiles: {
        findFirst: jest.fn().mockResolvedValue({ id: 'u-target' }),
        update: jest.fn().mockResolvedValue({ id: 'u-target' }),
      },
      user_sessions: {
        updateMany: jest.fn().mockResolvedValue({ count: 0 }),
        upsert: jest.fn().mockResolvedValue({}),
        create: jest.fn().mockResolvedValue({}),
      },
      ...assuranceTxModels(),
      $executeRaw: jest.fn().mockResolvedValue(1),
      $queryRaw: authorityAwareQueryRaw([
        { target_is_owner: false, owner_would_remain: true },
      ]),
    };
    client.$transaction = jest.fn(
      (work: (tx: unknown) => unknown) => work(client) as unknown,
    );
    return noCanonicalGrants(client) as never;
  };

  const makeSupabase = () =>
    ({
      auth: {
        admin: { updateUserById: jest.fn().mockResolvedValue({ error: null }) },
      },
    }) as never;

  it('refuses a school-A admin de-provisioning a school-B user', async () => {
    const prisma = makePrisma((userId, organizationFilter) => {
      if (userId === 'admin-a')
        return [{ role: 'admin', organization_id: 'school-a' }];
      // The target's grants live in school B, so the in-scope query is empty.
      if (organizationFilter) return [];
      return [{ role: 'teacher', organization_id: 'school-b' }];
    });

    await expect(
      assertActorCanDeprovision(prisma, 't1', 'admin-a', 'u-target'),
    ).rejects.toThrow(ForbiddenException);
  });

  it('revokes only the grants inside the actor schools', async () => {
    const prisma = makePrisma((userId) =>
      userId === 'admin-a'
        ? [{ role: 'admin', organization_id: 'school-a' }]
        : [{ role: 'teacher', organization_id: 'school-a' }],
    );

    await deprovisionProfile(
      prisma,
      makeSupabase(),
      't1',
      'u-target',
      'admin-a',
    );

    const client = prisma as unknown as {
      user_roles: { deleteMany: jest.Mock };
    };
    expect(client.user_roles.deleteMany).toHaveBeenCalledWith({
      where: {
        user_id: 'u-target',
        tenant_id: 't1',
        organization_id: { in: ['school-a'] },
      },
    });
    const lockSql = (prisma as unknown as { $executeRaw: jest.Mock })
      .$executeRaw.mock.calls[0][0] as {
      strings: readonly string[];
      values: unknown[];
    };
    expect(lockSql.strings.join('')).toContain(
      'brightpath-user-role-membership',
    );
    expect(lockSql.values).toContain('t1:u-target');
  });

  it('does not end another school session when that grant survives', async () => {
    const prisma = makePrisma((userId, organizationFilter) => {
      if (userId === 'admin-a') {
        return [{ role: 'admin', organization_id: 'school-a' }];
      }
      if (organizationFilter) {
        return [{ role: 'teacher', organization_id: 'school-a' }];
      }
      return [
        { role: 'teacher', organization_id: 'school-a' },
        { role: 'teacher', organization_id: 'school-b' },
      ];
    });
    const client = prisma as unknown as {
      user_roles: { count: jest.Mock; findFirst: jest.Mock };
      user_sessions: { updateMany: jest.Mock };
      profiles: { update: jest.Mock };
    };
    client.user_roles.findFirst.mockResolvedValue({
      tenant_id: 't1',
      organization_id: 'school-b',
    });

    await deprovisionProfile(
      prisma,
      makeSupabase(),
      't1',
      'u-target',
      'admin-a',
    );

    expect(client.user_sessions.updateMany).not.toHaveBeenCalled();
    expect(client.profiles.update).toHaveBeenCalledWith({
      where: { id: 'u-target' },
      data: expect.objectContaining({
        tenant_id: 't1',
        organization_id: 'school-b',
        school_id: 'school-b',
      }),
    });
  });

  it('ends every session from a school-scoped actor only when no grant remains anywhere', async () => {
    const prisma = makePrisma(
      (userId, organizationFilter) => {
        if (userId === 'admin-a')
          return [{ role: 'admin', organization_id: 'school-a' }];
        if (organizationFilter)
          return [{ role: 'teacher', organization_id: 'school-a' }];
        return [{ role: 'teacher', organization_id: 'school-a' }];
      },
      { grantsElsewhere: 0 },
    );
    // Typed accessors instead of a double assertion: the fake is built by
    // makePrisma, and these name exactly the delegates this test inspects.
    const sessionRevokes = (client: {
      user_sessions: { updateMany: jest.Mock };
    }) =>
      client.user_sessions.updateMany.mock.calls
        .map(([arg]) => arg)
        .filter((arg) => arg?.where?.is_active === true);
    const profileWrite = (client: { profiles: { update: jest.Mock } }) =>
      client.profiles.update.mock.calls[0][0];

    const result = await deprovisionProfile(
      prisma,
      makeSupabase(),
      't1',
      'u-target',
      'admin-a',
    );

    // The uniform projection, exactly as for a tenant-wide actor.
    expect(result).toEqual({ id: 'u-target', removed: true });
    const revokes = sessionRevokes(prisma);
    expect(revokes).toHaveLength(1);
    expect(revokes[0].where).not.toHaveProperty('tenant_id');
    expect(profileWrite(prisma).data.status).toBe('archived');
  });

  it('leaves the tenant-wide actor cascade exactly as it was', async () => {
    const prisma = makePrisma((userId) =>
      userId === 'admin-1' ? [{ role: 'admin' }] : [{ role: 'teacher' }],
    );

    await deprovisionProfile(
      prisma,
      makeSupabase(),
      't1',
      'u-target',
      'admin-1',
    );

    const client = prisma as unknown as {
      user_roles: { deleteMany: jest.Mock };
    };
    expect(client.user_roles.deleteMany).toHaveBeenCalledWith({
      where: { user_id: 'u-target', tenant_id: 't1' },
    });
  });

  it('still enforces the role ceiling inside the actor school', async () => {
    const prisma = makePrisma((userId) =>
      userId === 'admin-a'
        ? [{ role: 'admin', organization_id: 'school-a' }]
        : [{ role: 'owner', organization_id: 'school-a' }],
    );

    await expect(
      assertActorCanDeprovision(prisma, 't1', 'admin-a', 'u-target'),
    ).rejects.toThrow(ForbiddenException);
  });

  // INV-TENANCY-001 (class IDENTITY_LIFECYCLE): the tenant-scoped count proves
  // the confined revocation landed; a separate, deliberate cross-tenant count
  // decides whether the identity itself must be disabled. The cross-tenant one
  // is the closed allowance in scripts/tenancy-identity-lifecycle-allowlist.json
  // and its answer is never returned to the actor.
  it('counts the actor scope for the landing check and the whole identity only for the global decision', async () => {
    const prisma = makePrisma((userId) =>
      userId === 'admin-1' ? [{ role: 'admin' }] : [{ role: 'teacher' }],
    );
    const client = prisma as unknown as { user_roles: { count: jest.Mock } };

    await deprovisionProfile(
      prisma,
      makeSupabase(),
      't1',
      'u-target',
      'admin-1',
    );

    const countArgs = client.user_roles.count.mock.calls.map(([arg]) => arg);
    expect(countArgs).toContainEqual({
      where: { user_id: 'u-target', tenant_id: 't1' },
    });
    expect(countArgs).toContainEqual({ where: { user_id: 'u-target' } });
  });

  it('adds the actor schools to the count for a school-scoped actor', async () => {
    const prisma = makePrisma((userId) =>
      userId === 'admin-a'
        ? [{ role: 'admin', organization_id: 'school-a' }]
        : [{ role: 'teacher', organization_id: 'school-a' }],
    );
    const client = prisma as unknown as { user_roles: { count: jest.Mock } };

    await deprovisionProfile(
      prisma,
      makeSupabase(),
      't1',
      'u-target',
      'admin-a',
    );

    expect(client.user_roles.count).toHaveBeenCalledWith({
      where: {
        user_id: 'u-target',
        tenant_id: 't1',
        organization_id: { in: ['school-a'] },
      },
    });
  });

  it('reads the actor school alongside the actor role', async () => {
    const prisma = makePrisma((userId) =>
      userId === 'admin-1' ? [{ role: 'admin' }] : [{ role: 'teacher' }],
    );

    await assertActorCanDeprovision(prisma, 't1', 'admin-1', 'u-target');

    const client = prisma as unknown as { user_roles: { findMany: jest.Mock } };
    const actorQuery = client.user_roles.findMany.mock.calls
      .map(([query]) => query)
      .find((query) => query.where.user_id === 'admin-1');
    expect(actorQuery.select).toEqual({ role: true, organization_id: true });
    expect(actorQuery.distinct).toEqual(['role', 'organization_id']);
  });
});
