import { AnalyticsController } from './analytics.controller';
import { AnalyticsGradeLevelsController } from './analytics-grade-levels.controller';
import { DASHBOARD_STATS_ROLES } from './dashboard-stats-roles';
import { getScopedDashboardStats } from './analytics-dashboard-stats.helper';
import { StatsGradeLevelsService } from './stats-grade-levels.service';
import type { AnalyticsAccessContext } from './analytics-access-scope.helper';
import type { ActorRoleRow } from '../common/organization-scope.helper';
import { scopeFromRoleRows } from '../common/organization-scope.helper';
import { APP_ROLES } from '../auth/app-roles';
import { PrismaService } from '../prisma/prisma.service';

/**
 * INV-TENANCY-020 — senior_master is school leadership. It must be able to open
 * both management dashboard reads, and the school-wide attendance figures it
 * receives must be confined to its own school.
 */
const SCHOOL_A = '00000000-0000-4000-8000-00000000000a';
const SCHOOL_B = '00000000-0000-4000-8000-00000000000b';
const TENANT = '00000000-0000-4000-8000-000000000010';

function context(rows: ActorRoleRow[]): AnalyticsAccessContext {
  return {
    tenantId: TENANT,
    userId: 'user-1',
    authorizedRoleRows: rows,
    organizationScope: scopeFromRoleRows(rows),
  };
}

describe('senior_master dashboard access (INV-TENANCY-020)', () => {
  it('admits senior_master to GET /analytics/dashboard/stats', () => {
    expect(DASHBOARD_STATS_ROLES).toContain(APP_ROLES.SENIOR_MASTER);
    expect(
      Reflect.getMetadata(
        'roles',
        AnalyticsController.prototype.getDashboardStats,
      ),
    ).toContain(APP_ROLES.SENIOR_MASTER);
  });

  it('admits senior_master to GET /analytics/grade-levels/overview', () => {
    expect(
      Reflect.getMetadata(
        'roles',
        AnalyticsGradeLevelsController.prototype.getGradeLevelOverview,
      ),
    ).toContain(APP_ROLES.SENIOR_MASTER);
  });

  it('gives a senior_master caller the attendance rate for their own school only', async () => {
    const attendanceAggregate = jest
      .fn()
      .mockResolvedValue({ _count: { id: 10 } });
    const attendanceCount = jest.fn().mockResolvedValue(8);
    const prisma = {
      students: { count: jest.fn().mockResolvedValue(0) },
      staff: { count: jest.fn().mockResolvedValue(0) },
      classes: { count: jest.fn().mockResolvedValue(0) },
      user_invitations_v2: { count: jest.fn().mockResolvedValue(0) },
      attendance_entries: {
        findMany: jest.fn().mockResolvedValue([]),
        aggregate: attendanceAggregate,
        count: attendanceCount,
      },
      tenants: { findUnique: jest.fn().mockResolvedValue({ currency: 'KES' }) },
      invoices: {
        aggregate: jest.fn().mockResolvedValue({
          _sum: { total_amount: 0, amount_paid: 0 },
        }),
      },
      grades: { count: jest.fn().mockResolvedValue(0) },
    };
    const caller = context([
      { role: APP_ROLES.SENIOR_MASTER, organization_id: SCHOOL_A },
      { role: APP_ROLES.TEACHER, organization_id: SCHOOL_B },
    ]);

    const stats = await getScopedDashboardStats(
      prisma as unknown as PrismaService,
      'user-1',
      [APP_ROLES.SENIOR_MASTER, APP_ROLES.TEACHER],
      caller,
    );

    expect(stats.attendanceRate).toBe(80);
    const expectedScope = {
      attendance_records: { classes: { organization_id: { in: [SCHOOL_A] } } },
    };
    expect(attendanceAggregate.mock.calls[0][0].where).toEqual(
      expect.objectContaining(expectedScope),
    );
    expect(attendanceCount.mock.calls[0][0].where).toEqual(
      expect.objectContaining(expectedScope),
    );
  });

  it('withholds grade-level avgAttendance outside the senior_master school', async () => {
    const prisma = {
      grade_levels: {
        findMany: jest.fn().mockResolvedValue([
          { id: 'g1', name: 'Grade 1', level: 1, organization_id: SCHOOL_A },
          { id: 'g2', name: 'Grade 2', level: 2, organization_id: SCHOOL_B },
        ]),
      },
      student_enrollments: {
        groupBy: jest.fn().mockResolvedValue([]),
      },
      classes: { groupBy: jest.fn().mockResolvedValue([]) },
      $queryRaw: jest.fn().mockResolvedValue([
        { grade_level_id: 'g1', present: 8, total: 10 },
        { grade_level_id: 'g2', present: 1, total: 10 },
      ]),
    };
    const service = new StatsGradeLevelsService(prisma as never);

    const rows = await service.getGradeLevelOverview(
      'user-1',
      context([{ role: APP_ROLES.SENIOR_MASTER, organization_id: SCHOOL_A }]),
    );

    expect(rows.find((r) => r.gradeLevelId === 'g1')?.avgAttendance).toBe(80);
    expect(rows.find((r) => r.gradeLevelId === 'g2')?.avgAttendance).toBeNull();
  });
});
