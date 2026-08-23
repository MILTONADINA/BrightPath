import { NotFoundException } from '@nestjs/common';
import {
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
      AND: Record<string, unknown>[];
    };

    expect(where.AND).toContainEqual({
      OR: [
        { organization_id: { in: ['school-a'] } },
        { organization_id: null },
      ],
    });
    // Drafts are admitted only inside the school they actually manage.
    const readable = where.AND[where.AND.length - 1] as {
      OR: Record<string, unknown>[];
    };
    expect(readable.OR).toContainEqual({ is_published: true });
    expect(readable.OR).toContainEqual({
      organization_id: { in: ['school-a'] },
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

  it('still admits the manager inside their own school', async () => {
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
