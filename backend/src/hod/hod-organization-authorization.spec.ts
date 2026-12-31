import { ConflictException, ForbiddenException } from '@nestjs/common';
import { AuditService } from '../audit/audit.service';
import { PrismaService } from '../prisma/prisma.service';
import { HodAnalyticsController } from './hod-analytics.controller';
import { HodAnnouncementsController } from './hod-announcements.controller';
import { findCallerHodDepartment } from './hod-capabilities.helper';
import { createScopedDepartmentDelegation } from './hod-delegate-membership.helper';
import { HodDelegationsController } from './hod-delegations.controller';
import { HodGradesService } from './hod-grades.service';
import { assertHeadsDepartment } from './hod-headship';
import { HodController } from './hod.controller';

/**
 * Feature 13 FR-002: the verification capability (BP-GRADE-APPROVE-001 grant)
 * is proven in hod-grade-verify-capability.FR-002.spec.ts. This suite pins the
 * headship / delegation / school NARROWING that runs after it, so the grant
 * read is stubbed as held here and exercised for real in that spec.
 */
jest.mock('./hod-grade-verify-capability.helper', () => ({
  ...jest.requireActual<object>('./hod-grade-verify-capability.helper'),
  // The grant read answers "held"; these mocks do not apply the school
  // predicate, which the FR-002 spec's predicate-applying fake proves.
  requireGradeReviewSchools: jest.fn().mockResolvedValue(['held-school']),
}));

const TENANT = 'tenant-1';
const ORG_A = 'organization-a';
const ORG_B = 'organization-b';
const DEPT_A = 'department-a';
const DEPT_B = 'department-b';
const ADMIN_A = [{ role: 'admin', organization_id: ORG_A }];

function department(id: string, organizationId: string) {
  return {
    id,
    name: id,
    organization_id: organizationId,
    head_of_department_id: null,
  };
}

