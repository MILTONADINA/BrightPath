import { ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { UserRole } from '../auth/roles.decorator';
import { RolesGuard, type RoleScopedRequest } from '../auth/roles.guard';
import { MiscHouseholdStudentsController } from './misc-household-students.controller';

describe('Household finance capability-paired scope', () => {
  const prisma = {
    user_roles: { findMany: jest.fn(), findFirst: jest.fn() },
    organizations: { findMany: jest.fn() },
    schools: { findMany: jest.fn() },
  };
  const guard = new RolesGuard(new Reflector(), prisma as never);

  function context(): {
    request: RoleScopedRequest;
    execution: ExecutionContext;
  } {
    const request = {
      user: { sub: 'finance-1', tenant_id: 'tenant-1' },
      headers: {},
      query: {},
      params: { householdId: 'household-1' },
      body: { studentId: 'student-1' },
    } as RoleScopedRequest;
    return {
      request,
      execution: {
        switchToHttp: () => ({ getRequest: () => request }),
        getHandler: () => MiscHouseholdStudentsController.prototype.linkStudent,
        getClass: () => MiscHouseholdStudentsController,
      } as unknown as ExecutionContext,
    };
  }

  beforeEach(() => {
    jest.clearAllMocks();
    prisma.user_roles.findFirst.mockResolvedValue(null);
    prisma.organizations.findMany.mockResolvedValue([]);
    prisma.schools.findMany.mockResolvedValue([]);
  });

  it.each([
    UserRole.FINANCE,
    UserRole.BURSAR,
    UserRole.PRINCIPAL,
    UserRole.ADMIN,
  ])('keeps %s@A paired and ignores TEACHER@B', async (financeRole) => {
    prisma.user_roles.findMany.mockResolvedValue([
      {
        role: financeRole,
        tenant_id: 'tenant-1',
        organization_id: 'school-a',
      },
      {
        role: UserRole.TEACHER,
        tenant_id: 'tenant-1',
        organization_id: 'school-b',
      },
    ]);
    const { request, execution } = context();

    await expect(guard.canActivate(execution)).resolves.toBe(true);
    expect(request.organizationScope).toEqual({
      tenantWide: false,
      organizationIds: ['school-a'],
    });
  });

  it('preserves NULL-scoped tenant-wide finance authority', async () => {
    prisma.user_roles.findMany.mockResolvedValue([
      {
        role: UserRole.FINANCE,
        tenant_id: 'tenant-1',
        organization_id: null,
      },
    ]);
    const { request, execution } = context();

    await expect(guard.canActivate(execution)).resolves.toBe(true);
    expect(request.organizationScope).toEqual({
      tenantWide: true,
      organizationIds: [],
    });
  });
});
