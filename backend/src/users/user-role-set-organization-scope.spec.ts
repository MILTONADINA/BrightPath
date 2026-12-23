import { ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { replaceUserRoleSet } from './user-role-set-replacement.helper';
import { roleRemovalTxModels } from './users-assurance.spec-helper';

/**
 * INV-TENANCY-002 — PUT /user-roles/:id replaces a user's role SET.
 *
 * The replacement used to run tenant-wide: it deleted matching rows in EVERY
 * school of the tenant and created the replacements with no `organization_id`
 * at all — the tenant-wide grant — while the actor's own authority was read
 * with `tenant_id` alone.
 */
const SCHOOL_A = '11111111-1111-4111-8111-111111111111';
const SCHOOL_B = '22222222-2222-4222-8222-222222222222';

describe('replaceUserRoleSet organization scope (INV-TENANCY-002)', () => {
  const makeTx = (
    actorRows: { role: string; organization_id: string | null }[],
    targetRows: { role: string; organization_id: string | null }[],
  ) => {
    const deleteMany = jest.fn().mockResolvedValue({ count: 0 });
    const createMany = jest.fn().mockResolvedValue({ count: 0 });
    const findMany = jest.fn(async (args: any) => {
      if (args.where.user_id === 'actor-1') return actorRows;
      return targetRows.map((row, index) => ({
        id: `row-${index}`,
        role: row.role,
        tenant_id: 'tenant-1',
        organization_id: row.organization_id,
      }));
    });
    const tx = {
      // Removal ends assurance (F42 FR-016) and bumps authority (F36).
      ...roleRemovalTxModels(),
      $executeRaw: jest.fn().mockResolvedValue(1),
      profiles: {
        findFirst: jest.fn().mockResolvedValue({ id: 'target-1' }),
        updateMany: jest.fn(),
      },
      user_roles: { findMany, deleteMany, createMany },
    };
    return { tx, deleteMany, createMany, findMany };
  };

  const run = (tx: unknown, desired: string[], expected: string[]) =>
    replaceUserRoleSet({
      prisma: {
        $transaction: (cb: (client: unknown) => unknown) => cb(tx),
      } as unknown as PrismaService,
      tenantId: 'tenant-1',
      userId: 'target-1',
      actorUserId: 'actor-1',
      desired,
      expected,
    });

  it('deletes and creates ONLY inside the school the actor holds', async () => {
    const { tx, deleteMany, createMany } = makeTx(
      [{ role: 'admin', organization_id: SCHOOL_A }],
      [{ role: 'teacher', organization_id: SCHOOL_A }],
    );

    await run(tx, ['librarian'], ['teacher']);

    expect(deleteMany).toHaveBeenCalledWith({
      where: {
        user_id: 'target-1',
        tenant_id: 'tenant-1',
        organization_id: SCHOOL_A,
        role: { in: ['teacher'] },
      },
    });
    expect(createMany).toHaveBeenCalledWith({
      data: [
        {
          user_id: 'target-1',
          tenant_id: 'tenant-1',
          organization_id: SCHOOL_A,
          role: 'librarian',
        },
      ],
      skipDuplicates: true,
    });
  });

  it('never lets a school-scoped actor mint the tenant-wide grant', async () => {
    const { tx, createMany } = makeTx(
      [
        { role: 'admin', organization_id: SCHOOL_A },
        { role: 'admin', organization_id: SCHOOL_B },
      ],
      [],
    );

    await expect(run(tx, ['admin'], [])).rejects.toBeInstanceOf(
      ForbiddenException,
    );
    expect(createMany).not.toHaveBeenCalled();
  });

  it('reads the target current set through the same school window', async () => {
    const { tx, findMany } = makeTx(
      [{ role: 'admin', organization_id: SCHOOL_A }],
      [{ role: 'teacher', organization_id: SCHOOL_A }],
    );

    await run(tx, ['teacher'], ['teacher']);

    const currentRead = findMany.mock.calls.find(
      (call) => call[0].where.user_id === 'target-1',
    );
    expect(currentRead?.[0].where).toEqual(
      expect.objectContaining({ organization_id: SCHOOL_A }),
    );
  });

  it('leaves a tenant-wide actor operating tenant-wide (unchanged)', async () => {
    const { tx, deleteMany, createMany } = makeTx(
      [{ role: 'admin', organization_id: null }],
      [{ role: 'teacher', organization_id: null }],
    );

    await run(tx, ['librarian'], ['teacher']);

    expect(deleteMany).toHaveBeenCalledWith({
      where: {
        user_id: 'target-1',
        tenant_id: 'tenant-1',
        organization_id: null,
        role: { in: ['teacher'] },
      },
    });
    expect(createMany).toHaveBeenCalledWith({
      data: [
        {
          user_id: 'target-1',
          tenant_id: 'tenant-1',
          organization_id: null,
          role: 'librarian',
        },
      ],
      skipDuplicates: true,
    });
  });

  it('uses an explicit destination for a multi-school administrator', async () => {
    const { tx, createMany } = makeTx(
      [
        { role: 'admin', organization_id: SCHOOL_A },
        { role: 'admin', organization_id: SCHOOL_B },
      ],
      [],
    );

    await replaceUserRoleSet({
      prisma: {
        $transaction: (cb: (client: unknown) => unknown) => cb(tx),
      } as unknown as PrismaService,
      tenantId: 'tenant-1',
      userId: 'target-1',
      actorUserId: 'actor-1',
      desired: ['teacher'],
      expected: [],
      organizationId: SCHOOL_B,
    });

    expect(createMany).toHaveBeenCalledWith({
      data: [
        {
          user_id: 'target-1',
          tenant_id: 'tenant-1',
          organization_id: SCHOOL_B,
          role: 'teacher',
        },
      ],
      skipDuplicates: true,
    });
  });

  it('does not borrow an unrelated role row as a replacement destination', async () => {
    const { tx, createMany } = makeTx(
      [
        { role: 'admin', organization_id: SCHOOL_A },
        { role: 'teacher', organization_id: SCHOOL_B },
      ],
      [],
    );

    await expect(
      replaceUserRoleSet({
        prisma: {
          $transaction: (cb: (client: unknown) => unknown) => cb(tx),
        } as unknown as PrismaService,
        tenantId: 'tenant-1',
        userId: 'target-1',
        actorUserId: 'actor-1',
        desired: ['teacher'],
        expected: [],
        organizationId: SCHOOL_B,
      }),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(createMany).not.toHaveBeenCalled();
  });
});