describe('HOD organization-aware authorization (R123 U011)', () => {
  it('INV-TENANCY-002/003 refuses an admin role row from another school', async () => {
    const prisma = {
      departments: {
        findFirst: jest.fn().mockResolvedValue(department(DEPT_B, ORG_B)),
      },
      staff: { findFirst: jest.fn() },
    } as unknown as PrismaService;

    await expect(
      assertHeadsDepartment(
        prisma,
        DEPT_B,
        TENANT,
        'admin-user',
        ['admin'],
        ADMIN_A,
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect((prisma as any).staff.findFirst).not.toHaveBeenCalled();
  });

  it('threads route-authorizing rows through every HOD controller family', async () => {
    const hod = {
      findHodDepartment: jest.fn(),
      getCapabilities: jest.fn(),
      findDepartmentById: jest.fn(),
      findPendingGrades: jest.fn(),
      verifyGrades: jest.fn(),
      findDepartmentAnnouncements: jest.fn(),
    };
    const analytics = { coursesList: jest.fn() };
    const staff = {};
    const request = {
      user: { sub: 'admin-user', tenant_id: TENANT },
      userRoles: ['admin'],
      authorizedRoleRows: ADMIN_A,
    } as any;

    new HodController(hod as any).findMyDepartment(request);
    new HodController(hod as any).capabilities(request);
    new HodController(hod as any).findDepartment(DEPT_A, request);
    const delegations = new HodDelegationsController(hod as any);
    delegations.findPendingGrades(DEPT_A, request);
    delegations.verifyGrades({ gradeIds: ['grade-a'] }, request);
    new HodAnnouncementsController(hod as any).find(DEPT_A, request);
    new HodAnalyticsController(analytics as any, staff as any).coursesList(
      DEPT_A,
      request,
    );

    expect(hod.findHodDepartment).toHaveBeenCalledWith(
      'admin-user',
      TENANT,
      ['admin'],
      ADMIN_A,
    );
    expect(hod.getCapabilities).toHaveBeenCalledWith(
      'admin-user',
      TENANT,
      ADMIN_A,
    );
    expect(hod.findDepartmentById).toHaveBeenCalledWith(
      DEPT_A,
      TENANT,
      expect.objectContaining({ roleRows: ADMIN_A }),
    );
    expect(hod.findPendingGrades).toHaveBeenCalledWith(
      DEPT_A,
      TENANT,
      expect.objectContaining({ roleRows: ADMIN_A }),
    );
    expect(hod.verifyGrades).toHaveBeenCalledWith(
      ['grade-a'],
      'admin-user',
      TENANT,
      ['admin'],
      ADMIN_A,
    );
    expect(hod.findDepartmentAnnouncements).toHaveBeenCalledWith(
      DEPT_A,
      'admin-user',
      TENANT,
      expect.objectContaining({ roleRows: ADMIN_A }),
    );
    expect(analytics.coursesList).toHaveBeenCalledWith(
      'admin-user',
      DEPT_A,
      ['admin'],
      ADMIN_A,
    );
  });

  it('INV-AUTHZ-002 authorizes every grade before a bulk verify write', async () => {
    const prisma = {
      grades: {
        findMany: jest.fn().mockResolvedValue([
          { id: 'grade-a', subjects: { department_id: DEPT_A } },
          { id: 'grade-b', subjects: { department_id: DEPT_B } },
        ]),
        updateMany: jest.fn(),
      },
      departments: {
        findFirst: jest.fn(({ where }) =>
          Promise.resolve(
            where.id === DEPT_A
              ? department(DEPT_A, ORG_A)
              : department(DEPT_B, ORG_B),
          ),
        ),
      },
      staff: { findFirst: jest.fn() },
      department_delegations: { findMany: jest.fn() },
    } as unknown as PrismaService;
    const service = new HodGradesService(prisma, {
      log: jest.fn(),
    } as unknown as AuditService);

    await expect(
      service.verifyGrades(
        ['grade-a', 'grade-b'],
        'admin-user',
        TENANT,
        ['admin'],
        ADMIN_A,
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect((prisma as any).departments.findFirst).toHaveBeenCalledTimes(2);
    expect((prisma as any).grades.updateMany).not.toHaveBeenCalled();
  });

  it('keeps the target department predicate on privileged pending queues', async () => {
    const prisma = {
      departments: {
        findFirst: jest.fn().mockResolvedValue(department(DEPT_A, ORG_A)),
      },
      grades: { findMany: jest.fn().mockResolvedValue([]) },
    } as unknown as PrismaService;
    const service = new HodGradesService(prisma, {
      log: jest.fn(),
    } as unknown as AuditService);

    await service.findPendingGrades(DEPT_A, TENANT, {
      userId: 'admin-user',
      roles: ['admin'],
      roleRows: ADMIN_A,
    });

    expect((prisma as any).grades.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          tenant_id: TENANT,
          subjects: { is: { department_id: DEPT_A } },
        }),
      }),
    );
  });

  it('keeps the target department predicate on pending-grade stats', async () => {
    const prisma = {
      departments: {
        findFirst: jest.fn().mockResolvedValue(department(DEPT_A, ORG_A)),
      },
      staff: { count: jest.fn().mockResolvedValue(1) },
      department_delegations: { count: jest.fn().mockResolvedValue(0) },
      grades: { count: jest.fn().mockResolvedValue(2) },
    } as unknown as PrismaService;
    const service = new HodGradesService(prisma, {
      log: jest.fn(),
    } as unknown as AuditService);

    await service.getStats(DEPT_A, TENANT);

    expect((prisma as any).grades.count).toHaveBeenCalledWith({
      where: {
        deleted_at: null,
        tenant_id: TENANT,
        verified_at: null,
        subjects: { is: { department_id: DEPT_A } },
        AND: [
          {
            OR: [
              { organization_id: { in: [ORG_A] } },
              {
                organization_id: null,
                class_sections: {
                  is: {
                    OR: [
                      { classes: { organization_id: { in: [ORG_A] } } },
                      { programs: { organization_id: { in: [ORG_A] } } },
                    ],
                  },
                },
              },
            ],
          },
        ],
      },
    });
  });

  it('bootstraps an admin only inside the role-row school', async () => {
    const only = department(DEPT_A, ORG_A);
    const prisma = {
      staff: { findFirst: jest.fn().mockResolvedValue(null) },
      departments: { findMany: jest.fn().mockResolvedValue([only]) },
    } as unknown as PrismaService;

    await expect(
      findCallerHodDepartment(prisma, 'admin-user', TENANT, ['admin'], ADMIN_A),
    ).resolves.toEqual(only);
    expect((prisma as any).departments.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          tenant_id: TENANT,
          organization_id: { in: [ORG_A] },
        },
        take: 2,
      }),
    );
  });

  it('reports an explicit conflict when a singular bootstrap is ambiguous', async () => {
    const prisma = {
      staff: { findFirst: jest.fn().mockResolvedValue(null) },
      departments: {
        findMany: jest
          .fn()
          .mockResolvedValue([
            department(DEPT_A, ORG_A),
            department('department-a-2', ORG_A),
          ]),
      },
    } as unknown as PrismaService;

    await expect(
      findCallerHodDepartment(prisma, 'admin-user', TENANT, ['admin'], ADMIN_A),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('requires the delegation target to be active staff in the target school and department', async () => {
    const target = department(DEPT_A, ORG_A);
    const prisma = {
      departments: { findFirst: jest.fn().mockResolvedValue(target) },
      staff: { findFirst: jest.fn().mockResolvedValue(null) },
      department_delegations: { findFirst: jest.fn(), create: jest.fn() },
    } as unknown as PrismaService;

    await expect(
      createScopedDepartmentDelegation(
        prisma,
        {
          tenant_id: TENANT,
          department_id: DEPT_A,
          delegator_id: 'admin-user',
          delegate_id: 'foreign-staff-user',
          permission_scope: { permission: 'verify_grades' },
          permission_key: 'verify_grades',
        },
        { userId: 'admin-user', roles: ['admin'], roleRows: ADMIN_A },
      ),
    ).rejects.toThrow(
      'Delegate must be active staff in the target department and school',
    );
    expect((prisma as any).staff.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          tenant_id: TENANT,
          organization_id: ORG_A,
          user_id: 'foreign-staff-user',
        }),
      }),
    );
    expect(
      (prisma as any).department_delegations.create,
    ).not.toHaveBeenCalled();
  });
});
