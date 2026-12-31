import { ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { getScopedDashboardStats } from './analytics-dashboard-stats.helper';
import {
  assertAnalyticsClassSectionAccess,
  assertAnalyticsStudentAccess,
  type AnalyticsAccessContext,
} from './analytics-access-scope.helper';
import { getScopedNetworkAnalytics } from './network-analytics-scope.helper';
import { StatsTenantAnalyticsService } from './stats-tenant-analytics.service';
import { DASHBOARD_STATS_ROLES } from './dashboard-stats-roles';
import { AnalyticsPlatformMetricsController } from './analytics-platform-metrics.controller';
import { staffedAt } from '../teacher/teaching-assignee.spec-helper';

const SCHOOL_A = '00000000-0000-4000-8000-00000000000a';
const SCHOOL_B = '00000000-0000-4000-8000-00000000000b';
const TENANT = '00000000-0000-4000-8000-000000000010';

function context(
  rows: AnalyticsAccessContext['authorizedRoleRows'],
): AnalyticsAccessContext {
  return {
    tenantId: TENANT,
    userId: 'user-1',
    authorizedRoleRows: rows,
    organizationScope: {
      tenantWide: rows.some((row) => row.organization_id == null),
      organizationIds: rows
        .map((row) => row.organization_id)
        .filter((id): id is string => id != null),
    },
  };
}

describe('analytics same-row organization authorization', () => {
  it('does not pair School-A finance authority with a School-B teacher profile/scope', async () => {
    const prisma = {
      students: { count: jest.fn().mockResolvedValue(0) },
      staff: { count: jest.fn().mockResolvedValue(0) },
      classes: { count: jest.fn().mockResolvedValue(0) },
      user_invitations_v2: { count: jest.fn().mockResolvedValue(0) },
      attendance_entries: {
        findMany: jest.fn().mockResolvedValue([]),
        aggregate: jest.fn().mockResolvedValue({ _count: { id: 0 } }),
        count: jest.fn().mockResolvedValue(0),
      },
      tenants: { findUnique: jest.fn().mockResolvedValue({ currency: 'KES' }) },
      invoices: {
        aggregate: jest.fn().mockResolvedValue({
          _sum: { total_amount: 0, amount_paid: 0 },
        }),
      },
      grades: { count: jest.fn().mockResolvedValue(0) },
    };
    staffedAt(prisma, SCHOOL_A, SCHOOL_B);
    const caller = context([
      { role: 'admin', organization_id: SCHOOL_A },
      { role: 'teacher', organization_id: SCHOOL_B },
    ]);

    await getScopedDashboardStats(
      prisma as unknown as PrismaService,
      'user-1',
      ['admin', 'teacher'],
      caller,
    );

    expect(
      prisma.students.count.mock.calls[0][0].where.organization_id,
    ).toEqual({ in: [SCHOOL_A, SCHOOL_B] });
    expect(
      prisma.invoices.aggregate.mock.calls[0][0].where.organization_id,
    ).toEqual({ in: [SCHOOL_A] });
  });

  it('rejects a School-A analytics role before a School-B student read', async () => {
    const prisma = {
      students: {
        findFirst: jest.fn().mockResolvedValue({
          id: 'student-b',
          organization_id: SCHOOL_B,
          first_name: 'B',
          last_name: 'Student',
        }),
      },
    };
    staffedAt(prisma, SCHOOL_A, SCHOOL_B);

    await expect(
      assertAnalyticsStudentAccess(
        prisma as unknown as PrismaService,
        context([{ role: 'admin', organization_id: SCHOOL_A }]),
        'student-b',
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('rejects an unassigned plain teacher inside the same school', async () => {
    const prisma = {
      students: {
        findFirst: jest.fn().mockResolvedValue({
          id: 'student-a',
          organization_id: SCHOOL_A,
          first_name: 'A',
          last_name: 'Student',
        }),
      },
      student_enrollments: {
        findMany: jest
          .fn()
          .mockResolvedValue([{ class_section_id: 'section-a' }]),
      },
      staff: { findFirst: jest.fn().mockResolvedValue(null) },
      class_subjects: { findFirst: jest.fn().mockResolvedValue(null) },
    };
    staffedAt(prisma, SCHOOL_A, SCHOOL_B);

    await expect(
      assertAnalyticsStudentAccess(
        prisma as unknown as PrismaService,
        context([{ role: 'teacher', organization_id: SCHOOL_A }]),
        'student-a',
      ),
    ).rejects.toThrow(/students you teach/i);
  });

  it('preserves a teacher assigned to the requested class section', async () => {
    const prisma = {
      class_sections: {
        findFirst: jest.fn().mockResolvedValue({
          id: 'section-a',
          classes: { organization_id: SCHOOL_A },
          programs: null,
        }),
      },
      staff: { findFirst: jest.fn().mockResolvedValue(null) },
      class_subjects: {
        findFirst: jest.fn().mockResolvedValue({ id: 'assignment-a' }),
      },
    };
    staffedAt(prisma, SCHOOL_A, SCHOOL_B);

    await expect(
      assertAnalyticsClassSectionAccess(
        prisma as unknown as PrismaService,
        context([{ role: 'teacher', organization_id: SCHOOL_A }]),
        'section-a',
      ),
    ).resolves.toBeUndefined();
  });

  it('binds OWNER authority to the requested organization', async () => {
    const prisma = {
      organizations: { findFirst: jest.fn() },
    };
    staffedAt(prisma, SCHOOL_A, SCHOOL_B);

    await expect(
      getScopedNetworkAnalytics(
        prisma as unknown as PrismaService,
        'user-1',
        SCHOOL_B,
        {
          tenantId: TENANT,
          authorizedRoleRows: [
            { role: 'owner', organization_id: SCHOOL_A },
            { role: 'teacher', organization_id: SCHOOL_B },
          ],
        },
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(prisma.organizations.findFirst).not.toHaveBeenCalled();
  });

  it('preserves tenantless global PLATFORM_ADMIN network analytics', async () => {
    const prisma = {
      organizations: {
        findFirst: jest
          .fn()
          .mockResolvedValueOnce({ id: SCHOOL_B, tenant_id: TENANT })
          .mockResolvedValueOnce({ id: SCHOOL_B }),
      },
      tenants: { count: jest.fn().mockResolvedValue(1) },
      schools: { count: jest.fn().mockResolvedValue(2) },
      students: { count: jest.fn().mockResolvedValue(20) },
    };
    staffedAt(prisma, SCHOOL_A, SCHOOL_B);

    await expect(
      getScopedNetworkAnalytics(
        prisma as unknown as PrismaService,
        'platform-user',
        SCHOOL_B,
        {
          authorizedRoleRows: [
            { role: 'platform_admin', organization_id: null },
          ],
        },
      ),
    ).resolves.toEqual({ tenants: 1, schools: 2, totalStudents: 20 });
    expect(prisma.organizations.findFirst).toHaveBeenLastCalledWith({
      where: { id: SCHOOL_B, tenant_id: TENANT },
      select: { id: true },
    });
  });

  it('threads the School-A predicate into attendance and performer SQL', async () => {
    const queryRaw = jest.fn().mockResolvedValue([]);
    const service = new StatsTenantAnalyticsService({
      $queryRaw: queryRaw,
    } as unknown as PrismaService);
    const caller = context([{ role: 'teacher', organization_id: SCHOOL_A }]);

    await service.getAttendanceByClass(TENANT, caller);
    // [0] is the template; the effective-mark fragment and tenant id precede it.
    const attendanceOrganizationSql = queryRaw.mock.calls[0][3] as {
      strings: string[];
      values: unknown[];
    };
    expect(attendanceOrganizationSql.strings.join(' ')).toContain(
      'c.organization_id',
    );
    expect(attendanceOrganizationSql.values).toContain(SCHOOL_A);

    await service.getTopPerformers(TENANT, caller);
    const performerOrganizationSql = queryRaw.mock.calls[1][2] as {
      strings: string[];
      values: unknown[];
    };
    expect(performerOrganizationSql.strings.join(' ')).toContain(
      's.organization_id',
    );
    expect(performerOrganizationSql.values).toContain(SCHOOL_A);
  });

  it('threads the finance-authorizing school into revenue SQL', async () => {
    const queryRaw = jest.fn().mockResolvedValue([]);
    const service = new StatsTenantAnalyticsService({
      $queryRaw: queryRaw,
      tenants: {
        findUnique: jest.fn().mockResolvedValue({ currency: 'KES' }),
      },
    } as unknown as PrismaService);

    await service.getRevenueByPaymentMethod(
      TENANT,
      context([{ role: 'finance', organization_id: SCHOOL_A }]),
    );

    const sql = queryRaw.mock.calls[0][0] as {
      strings: string[];
      values: unknown[];
    };
    expect(sql.strings.join(' ')).toContain('s.organization_id');
    expect(sql.values).toContain(SCHOOL_A);
  });

  it('preserves every advertised analytics leadership role', () => {
    expect(DASHBOARD_STATS_ROLES).toEqual(
      expect.arrayContaining([
        'org_admin',
        'deputy_principal',
        'deputy_academics',
        'director_of_studies',
      ]),
    );
    expect(
      Reflect.getMetadata(
        'roles',
        AnalyticsPlatformMetricsController.prototype.getNetworkAnalytics,
      ),
    ).toContain('org_admin');
  });
});
