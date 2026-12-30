import { Test } from '@nestjs/testing';
import { AttendanceStatsService } from './attendance-stats.service';
import { AttendanceTrendsService } from './attendance-trends.service';
import { PrismaService } from '../prisma/prisma.service';

/**
 * INV-TENANCY-020 — no data is not 0% attendance. The school-wide total
 * (GET /attendance/stats/school) and every day of the school-wide trend
 * (GET /attendance/trends) return attendanceRate null for a rate with no
 * marked entries behind it. A rate is a number only when a denominator exists.
 * Ledger attendance-10: the clause's null rule covered grades and the advanced
 * overview, but these two paths returned 0 for an empty window.
 */
const TENANT = 'tenant-a';
const SCHOOL = 'school-a';

type GroupByRow = { status: string | null; _count: { status: number } };
type TrendRow = {
  date: Date;
  total_entries: bigint;
  present_entries: bigint;
  absent_entries: bigint;
};

function buildPrisma(groupBy: GroupByRow[], trendRows: TrendRow[]) {
  const prisma = {
    profiles: {
      findUnique: jest.fn().mockResolvedValue({
        tenant_id: TENANT,
        organization_id: SCHOOL,
        school_id: null,
      }),
    },
    tenants: { findUnique: jest.fn().mockResolvedValue({ timezone: 'UTC' }) },
    attendance_policy_versions: {
      findFirst: jest.fn().mockResolvedValue({ id: 'policy', version_no: 1 }),
    },
    attendance_entries: {
      findMany: jest.fn().mockResolvedValue([]),
      groupBy: jest.fn().mockResolvedValue(groupBy),
    },
    $queryRaw: jest.fn().mockResolvedValue(trendRows),
    $transaction: jest.fn((work: (tx: unknown) => Promise<unknown>) =>
      work(prisma),
    ),
  };
  return prisma;
}

async function build(groupBy: GroupByRow[], trendRows: TrendRow[]) {
  const prisma = buildPrisma(groupBy, trendRows);
  const moduleRef = await Test.createTestingModule({
    providers: [
      AttendanceStatsService,
      AttendanceTrendsService,
      { provide: PrismaService, useValue: prisma },
    ],
  }).compile();
  return {
    stats: moduleRef.get(AttendanceStatsService),
    trends: moduleRef.get(AttendanceTrendsService),
  };
}

describe('INV-TENANCY-020 school-wide attendance rate is null without marked entries', () => {
  it('school total with no marked entries answers attendanceRate null, not 0', async () => {
    const { stats } = await build([], []);

    const result = await stats.getSchoolStats('user-a');

    expect(result.denominator).toBe(0);
    expect(result.rateState).toBe('NO_MARKED_ENTRIES');
    expect(result.attendanceRate).toBeNull();
    expect(result.labelledRate).toBeNull();
  });

  it('school total with an UNMARKED-only window still answers attendanceRate null', async () => {
    const { stats } = await build(
      [{ status: null, _count: { status: 4 } }],
      [],
    );

    const result = await stats.getSchoolStats('user-a');

    expect(result.denominator).toBe(0);
    expect(result.attendanceRate).toBeNull();
  });

  it('school total with marked entries still reports the computed rate', async () => {
    const { stats } = await build(
      [
        { status: 'present', _count: { status: 3 } },
        { status: 'absent', _count: { status: 1 } },
      ],
      [],
    );

    const result = await stats.getSchoolStats('user-a');

    expect(result.denominator).toBe(4);
    expect(result.attendanceRate).toBe(75);
    expect(result.labelledRate).toBe(75);
  });

  it('trend days with no marked entries answer attendanceRate null, not 0', async () => {
    const { trends } = await build([], []);

    const result = await trends.getTrends('user-a', 3);

    expect(result).toHaveLength(3);
    for (const day of result) {
      expect(day.present).toBe(0);
      expect(day.absent).toBe(0);
      expect(day.attendanceRate).toBeNull();
    }
  });

  it('a trend day with marked entries keeps its computed rate and empty days stay null', async () => {
    const { trends } = await build(
      [],
      [
        {
          date: new Date(new Date().toISOString().slice(0, 10)),
          total_entries: 2n,
          present_entries: 1n,
          absent_entries: 1n,
        },
      ],
    );

    const result = await trends.getTrends('user-a', 2);

    expect(result[1].attendanceRate).toBe(50);
    expect(result[0].attendanceRate).toBeNull();
  });
});
