import { ExecutionContext, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { APP_ROLES } from '../auth/app-roles';
import { ROLES_KEY } from '../auth/roles.decorator';
import { RolesGuard, type RoleScopedRequest } from '../auth/roles.guard';
import { PrismaService } from '../prisma/prisma.service';
import { FinanceStudentRecordGuard } from './finance-student-record.guard';

const SCHOOL_A = '11111111-1111-4111-8111-111111111111';
const SCHOOL_B = '22222222-2222-4222-8222-222222222222';
const TENANT = '33333333-3333-4333-8333-333333333333';
const STUDENT = '44444444-4444-4444-8444-444444444444';
const USER = '55555555-5555-4555-8555-555555555555';

describe('FinanceStudentRecordGuard role-row pairing (INV-TENANCY-002)', () => {
  const prisma = {
    user_roles: { findMany: jest.fn(), findFirst: jest.fn() },
    organizations: { findMany: jest.fn(), findFirst: jest.fn() },
    schools: { findMany: jest.fn() },
    students: { findFirst: jest.fn() },
    guardians: { findFirst: jest.fn() },
    // FR-014 (ADR-006): RolesGuard decides from one per-request snapshot of
    // the live principal; these are the reads it builds from (an active
    // user in an active tenant with no MFA or session revocation).
    profiles: {
      findUnique: jest.fn(async () => ({
        tenant_id: TENANT,
        organization_id: null,
        status: 'active',
        updated_at: new Date('2026-11-01T00:00:00Z'),
        must_change_password: false,
      })),
    },
    tenants: {
      findUnique: jest.fn(async () => ({
        status: 'active',
        is_active: true,
        subscription_status: 'active',
      })),
    },
    tenant_security_settings: {
      findUnique: jest.fn(async () => ({ require_mfa: false })),
    },
    user_mfa: { findFirst: jest.fn(async () => null) },
    user_sessions: {
      findMany: jest.fn(async () => []),
      findFirst: jest.fn(async () => null),
    },
    public_users: {
      findFirst: jest.fn(async () => ({
        status: 'active',
        deleted_at: null,
        tenant_id: TENANT,
      })),
    },
  };
  const reflector = {
    getAllAndOverride: jest.fn((key: string) =>
      key === ROLES_KEY
        ? [
            APP_ROLES.ADMIN,
            APP_ROLES.FINANCE,
            APP_ROLES.BURSAR,
            APP_ROLES.PARENT,
            APP_ROLES.STUDENT,
          ]
        : undefined,
    ),
  } as unknown as Reflector;
  const rolesGuard = new RolesGuard(
    reflector,
    prisma as unknown as PrismaService,
  );
  const recordGuard = new FinanceStudentRecordGuard(
    prisma as unknown as PrismaService,
  );

  function context() {
    const request = {
      user: { sub: USER, tenant_id: TENANT },
      headers: {},
      query: {},
      body: {},
      params: { studentId: STUDENT },
    } as RoleScopedRequest;
    const executionContext = {
      switchToHttp: () => ({ getRequest: () => request }),
      getHandler: () => ({}),
      getClass: () => ({}),
    } as ExecutionContext;
    return { executionContext, request };
  }

  async function authorize(roleRows: object[]) {
    prisma.user_roles.findMany.mockResolvedValue(roleRows);
    const built = context();
    await rolesGuard.canActivate(built.executionContext);
    return built;
  }

  beforeEach(() => {
    jest.clearAllMocks();
    prisma.user_roles.findFirst.mockResolvedValue(null);
    prisma.organizations.findMany.mockResolvedValue([]);
    prisma.schools.findMany.mockResolvedValue([]);
    prisma.students.findFirst.mockResolvedValue({
      id: STUDENT,
      organization_id: SCHOOL_B,
      profile_id: 'different-user',
    });
    prisma.guardians.findFirst.mockResolvedValue(null);
  });

  it('denies ADMIN@A plus an unrelated PARENT@B for an arbitrary B student', async () => {
    const { executionContext } = await authorize([
      { role: APP_ROLES.ADMIN, tenant_id: TENANT, organization_id: SCHOOL_A },
      { role: APP_ROLES.PARENT, tenant_id: TENANT, organization_id: SCHOOL_B },
    ]);

    await expect(
      recordGuard.canActivate(executionContext),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('denies ADMIN@A plus STUDENT@B for another B student', async () => {
    const { executionContext } = await authorize([
      { role: APP_ROLES.ADMIN, tenant_id: TENANT, organization_id: SCHOOL_A },
      { role: APP_ROLES.STUDENT, tenant_id: TENANT, organization_id: SCHOOL_B },
    ]);

    await expect(
      recordGuard.canActivate(executionContext),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('allows a staff row in the target school and narrows the downstream scope', async () => {
    const { executionContext, request } = await authorize([
      { role: APP_ROLES.ADMIN, tenant_id: TENANT, organization_id: SCHOOL_B },
      { role: APP_ROLES.PARENT, tenant_id: TENANT, organization_id: SCHOOL_A },
    ]);

    await expect(recordGuard.canActivate(executionContext)).resolves.toBe(true);
    expect(request.organizationScope).toEqual({
      tenantWide: false,
      organizationIds: [SCHOOL_B],
    });
    expect(prisma.guardians.findFirst).not.toHaveBeenCalled();
  });

  it('allows a linked PARENT@B despite unrelated ADMIN@A and narrows scope', async () => {
    prisma.guardians.findFirst.mockResolvedValue({ id: 'guardian-1' });
    const { executionContext, request } = await authorize([
      { role: APP_ROLES.ADMIN, tenant_id: TENANT, organization_id: SCHOOL_A },
      { role: APP_ROLES.PARENT, tenant_id: TENANT, organization_id: SCHOOL_B },
    ]);

    await expect(recordGuard.canActivate(executionContext)).resolves.toBe(true);
    expect(request.organizationScope).toEqual({
      tenantWide: false,
      organizationIds: [SCHOOL_B],
    });
  });

  it('allows STUDENT@B only for the student owned by that auth identity', async () => {
    prisma.students.findFirst.mockResolvedValue({
      id: STUDENT,
      organization_id: SCHOOL_B,
      profile_id: USER,
    });
    const { executionContext, request } = await authorize([
      { role: APP_ROLES.ADMIN, tenant_id: TENANT, organization_id: SCHOOL_A },
      { role: APP_ROLES.STUDENT, tenant_id: TENANT, organization_id: SCHOOL_B },
    ]);

    await expect(recordGuard.canActivate(executionContext)).resolves.toBe(true);
    expect(request.organizationScope?.organizationIds).toEqual([SCHOOL_B]);
  });

  it('allows a tenant-wide staff row but still narrows the record read to B', async () => {
    const { executionContext, request } = await authorize([
      { role: APP_ROLES.BURSAR, tenant_id: TENANT, organization_id: null },
    ]);

    await expect(recordGuard.canActivate(executionContext)).resolves.toBe(true);
    expect(request.organizationScope).toEqual({
      tenantWide: false,
      organizationIds: [SCHOOL_B],
    });
  });

  it.each([APP_ROLES.PLATFORM_ADMIN, APP_ROLES.VENDOR])(
    'does not turn the low-ranked %s role into a finance record capability',
    async (role) => {
      const { executionContext, request } = context();
      request.authorizedRoleRows = [
        { role, tenant_id: TENANT, organization_id: SCHOOL_B },
      ];

      await expect(
        recordGuard.canActivate(executionContext),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(request.organizationScope).toBeUndefined();
    },
  );
});
