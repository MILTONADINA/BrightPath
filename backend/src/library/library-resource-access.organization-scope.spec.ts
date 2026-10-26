import { ForbiddenException, NotFoundException } from '@nestjs/common';
import {
  assertMayCreateTenantWideResource,
  assertResourceManageable,
  assertResourceReadable,
  buildResourceListWhere,
  libraryManagerScope,
} from './library-resource-access.helper';

/**
 * INV-TENANCY-002 — a manager role read TENANT-WIDE was treated as authority
 * over every school's `shared_resources`, unpublished drafts (and the
 * unreleased assessment material in their `content` JSON) included.
 */
describe('shared-resource access — organization scope', () => {
  const makePrisma = (
    roleRows: { role: string; organization_id?: string | null }[],
    resources: Record<string, unknown>[] = [],
  ) => {
    const client = {
      user_roles: { findMany: jest.fn().mockResolvedValue(roleRows) },
      shared_resources: {
        findFirst: jest.fn(
          async ({ where }: { where: Record<string, any> }) => {
            const organizationAnd = Array.isArray(where.AND)
              ? where.AND.find(
                  (clause: Record<string, unknown>) =>
                    Array.isArray(clause.OR) &&
                    clause.OR.some(
                      (part: Record<string, unknown>) =>
                        'organization_id' in part,
                    ),
                )
              : undefined;
            const orgOr = (where.OR ?? organizationAnd?.OR) as
              { organization_id: unknown }[] | undefined;
            return (
              resources.find((row) => {
                if (row.id !== where.id) return false;
                const direct = where.organization_id as
                  { in: string[] } | undefined;
                if (direct?.in) {
                  return direct.in.includes(row.organization_id as string);
                }
                if (!orgOr) return true;
                const allowed = orgOr.flatMap((clause) =>
                  clause.organization_id &&
                  typeof clause.organization_id === 'object'
                    ? ((clause.organization_id as { in: string[] }).in ?? [])
                    : [],
                );
                return (
                  row.organization_id == null ||
                  allowed.includes(row.organization_id as string)
                );
              }) ?? null
            );
          },
        ),
      },
      resource_permissions: {
        findMany: jest.fn().mockResolvedValue([]),
        findFirst: jest.fn().mockResolvedValue(null),
      },
    };
    return client as never;
  };

  const ctx = { tenantId: 't1', userId: 'u1', now: new Date() };

  it('confines a school-A principal list read to school A', async () => {
    const prisma = makePrisma([
      { role: 'principal', organization_id: 'school-a' },
    ]);

    const where = (await buildResourceListWhere(prisma, ctx)) as {
      OR: Record<string, unknown>[];
    };

    expect(where.OR).toContainEqual({ is_published: true });
    expect(where.OR).toContainEqual({
      created_by: 'u1',
      AND: [
        {
          OR: [
            { organization_id: { in: ['school-a'] } },
            { organization_id: null },
          ],
        },
      ],
    });
    // A school-scoped manager's arm is the school list ALONE: a NULL school is
    // not a wildcard over another school's no-school draft.
    expect(where.OR).toContainEqual({
      organization_id: { in: ['school-a'] },
    });
    expect(where.OR).not.toContainEqual({
      organization_id: { in: ['school-a'] },
      OR: expect.anything(),
    });
    expect(where.OR).not.toContainEqual({
      OR: [
        { organization_id: { in: ['school-a'] } },
        { organization_id: null },
      ],
    });
  });

  it('gives an author with no current authoring role neither the list arm nor the per-resource read of their own tenant-wide draft', async () => {
    const draft = {
      id: 'r1',
      organization_id: null,
      is_published: false,
      created_by: 'u1',
    };
    const prisma = makePrisma([], [draft]);

    const where = (await buildResourceListWhere(prisma, ctx)) as {
      OR: Record<string, unknown>[];
    };
    expect(where.OR).toEqual([{ is_published: true }]);
    await expect(
      assertResourceReadable(prisma, { ...ctx, resourceId: 'r1' }),
    ).rejects.toBeInstanceOf(NotFoundException);

    // With a current authoring row, the same author reads their own draft.
    const authoring = makePrisma(
      [{ role: 'teacher', organization_id: 'school-a' }],
      [draft],
    );
    await expect(
      assertResourceReadable(authoring, { ...ctx, resourceId: 'r1' }),
    ).resolves.toEqual({ id: 'r1' });
  });

  it('R-LIB-R123: a role-targeted grant (role_id set) never matches the tenant-wide arm, while a user_id/role_id-null grant does', async () => {
    const grants = [
      { resource_id: 'role-r', user_id: null, role_id: 'role-1' },
      { resource_id: 'open-r', user_id: null, role_id: null },
    ];
    const matches = (where: Record<string, unknown>) =>
      grants.filter(
        (grant) =>
          (!('user_id' in where) || grant.user_id === where.user_id) &&
          (!('role_id' in where) || grant.role_id === where.role_id) &&
          (!where.resource_id ||
            typeof where.resource_id !== 'object' ||
            grant.resource_id !== null),
      );
    const findMany = jest.fn(async ({ where }: any) => matches(where));
    const findFirst = jest.fn(
      async ({ where }: any) =>
        matches(where).find((g) => g.resource_id === where.resource_id) ?? null,
    );
    const prisma = {
      user_roles: {
        findMany: jest
          .fn()
          .mockResolvedValue([
            { role: 'teacher', organization_id: 'school-a' },
          ]),
      },
      resource_permissions: { findMany, findFirst },
      shared_resources: {
        findFirst: jest.fn().mockResolvedValue({
          id: 'role-r',
          organization_id: 'school-a',
          is_published: false,
          created_by: 'someone-else',
        }),
      },
    } as never;

    const where = (await buildResourceListWhere(prisma, ctx)) as {
      OR: Record<string, unknown>[];
    };
    // The tenant-wide arm asks for BOTH ids null: the real `where` argument.
    expect(findMany.mock.calls[0][0].where).toMatchObject({
      tenant_id: 't1',
      user_id: null,
      role_id: null,
    });
    expect(where.OR).toContainEqual({ id: { in: ['open-r'] } });
    expect(where.OR).not.toContainEqual({ id: { in: ['role-r'] } });
    await expect(
      assertResourceReadable(prisma, { ...ctx, resourceId: 'role-r' }),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(findFirst.mock.calls[0][0].where).toMatchObject({
      user_id: null,
      role_id: null,
      resource_id: 'role-r',
    });
  });

  it('leaves a tenant-wide manager read untouched', async () => {
    const prisma = makePrisma([{ role: 'principal' }]);

    await expect(buildResourceListWhere(prisma, ctx)).resolves.toEqual({
      tenant_id: 't1',
      deleted_at: null,
    });
  });

  it("404s a school-B draft for a school-A principal's per-resource read", async () => {
    const prisma = makePrisma(
      [{ role: 'principal', organization_id: 'school-a' }],
      [
        {
          id: 'draft-b',
          organization_id: 'school-b',
          is_published: false,
          created_by: 'someone-else',
        },
      ],
    );

    await expect(
      assertResourceReadable(prisma, { ...ctx, resourceId: 'draft-b' }),
    ).rejects.toThrow(NotFoundException);
  });

  it('does not let authorship bypass the school predicate on a direct read', async () => {
    const prisma = makePrisma(
      [{ role: 'principal', organization_id: 'school-a' }],
      [
        {
          id: 'own-draft-b',
          organization_id: 'school-b',
          is_published: false,
          created_by: 'u1',
        },
      ],
    );

    await expect(
      assertResourceReadable(prisma, { ...ctx, resourceId: 'own-draft-b' }),
    ).rejects.toThrow(NotFoundException);
  });

  it('refuses publish/grant on a school-B draft', async () => {
    const prisma = makePrisma(
      [{ role: 'principal', organization_id: 'school-a' }],
      [
        {
          id: 'draft-b',
          organization_id: 'school-b',
          is_published: false,
          created_by: 'someone-else',
        },
      ],
    );

    await expect(
      assertResourceManageable(prisma, {
        resourceId: 'draft-b',
        tenantId: 't1',
        userId: 'u1',
      }),
    ).rejects.toThrow(NotFoundException);
  });

  it('does not let authorship bypass the school predicate on publish/grant', async () => {
    const prisma = makePrisma(
      [{ role: 'principal', organization_id: 'school-a' }],
      [
        {
          id: 'own-draft-b',
          organization_id: 'school-b',
          is_published: false,
          created_by: 'u1',
        },
      ],
    );

    await expect(
      assertResourceManageable(prisma, {
        resourceId: 'own-draft-b',
        tenantId: 't1',
        userId: 'u1',
      }),
    ).rejects.toThrow(NotFoundException);
  });

  it('404s a no-school draft for a school-scoped manager who did not create it', async () => {
    const prisma = makePrisma(
      [{ role: 'principal', organization_id: 'school-b' }],
      [
        {
          id: 'draft-none',
          organization_id: null,
          is_published: false,
          created_by: 'school-a-teacher',
        },
      ],
    );

    await expect(
      assertResourceReadable(prisma, { ...ctx, resourceId: 'draft-none' }),
    ).rejects.toThrow(NotFoundException);
    await expect(
      assertResourceManageable(prisma, {
        resourceId: 'draft-none',
        tenantId: 't1',
        userId: 'u1',
      }),
    ).rejects.toThrow(NotFoundException);
  });

  it('does not let a school-scoped manager publish or grant on a no-school resource, even their own', async () => {
    const draft = {
      id: 'draft-none',
      organization_id: null,
      is_published: false,
    };
    for (const created_by of ['school-a-teacher', 'u1']) {
      const prisma = makePrisma(
        [{ role: 'principal', organization_id: 'school-a' }],
        [{ ...draft, created_by }],
      );
      await expect(
        assertResourceManageable(prisma, {
          resourceId: 'draft-none',
          tenantId: 't1',
          userId: 'u1',
        }),
      ).rejects.toThrow(NotFoundException);
    }
  });

  it('still lets a tenant-wide manager, or a tenant-wide creator, manage a no-school resource', async () => {
    for (const [role, created_by] of [
      ['principal', 'someone-else'],
      ['teacher', 'u1'],
    ]) {
      const prisma = makePrisma(
        [{ role }],
        [
          {
            id: 'draft-none',
            organization_id: null,
            is_published: false,
            created_by,
          },
        ],
      );
      await expect(
        assertResourceManageable(prisma, {
          resourceId: 'draft-none',
          tenantId: 't1',
          userId: 'u1',
        }),
      ).resolves.toBeUndefined();
    }
  });

  it('refuses to create a no-school resource for a school-scoped caller', async () => {
    const schoolScoped = makePrisma([
      { role: 'teacher', organization_id: 'school-a' },
    ]);
    await expect(
      assertMayCreateTenantWideResource(schoolScoped, 't1', 'u1'),
    ).rejects.toThrow(ForbiddenException);
    await expect(
      assertMayCreateTenantWideResource(
        makePrisma([{ role: 'teacher' }]),
        't1',
        'u1',
      ),
    ).resolves.toBeUndefined();
  });

  it('still admits a tenant-wide manager to a no-school draft', async () => {
    const prisma = makePrisma(
      [{ role: 'principal' }],
      [
        {
          id: 'draft-none',
          organization_id: null,
          is_published: false,
          created_by: 'someone-else',
        },
      ],
    );

    await expect(
      assertResourceReadable(prisma, { ...ctx, resourceId: 'draft-none' }),
    ).resolves.toEqual({ id: 'draft-none' });
  });

  it('still admits a school-scoped manager inside their own school', async () => {
    const prisma = makePrisma(
      [{ role: 'principal', organization_id: 'school-a' }],
      [
        {
          id: 'draft-a',
          organization_id: 'school-a',
          is_published: false,
          created_by: 'someone-else',
        },
      ],
    );

    await expect(
      assertResourceReadable(prisma, { ...ctx, resourceId: 'draft-a' }),
    ).resolves.toEqual({ id: 'draft-a' });
    await expect(
      assertResourceManageable(prisma, {
        resourceId: 'draft-a',
        tenantId: 't1',
        userId: 'u1',
      }),
    ).resolves.toBeUndefined();
  });

  it('reports manager authority per school, never as one tenant-wide flag', () => {
    expect(
      libraryManagerScope([
        { role: 'principal', organization_id: 'school-a' },
        { role: 'teacher', organization_id: 'school-b' },
      ]),
    ).toEqual({ tenantWide: false, organizationIds: ['school-a'] });
    expect(
      libraryManagerScope([{ role: 'principal', organization_id: null }]),
    ).toEqual({ tenantWide: true, organizationIds: [] });
  });
});
