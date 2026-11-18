import { ForbiddenException, NotFoundException } from '@nestjs/common';
import {
  resolveRoleForMutationInOrganization,
  resolveRoleReplacement,
} from './role-mutation-policy';
import { updateRoleContextWithCeiling } from './role-context-update.helper';
import { ROLE_CONTEXT_RESPONSE_SELECT } from './role-context-response.mapper';

/**
 * INV-TENANCY-002 — PATCH /auth/roles/contexts/:id addresses a `user_roles` row
 * by PRIMARY KEY, so `tenant_id` was the only thing between a school-A admin and
 * a school-B role row: the PATCH demoted another school's HOD on school-A
 * authority. Both the read and the ceiling now resolve in the ROW'S school.
 */
describe('role mutation policy — organization scope', () => {
  const makePrisma = (
    contextRow: { role: string; organization_id: string | null } | null,
    actorRows: { role: string; organization_id: string | null }[],
  ) =>
    ({
      user_roles: {
        findFirst: jest.fn().mockResolvedValue(contextRow),
        findMany: jest.fn().mockResolvedValue(actorRows),
      },
    }) as never;

  // The row deliberately holds a role the actor COULD mutate in their own
  // school (teacher, level 60 vs admin 35), so the only thing that can refuse
  // this is the school comparison — not the hierarchy ceiling.
  it('refuses a school-A admin rewriting a school-B role row', async () => {
    const prisma = makePrisma(
      { role: 'teacher', organization_id: 'school-b' },
      [{ role: 'admin', organization_id: 'school-a' }],
    );

    await expect(
      resolveRoleReplacement(prisma, 't1', 'admin-a', 'ctx-1', 'librarian'),
    ).rejects.toThrow(ForbiddenException);
  });

  it('also refuses a metadata-only PATCH against another school', async () => {
    const prisma = makePrisma(
      { role: 'teacher', organization_id: 'school-b' },
      [{ role: 'admin', organization_id: 'school-a' }],
    );

    await expect(
      updateRoleContextWithCeiling(prisma, 't1', 'admin-a', 'ctx-1', {
        title: 'Department lead',
      }),
    ).rejects.toThrow(ForbiddenException);
  });

  it('reads the row organization so the school can be compared at all', async () => {
    const prisma = makePrisma(
      { role: 'teacher', organization_id: 'school-a' },
      [{ role: 'admin', organization_id: 'school-a' }],
    );

    await resolveRoleReplacement(prisma, 't1', 'admin-a', 'ctx-1', 'teacher');

    const select = (
      prisma as unknown as { user_roles: { findFirst: jest.Mock } }
    ).user_roles.findFirst.mock.calls[0][0].select;
    expect(select).toEqual({ role: true, organization_id: true });
  });

  it('allows the mutation when the authority comes from the same school', async () => {
    const prisma = makePrisma(
      { role: 'teacher', organization_id: 'school-a' },
      [{ role: 'admin', organization_id: 'school-a' }],
    );

    await expect(
      resolveRoleReplacement(prisma, 't1', 'admin-a', 'ctx-1', 'librarian'),
    ).resolves.toEqual({
      currentRole: 'teacher',
      nextRole: 'librarian',
      organizationId: 'school-a',
    });
  });

  it('keeps a tenant-wide grant (organization_id IS NULL) working', async () => {
    const prisma = makePrisma({ role: 'teacher', organization_id: null }, [
      { role: 'admin', organization_id: null },
    ]);

    await expect(
      resolveRoleReplacement(prisma, 't1', 'admin-1', 'ctx-1', 'librarian'),
    ).resolves.toEqual({
      currentRole: 'teacher',
      nextRole: 'librarian',
      organizationId: null,
    });
  });

  it('pins a metadata-only PATCH to the authorized organization in the write', async () => {
    const updateMany = jest.fn().mockResolvedValue({ count: 1 });
    const findFirst = jest.fn().mockResolvedValue({ id: 'ctx-1' });
    const prisma = {
      user_roles: {
        findFirst: jest.fn().mockResolvedValue({
          role: 'teacher',
          organization_id: 'school-a',
        }),
        findMany: jest
          .fn()
          .mockResolvedValue([{ role: 'admin', organization_id: 'school-a' }]),
      },
      $transaction: jest.fn((callback) =>
        callback({ user_roles: { updateMany, findFirst } }),
      ),
    } as never;

    await updateRoleContextWithCeiling(prisma, 't1', 'admin-a', 'ctx-1', {
      title: 'Department lead',
    });

    expect(updateMany).toHaveBeenCalledWith({
      where: {
        id: 'ctx-1',
        tenant_id: 't1',
        role: 'teacher',
        organization_id: 'school-a',
      },
      data: { title: 'Department lead' },
    });
    expect(findFirst).toHaveBeenCalledWith({
      where: { id: 'ctx-1', tenant_id: 't1' },
      select: ROLE_CONTEXT_RESPONSE_SELECT,
    });
  });

  it('refuses a school-scoped actor rewriting a TENANT-WIDE grant', async () => {
    const prisma = makePrisma({ role: 'teacher', organization_id: null }, [
      { role: 'admin', organization_id: 'school-a' },
    ]);

    await expect(
      resolveRoleReplacement(prisma, 't1', 'admin-a', 'ctx-1', 'librarian'),
    ).rejects.toThrow(ForbiddenException);
  });

  it('still 404s an out-of-tenant role context', async () => {
    const prisma = makePrisma(null, [{ role: 'admin', organization_id: null }]);

    await expect(
      resolveRoleReplacement(prisma, 't1', 'admin-1', 'ctx-1', 'teacher'),
    ).rejects.toThrow(NotFoundException);
  });

  it('resolveRoleForMutationInOrganization refuses authority from another school', async () => {
    const prisma = makePrisma(null, [
      { role: 'admin', organization_id: 'school-a' },
    ]);

    await expect(
      resolveRoleForMutationInOrganization(
        prisma,
        't1',
        'admin-a',
        'teacher',
        'school-b',
      ),
    ).rejects.toThrow(ForbiddenException);
    await expect(
      resolveRoleForMutationInOrganization(
        prisma,
        't1',
        'admin-a',
        'teacher',
        'school-a',
      ),
    ).resolves.toBe('teacher');
  });
});
