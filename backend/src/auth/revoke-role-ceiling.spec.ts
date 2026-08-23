import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { assertActorCanRevokeRoleContext } from './revoke-role-ceiling';
import { PrismaService } from '../prisma/prisma.service';

/**
 * INV-TENANCY-002 — DELETE /auth/roles/contexts/:id addresses the row by
 * primary key. `tenant_id` alone let a school-A admin delete school-B's staff
 * role rows (they share the tenant), locking that school's teachers/HODs out.
 */
describe('assertActorCanRevokeRoleContext (school scope)', () => {
  const SCHOOL_A = '11111111-1111-1111-1111-111111111111';
  const SCHOOL_B = '22222222-2222-2222-2222-222222222222';

  function mockPrisma(
    target: { role: string; organization_id: string | null } | null,
    actorRows: Array<{ role: string; organization_id: string | null }>,
  ) {
    return {
      user_roles: {
        findFirst: jest.fn().mockResolvedValue(target),
        findMany: jest.fn().mockResolvedValue(actorRows),
      },
    } as unknown as PrismaService;
  }

  it('refuses a school-A admin revoking a school-B role row', async () => {
    const prisma = mockPrisma({ role: 'teacher', organization_id: SCHOOL_B }, [
      { role: 'admin', organization_id: SCHOOL_A },
    ]);

    await expect(
      assertActorCanRevokeRoleContext(prisma, 't-1', 'actor-1', 'rc-b'),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('refuses a school-scoped admin revoking a TENANT-WIDE role row', async () => {
    const prisma = mockPrisma({ role: 'teacher', organization_id: null }, [
      { role: 'admin', organization_id: SCHOOL_A },
    ]);

    await expect(
      assertActorCanRevokeRoleContext(prisma, 't-1', 'actor-1', 'rc-tenant'),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('allows a school-A admin revoking a school-A role row', async () => {
    const prisma = mockPrisma({ role: 'teacher', organization_id: SCHOOL_A }, [
      { role: 'admin', organization_id: SCHOOL_A },
    ]);

    await expect(
      assertActorCanRevokeRoleContext(prisma, 't-1', 'actor-1', 'rc-a'),
    ).resolves.toEqual({ role: 'teacher', organizationId: SCHOOL_A });
  });

  it('keeps a tenant-wide admin (legacy NULL role row) reaching every school', async () => {
    const prisma = mockPrisma({ role: 'teacher', organization_id: SCHOOL_B }, [
      { role: 'admin', organization_id: null },
    ]);

    await expect(
      assertActorCanRevokeRoleContext(prisma, 't-1', 'actor-1', 'rc-b'),
    ).resolves.toEqual({ role: 'teacher', organizationId: SCHOOL_B });
  });

  it('still enforces the ROLE ceiling inside the same school', async () => {
    const prisma = mockPrisma({ role: 'owner', organization_id: SCHOOL_A }, [
      { role: 'admin', organization_id: SCHOOL_A },
    ]);

    await expect(
      assertActorCanRevokeRoleContext(prisma, 't-1', 'actor-1', 'rc-owner'),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('404s a row outside the caller tenant', async () => {
    const prisma = mockPrisma(null, [{ role: 'admin', organization_id: null }]);

    await expect(
      assertActorCanRevokeRoleContext(prisma, 't-1', 'actor-1', 'rc-x'),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('fails closed on a missing actor or tenant (no unfiltered lookup)', async () => {
    const prisma = mockPrisma({ role: 'teacher', organization_id: null }, []);

    await expect(
      assertActorCanRevokeRoleContext(prisma, '', 'actor-1', 'rc-1'),
    ).rejects.toBeInstanceOf(ForbiddenException);
    await expect(
      assertActorCanRevokeRoleContext(prisma, 't-1', '', 'rc-1'),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(prisma.user_roles.findFirst).not.toHaveBeenCalled();
  });
});
