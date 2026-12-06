import { ExecutionContext, ServiceUnavailableException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { UserRole } from '../auth/roles.decorator';
import { RolesGuard, type RoleScopedRequest } from '../auth/roles.guard';
import { MiscHouseholdStudentsController } from './misc-household-students.controller';

describe('Household finance capability-paired scope', () => {
  // RolesGuard decides from one per-request authorization snapshot
  // (feature 34 FR-014), built from the live profile, tenant, user, MFA and
  // session reads below; only user_roles varies per case.
  const prisma = {
    profiles: {
      findUnique: jest.fn().mockResolvedValue({
        tenant_id: 'tenant-1',
        organization_id: null,
        status: 'active',
        updated_at: new Date('2026-11-01T00:00:00Z'),
        must_change_password: false,
      }),
    },
    tenants: {
      findUnique: jest.fn().mockResolvedValue({
        status: 'active',
        is_active: true,
        subscription_status: 'active',
      }),
    },
    access_grants: { findMany: async () => [] },
    access_grant_revocations: { findMany: async () => [] },
    tenant_security_settings: {
      findUnique: jest.fn().mockResolvedValue({ require_mfa: false }),
    },
    public_users: {
      findFirst: jest.fn().mockResolvedValue({
        status: 'active',
        deleted_at: null,
        tenant_id: 'tenant-1',
      }),
    },
    user_sessions: { findMany: jest.fn().mockResolvedValue([]) },
    // SEC-005: the snapshot reads provider factor presence even without a session id.
    $queryRaw: jest.fn(),
    user_roles: { findMany: jest.fn(), findFirst: jest.fn() },
    organizations: { findMany: jest.fn(), findFirst: jest.fn() },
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
    prisma.$queryRaw.mockResolvedValue([{ has_verified_factor: false }]);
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

  it('fails closed when the provider factor read is unavailable (SEC-005)', async () => {
    prisma.user_roles.findMany.mockResolvedValue([
      { role: UserRole.FINANCE, tenant_id: 'tenant-1', organization_id: null },
    ]);
    prisma.$queryRaw.mockRejectedValueOnce(new Error('provider read failed'));
    const { request, execution } = context();

    await expect(guard.canActivate(execution)).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );
    expect(prisma.$queryRaw).toHaveBeenCalledTimes(1);
    expect(request).not.toHaveProperty('organizationScope');
  });
});
