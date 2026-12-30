import { ForbiddenException } from '@nestjs/common';
import type { PrismaService } from '../prisma/prisma.service';
import type { RoleScopedRequest } from '../auth/roles.guard';
import {
  universityAuthorizationContext,
  universityOrganizationWhere,
} from './university-authorization-context.helper';
import { UniversityFacultyService } from './university-faculty.service';
import { UniversityDepartmentsService } from './university-departments.service';

describe('university authorization snapshot', () => {
  it('copies and freezes the guard-produced subject, tenant, grants, and scope', () => {
    const request = {
      user: { sub: 'user-a', tenant_id: 'tenant-a' },
      userRoles: ['admin'],
      authorizedRoleRows: [{ role: 'admin', organization_id: 'org-a' }],
    } as RoleScopedRequest;

    const context = universityAuthorizationContext(request);
    request.user!.tenant_id = 'tenant-b';
    request.authorizedRoleRows![0].organization_id = 'org-b';

    expect(context).toEqual({
      tenantId: 'tenant-a',
      userId: 'user-a',
      roleRows: [{ role: 'admin', organization_id: 'org-a' }],
      organizationScope: {
        tenantWide: false,
        organizationIds: ['org-a'],
      },
    });
    expect(Object.isFrozen(context)).toBe(true);
    expect(Object.isFrozen(context.roleRows)).toBe(true);
    expect(Object.isFrozen(context.roleRows[0])).toBe(true);
    expect(Object.isFrozen(context.organizationScope)).toBe(true);
    expect(Object.isFrozen(context.organizationScope.organizationIds)).toBe(
      true,
    );
  });

  it('fails closed when the guard did not produce paired role rows', () => {
    expect(() =>
      universityAuthorizationContext({
        user: { sub: 'user-a', tenant_id: 'tenant-a' },
        userRoles: ['admin'] as never,
      }),
    ).toThrow(ForbiddenException);
  });

  it('pairs an organization-scoped admin grant with faculty and department reads', async () => {
    const prisma = {
      faculties: { findMany: jest.fn().mockResolvedValue([]) },
      academic_departments: { findMany: jest.fn().mockResolvedValue([]) },
      // Feature 62 FR-015: org-a is an operational leaf of tenant-a.
      organizations: {
        findMany: jest.fn().mockResolvedValue([{ id: 'org-a' }]),
      },
    } as unknown as PrismaService;
    const context = universityAuthorizationContext({
      user: { sub: 'admin-a', tenant_id: 'tenant-a' },
      userRoles: ['admin'] as never,
      authorizedRoleRows: [{ role: 'admin', organization_id: 'org-a' }],
    });

    await new UniversityFacultyService(prisma).getFaculties(context);
    await new UniversityDepartmentsService(prisma).getDepartments(context);

    expect(prisma.faculties.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          tenant_id: 'tenant-a',
          organization_id: { in: ['org-a'] },
        }),
      }),
    );
    expect(prisma.academic_departments.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          tenant_id: 'tenant-a',
          faculties: {
            tenant_id: 'tenant-a',
            organization_id: { in: ['org-a'] },
          },
        }),
      }),
    );
    expect(universityOrganizationWhere(context)).toEqual({
      organization_id: { in: ['org-a'] },
    });
  });
});
