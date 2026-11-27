import { Test, TestingModule } from '@nestjs/testing';
import { StatsGradeLevelsService } from './stats-grade-levels.service';
import { PrismaService } from '../prisma/prisma.service';

/**
 * Structural guard for the bound parameters of the raw aggregate. Sinon's fake
 * clock swaps the global Date, so a bare `instanceof Date` is not reliable
 * inside a fake-timer block — duck-type on getTime() instead.
 */
const isDateLike = (v: unknown): v is Date =>
  typeof (v as { getTime?: unknown } | null | undefined)?.getTime ===
  'function';

/** The private aggregate, mirrored with its real signature (no `as any`). */
type StatsGradeLevelsInternals = {
  computeAttendanceByGrade(
    tenantId: string,
    gradeIds: string[],
  ): Promise<Map<string, number>>;
};

describe('StatsGradeLevelsService', () => {
  let service: StatsGradeLevelsService;
  let prisma: any;

  beforeEach(async () => {
    prisma = {
      profiles: { findUnique: jest.fn() },
      grade_levels: { findMany: jest.fn().mockResolvedValue([]) },
      student_enrollments: {
        groupBy: jest.fn().mockResolvedValue([]),
        findMany: jest.fn().mockResolvedValue([]),
      },
      classes: { groupBy: jest.fn().mockResolvedValue([]) },
      attendance_entries: { groupBy: jest.fn().mockResolvedValue([]) },
      $queryRaw: jest.fn().mockResolvedValue([]),
    };
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        StatsGradeLevelsService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    service = module.get(StatsGradeLevelsService);
  });

  afterEach(() => jest.clearAllMocks());

  it('returns [] when the caller profile has no tenant', async () => {
    prisma.profiles.findUnique.mockResolvedValue(null);
    expect(await service.getGradeLevelOverview('u-1')).toEqual([]);
    // Short-circuits before any grade-level query.
    expect(prisma.grade_levels.findMany).not.toHaveBeenCalled();
  });

  it('returns [] when the tenant has no active grade levels', async () => {
    prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't1' });
    prisma.grade_levels.findMany.mockResolvedValue([]);
    expect(await service.getGradeLevelOverview('u-1')).toEqual([]);
    // Tenant scoping is derived from the profile, never the client.
    expect(prisma.grade_levels.findMany.mock.calls[0][0].where).toMatchObject({
      tenant_id: 't1',
      is_active: true,
    });
  });

  it('composes counts + 30-day attendance rate per grade level', async () => {
    prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't1' });
    prisma.grade_levels.findMany.mockResolvedValue([
      { id: 'g1', name: 'Grade 1', level: 1 },
      { id: 'g2', name: 'Grade 2', level: 2 },
    ]);
    prisma.student_enrollments.groupBy.mockResolvedValue([
      { grade_level_id: 'g1', _count: { student_id: 3 } },
    ]);
    prisma.classes.groupBy.mockResolvedValue([
      { grade_level_id: 'g1', _count: { _all: 2 } },
    ]);
    // Attendance is now aggregated DB-side (present/total per grade) over the
    // FULL enrolled population — no capped student_enrollments page in JS.
    prisma.$queryRaw.mockResolvedValue([
      { grade_level_id: 'g1', present: 8, total: 10 },
    ]);

    const rows = await service.getGradeLevelOverview('u-1');

    expect(rows).toEqual([
      {
        gradeLevelId: 'g1',
        name: 'Grade 1',
        level: 1,
        students: 3,
        classes: 2,
        avgAttendance: 80, // round(8 / 10 * 100)
      },
      {
        gradeLevelId: 'g2',
        name: 'Grade 2',
        level: 2,
        students: 0,
        classes: 0,
        avgAttendance: null,
      },
    ]);
  });

  it('coerces bigint present/total attendance columns to safe numbers', async () => {
    prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't1' });
    prisma.grade_levels.findMany.mockResolvedValue([
      { id: 'g1', name: 'Grade 1', level: 1 },
    ]);
    prisma.$queryRaw.mockResolvedValue([
      { grade_level_id: 'g1', present: BigInt(9), total: BigInt(12) },
    ]);

    const rows = await service.getGradeLevelOverview('u-1');
    expect(rows[0].avgAttendance).toBe(75); // round(9 / 12 * 100)
  });

  it('yields null (no data), not 0%, when there are enrolled students but no attendance rows', async () => {
    prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't1' });
    prisma.grade_levels.findMany.mockResolvedValue([
      { id: 'g1', name: 'Grade 1', level: 1 },
    ]);
    prisma.student_enrollments.groupBy.mockResolvedValue([
      { grade_level_id: 'g1', _count: { student_id: 1 } },
    ]);
    prisma.$queryRaw.mockResolvedValue([]);

    const rows = await service.getGradeLevelOverview('u-1');
    expect(rows[0].avgAttendance).toBeNull();
  });

  it('aggregates attendance over the FULL population — no capped findMany page', async () => {
    // Locking test: the old code paged student_enrollments with take:5000 and
    // reduced present/total in JS, so a grade whose students all fell past the
    // cap silently reported 0%. Attendance must now come from a single uncapped
    // $queryRaw joining attendance_entries -> student_enrollments, grouped by
    // grade, scoped to the caller tenant + enrolled statuses + the grade ids.
    prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't1' });
    prisma.grade_levels.findMany.mockResolvedValue([
      { id: 'g1', name: 'Grade 1', level: 1 },
    ]);
    prisma.$queryRaw.mockResolvedValue([
      { grade_level_id: 'g1', present: 5, total: 5 },
    ]);

    const rows = await service.getGradeLevelOverview('u-1');

    // Attendance no longer pulls a capped page of enrolments into JS.
    expect(prisma.student_enrollments.findMany).not.toHaveBeenCalled();
    // And no longer groups attendance client-side.
    expect(prisma.attendance_entries.groupBy).not.toHaveBeenCalled();
    // The DB-side aggregate ran and its return shape is preserved.
    expect(prisma.$queryRaw).toHaveBeenCalledTimes(1);
    expect(rows[0].avgAttendance).toBe(100);

    // tenant + grade ids + both enrolled-status literals are bound parameters
    // (never string-interpolated) of the aggregate query.
    const sql = prisma.$queryRaw.mock.calls[0][0] as { values: unknown[] };
    expect(sql.values).toContain('t1');
    expect(sql.values).toContain('g1');
    expect(sql.values).toContain('enrolled');
    expect(sql.values).toContain('active');
  });

  // ---------------------------------------------------------------------------
  // Tenant isolation. Backend Prisma connects as service_role and BYPASSES RLS,
  // so an explicit tenant_id in every where clause is the ONLY isolation left.
  // ---------------------------------------------------------------------------
  it('scopes both count aggregates to the caller tenant and the queried grades', async () => {
    prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't1' });
    prisma.grade_levels.findMany.mockResolvedValue([
      { id: 'g1', name: 'Grade 1', level: 1 },
      { id: 'g2', name: 'Grade 2', level: 2 },
    ]);

    await service.getGradeLevelOverview('u-1');

    // Tenant is derived from the JWT-resolved userId, never accepted from the
    // client.
    expect(prisma.profiles.findUnique).toHaveBeenCalledWith({
      where: { id: 'u-1' },
      select: { tenant_id: true },
    });

    // toEqual (not toMatchObject) so dropping a filter FAILS the test rather
    // than passing on a subset.
    expect(prisma.student_enrollments.groupBy.mock.calls[0][0].where).toEqual({
      tenant_id: 't1',
      grade_level_id: { in: ['g1', 'g2'] },
      status: { in: ['active', 'enrolled'] },
      deleted_at: null,
    });
    expect(prisma.classes.groupBy.mock.calls[0][0].where).toEqual({
      tenant_id: 't1',
      grade_level_id: { in: ['g1', 'g2'] },
      is_active: true,
    });
  });

  it('keeps the grade-level page bounded and ordered by level', async () => {
    prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't1' });
    prisma.grade_levels.findMany.mockResolvedValue([
      { id: 'g1', name: 'Grade 1', level: 1 },
    ]);

    await service.getGradeLevelOverview('u-1');

    const args = prisma.grade_levels.findMany.mock.calls[0][0];
    // Unbounded list reads are forbidden; the dashboard renders in level order.
    expect(args.take).toBe(100);
    expect(args.orderBy).toEqual({ level: 'asc' });
  });

  it('reports 0% rather than NaN when the aggregate yields NULL columns', async () => {
    // A raw-query column can arrive as null (empty/outer-joined group). Naive
    // coercion produces NaN, which the headteacher dashboard renders as "NaN%".
    prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't1' });
    prisma.grade_levels.findMany.mockResolvedValue([
      { id: 'g1', name: 'Grade 1', level: 1 },
    ]);
    prisma.$queryRaw.mockResolvedValue([
      { grade_level_id: 'g1', present: null, total: null },
    ]);

    const rows = await service.getGradeLevelOverview('u-1');

    expect(rows[0].avgAttendance).toBe(0);
    expect(Number.isNaN(rows[0].avgAttendance)).toBe(false);
  });

  it('guards divide-by-zero when a grade group reports a zero total', async () => {
    prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't1' });
    prisma.grade_levels.findMany.mockResolvedValue([
      { id: 'g1', name: 'Grade 1', level: 1 },
    ]);
    prisma.$queryRaw.mockResolvedValue([
      { grade_level_id: 'g1', present: 0, total: 0 },
    ]);

    const rows = await service.getGradeLevelOverview('u-1');

    // 0/0 must not become NaN or Infinity.
    expect(rows[0].avgAttendance).toBe(0);
    expect(Number.isFinite(rows[0].avgAttendance)).toBe(true);
  });

  it('keeps a measured 0-present grade in the result set', async () => {
    // 0 of 20 present is a REAL measured 0% — the falsy-present coercion must
    // not drop the grade or leave its rate undefined.
    prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't1' });
    prisma.grade_levels.findMany.mockResolvedValue([
      { id: 'g1', name: 'Grade 1', level: 1 },
    ]);
    prisma.$queryRaw.mockResolvedValue([
      { grade_level_id: 'g1', present: 0, total: 20 },
    ]);

    const rows = await service.getGradeLevelOverview('u-1');

    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ gradeLevelId: 'g1', avgAttendance: 0 });
  });

  it('emits no SQL when there are no grade ids to aggregate', async () => {
    // Prisma.join([]) renders an invalid `IN ()` clause, so an empty grade list
    // must short-circuit to an empty map WITHOUT touching the database. The
    // public method returns early on an empty grade page, so this guard is only
    // reachable directly.
    const internals = service as unknown as StatsGradeLevelsInternals;

    const result = await internals.computeAttendanceByGrade('t1', []);

    expect(result.size).toBe(0);
    expect(prisma.$queryRaw).not.toHaveBeenCalled();
  });

  it('propagates an aggregate failure instead of degrading to 0% everywhere', async () => {
    // An error state must stay distinct from a genuinely empty result:
    // swallowing this would render as "nobody attended" across every grade.
    prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't1' });
    prisma.grade_levels.findMany.mockResolvedValue([
      { id: 'g1', name: 'Grade 1', level: 1 },
    ]);
    prisma.$queryRaw.mockRejectedValueOnce(new Error('statement timeout'));

    await expect(service.getGradeLevelOverview('u-1')).rejects.toThrow(
      'statement timeout',
    );
  });

  it('bounds the attendance window to the last 30 days', async () => {
    const fixedNow = new Date('2026-06-15T12:00:00.000Z');
    jest.useFakeTimers().setSystemTime(fixedNow);
    try {
      prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't1' });
      prisma.grade_levels.findMany.mockResolvedValue([
        { id: 'g1', name: 'Grade 1', level: 1 },
      ]);

      await service.getGradeLevelOverview('u-1');

      const sql = prisma.$queryRaw.mock.calls[0][0] as { values: unknown[] };
      const dateBounds = sql.values.filter(isDateLike);
      expect(dateBounds).toHaveLength(1);
      // Whole days so the assertion survives any host timezone / DST offset,
      // while still failing if the 30-day window constant changes.
      const days = Math.round(
        (fixedNow.getTime() - dateBounds[0].getTime()) / 86_400_000,
      );
      expect(days).toBe(30);
    } finally {
      jest.useRealTimers();
    }
  });
});
