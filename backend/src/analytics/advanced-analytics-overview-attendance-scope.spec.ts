import { PrismaService } from '../prisma/prisma.service';
import { getScopedAdvancedAnalyticsOverview } from './advanced-analytics-overview.helper';
import type { AnalyticsAccessContext } from './analytics-access-scope.helper';
import { scopeFromRoleRows } from '../common/organization-scope.helper';

/**
 * INV-TENANCY-020 — GET /analytics/advanced/overview `attendanceRate` is a
 * school-leadership figure. It is computed only from the caller's
 * school-leadership role rows (ATTENDANCE_SCHOOL_WIDE_READ_ROLES), is null when
 * no such row covers the caller, and is null (never 0%) for a covered caller
 * with no entries.
 */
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
    organizationScope: scopeFromRoleRows(rows),
  };
}

const makePrisma = (present: number, total: number) => ({
  students: { count: jest.fn().mockResolvedValue(0) },
  attendance_entries: {
    findMany: jest.fn().mockResolvedValue([]),
    count: jest.fn(async ({ where }: { where: { status?: string } }) =>
      where.status === 'present' ? present : total,
    ),
  },
  tenants: {
    findUnique: jest
      .fn()
      .mockResolvedValue({ currency: 'KES', timezone: 'UTC' }),
  },
  $queryRaw: jest.fn().mockResolvedValue([
    {
      valid_grades: 0n,
      avg_gpa: null,
      passing_grades: 0n,
      top_performers: 0n,
      student_rankings: [],
    },
  ]),
  invoices: {
    aggregate: jest.fn().mockResolvedValue({
      _sum: { total_amount: null, amount_paid: null },
    }),
  },
});

describe('advanced analytics overview — attendanceRate is a school-leadership figure', () => {
  it('returns null and issues no attendance read to an HOD-only caller', async () => {
    const prisma = makePrisma(3, 4);
    const result = await getScopedAdvancedAnalyticsOverview(
      prisma as unknown as PrismaService,
      'user-1',
      context([{ role: 'hod', organization_id: SCHOOL_A }]),
    );

    expect(result.overview.attendanceRate).toBeNull();
    expect(prisma.attendance_entries.count).not.toHaveBeenCalled();
  });

  it('counts attendance only from the principal school when the caller also holds hod/teacher rows elsewhere', async () => {
    const prisma = makePrisma(3, 4);
    await getScopedAdvancedAnalyticsOverview(
      prisma as unknown as PrismaService,
      'user-1',
      context([
        { role: 'principal', organization_id: SCHOOL_A },
        { role: 'hod', organization_id: SCHOOL_B },
        { role: 'teacher', organization_id: SCHOOL_B },
      ]),
    );

    expect(prisma.attendance_entries.count).toHaveBeenCalledTimes(2);
    for (const call of prisma.attendance_entries.count.mock.calls) {
      expect(call[0].where).toMatchObject({
        tenant_id: TENANT,
        attendance_records: {
          classes: { organization_id: { in: [SCHOOL_A] } },
        },
      });
      expect(JSON.stringify(call[0].where)).not.toContain(SCHOOL_B);
    }
  });

  it('returns null, not 0, for a covered principal whose school has no attendance entries', async () => {
    const prisma = makePrisma(0, 0);
    const result = await getScopedAdvancedAnalyticsOverview(
      prisma as unknown as PrismaService,
      'user-1',
      context([{ role: 'principal', organization_id: SCHOOL_A }]),
    );

    expect(result.overview.attendanceRate).toBeNull();
    expect(prisma.attendance_entries.count).toHaveBeenCalledTimes(2);
  });

  it('returns the rounded rate for a covered principal with data, scoped to the principal school', async () => {
    const prisma = makePrisma(3300, 5000);
    const result = await getScopedAdvancedAnalyticsOverview(
      prisma as unknown as PrismaService,
      'user-1',
      context([
        { role: 'principal', organization_id: SCHOOL_A },
        { role: 'hod', organization_id: SCHOOL_B },
      ]),
    );

    expect(result.overview.attendanceRate).toBe(66); // 3300/5000 = 66.0
    for (const call of prisma.attendance_entries.count.mock.calls) {
      expect(JSON.stringify(call[0].where)).not.toContain(SCHOOL_B);
    }
  });
});
