import { ForbiddenException } from '@nestjs/common';
import { APP_ROLES } from '../auth/app-roles';
import { PrismaService } from '../prisma/prisma.service';
import {
  assertStudentClassInfoAccess,
  resolveParentReadOrganizationIds,
} from './parents-access-scope.helper';

const TENANT = 'tenant-1';

/**
 * Only the members these paths call are supplied. Object.create keeps the fake
 * PrismaService-shaped without a cast.
 */
function fakePrisma(roleRows: unknown[]) {
  return Object.assign(Object.create(PrismaService.prototype), {
    user_roles: { findMany: jest.fn().mockResolvedValue(roleRows) },
    students: {
      findFirst: jest.fn().mockResolvedValue({ organization_id: 'school-b' }),
    },
    guardians: { findFirst: jest.fn().mockResolvedValue(null) },
    staff: { findFirst: jest.fn().mockResolvedValue(null) },
  });
}

describe('parent read scope: direct paths', () => {
  it('refuses an incomplete request before any role lookup', async () => {
    const prisma = fakePrisma([]);

    await expect(
      resolveParentReadOrganizationIds(prisma, '', 'parent-1', TENANT),
    ).rejects.toThrow(ForbiddenException);
    expect(prisma.user_roles.findMany).not.toHaveBeenCalled();
  });

  it('lets a parent read their own record without any role lookup', async () => {
    const prisma = fakePrisma([]);

    await expect(
      resolveParentReadOrganizationIds(prisma, 'parent-1', 'parent-1', TENANT),
    ).resolves.toBeUndefined();
    expect(prisma.user_roles.findMany).not.toHaveBeenCalled();
  });

  it('admits a principal of the learner school through class info without a guardian link', async () => {
    const prisma = fakePrisma([
      { role: APP_ROLES.PRINCIPAL, organization_id: 'school-b' },
    ]);

    await expect(
      assertStudentClassInfoAccess(prisma, 'staff-1', TENANT, 's1'),
    ).resolves.toBeUndefined();
    expect(prisma.guardians.findFirst).not.toHaveBeenCalled();
  });

  it('refuses a principal of a different school for class info', async () => {
    const prisma = fakePrisma([
      { role: APP_ROLES.PRINCIPAL, organization_id: 'school-a' },
    ]);

    await expect(
      assertStudentClassInfoAccess(prisma, 'staff-1', TENANT, 's1'),
    ).rejects.toThrow(ForbiddenException);
  });
});
