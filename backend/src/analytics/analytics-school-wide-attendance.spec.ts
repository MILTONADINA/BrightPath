import { PrismaService } from '../prisma/prisma.service';
import { ROLES_KEY } from '../auth/roles.decorator';
import { ATTENDANCE_SCHOOL_WIDE_READ_ROLES } from '../attendance/attendance-access';
import { AnalyticsController } from './analytics.controller';
import { AnalyticsChartsController } from './analytics-charts.controller';
import { AnalyticsEngagementController } from './analytics-engagement.controller';
import { AnalyticsGradeLevelsController } from './analytics-grade-levels.controller';
import { getScopedDashboardStats } from './analytics-dashboard-stats.helper';
import type { AnalyticsAccessContext } from './analytics-access-scope.helper';

/**
 * INV-TENANCY-020 — a school total or trend line is a school-leadership figure.
 * Every analytics route that serves a school-wide attendance figure must not
 * admit a plain teacher, and the dashboard attendance rate must be computed
 * only from the rows of the leadership roles that grant it.
 */
const SCHOOL_A = '00000000-0000-4000-8000-00000000000a';
const SCHOOL_B = '00000000-0000-4000-8000-00000000000b';
const TENANT = '00000000-0000-4000-8000-000000000010';

const rolesOf = (target: object, method: string): string[] =>
  (Reflect.getMetadata(
    ROLES_KEY,
    (target as Record<string, unknown>)[method] as object,
  ) ?? []) as string[];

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

describe('analytics school-wide attendance — leadership-only role gate', () => {
  const schoolWide = [...ATTENDANCE_SCHOOL_WIDE_READ_ROLES].sort();

  it.each([
    [
      'AnalyticsController.getAttendanceTrends',
      AnalyticsController.prototype,
      'getAttendanceTrends',
    ],
    [
      'AnalyticsChartsController.getAttendanceBreakdown',
      AnalyticsChartsController.prototype,
      'getAttendanceBreakdown',
    ],
    [
      'AnalyticsEngagementController.getAttendanceSummary',
      AnalyticsEngagementController.prototype,
      'getAttendanceSummary',
    ],
    [
      'AnalyticsEngagementController.getAttendanceByClass',
      AnalyticsEngagementController.prototype,
      'getAttendanceByClass',
    ],
  ])('%s admits only school leadership roles', (_name, proto, method) => {
    expect([...rolesOf(proto, method)].sort()).toEqual(schoolWide);
  });

  it('GET analytics/grade-levels/overview admits the dashboard roles; avgAttendance is gated in the service', () => {
    const roles = rolesOf(
      AnalyticsGradeLevelsController.prototype,
      'getGradeLevelOverview',
    );
    // Counts are legitimately needed by teachers; the school-wide avgAttendance
    // is withheld per grade by stats-grade-levels-attendance-scope.spec (INV-TENANCY-020).
    expect(roles).toContain('teacher');
    expect(roles).toContain('principal');
  });
});

describe('dashboard stats attendanceRate — school-leadership figure', () => {
  const makePrisma = () => ({
    students: { count: jest.fn().mockResolvedValue(0) },
    staff: { count: jest.fn().mockResolvedValue(0) },
    classes: { count: jest.fn().mockResolvedValue(0) },
    user_invitations_v2: { count: jest.fn().mockResolvedValue(0) },
    attendance_entries: {
      findMany: jest.fn().mockResolvedValue([]),
      aggregate: jest.fn().mockResolvedValue({ _count: { id: 4 } }),
      count: jest.fn().mockResolvedValue(3),
    },
    tenants: { findUnique: jest.fn().mockResolvedValue({ currency: 'KES' }) },
    invoices: {
      aggregate: jest.fn().mockResolvedValue({
        _sum: { total_amount: 0, amount_paid: 0 },
      }),
    },
    grades: { count: jest.fn().mockResolvedValue(0) },
  });

  it('returns no attendance rate and issues no attendance read to a teacher-only caller', async () => {
    const prisma = makePrisma();
    const result = await getScopedDashboardStats(
      prisma as unknown as PrismaService,
      'user-1',
      ['teacher'],
      context([{ role: 'teacher', organization_id: SCHOOL_A }]),
    );

    expect(result.attendanceRate).toBeNull();
    expect(prisma.attendance_entries.aggregate).not.toHaveBeenCalled();
    expect(prisma.attendance_entries.count).not.toHaveBeenCalled();
  });

  it('computes the rate only from the principal school when the caller also teaches at another school', async () => {
    const prisma = makePrisma();
    await getScopedDashboardStats(
      prisma as unknown as PrismaService,
      'user-1',
      ['principal', 'teacher'],
      context([
        { role: 'principal', organization_id: SCHOOL_A },
        { role: 'teacher', organization_id: SCHOOL_B },
      ]),
    );

    expect(
      prisma.attendance_entries.aggregate.mock.calls[0][0].where,
    ).toMatchObject({
      attendance_records: { classes: { organization_id: { in: [SCHOOL_A] } } },
    });
  });
});
