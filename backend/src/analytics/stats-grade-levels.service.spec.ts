import { Test, TestingModule } from '@nestjs/testing';
import { StatsGradeLevelsService } from './stats-grade-levels.service';
import { PrismaService } from '../prisma/prisma.service';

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
        avgAttendance: 0,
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

  it('yields 0% attendance when there are enrolled students but no attendance rows', async () => {
    prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't1' });
    prisma.grade_levels.findMany.mockResolvedValue([
      { id: 'g1', name: 'Grade 1', level: 1 },
    ]);
    prisma.student_enrollments.groupBy.mockResolvedValue([
      { grade_level_id: 'g1', _count: { student_id: 1 } },
    ]);
    prisma.$queryRaw.mockResolvedValue([]);

    const rows = await service.getGradeLevelOverview('u-1');
    expect(rows[0].avgAttendance).toBe(0);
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
});
