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
    prisma.student_enrollments.findMany.mockResolvedValue([
      { student_id: 's1', grade_level_id: 'g1' },
      { student_id: 's2', grade_level_id: 'g1' },
    ]);
    prisma.attendance_entries.groupBy.mockResolvedValue([
      { student_id: 's1', status: 'present', _count: { _all: 8 } },
      { student_id: 's1', status: 'absent', _count: { _all: 2 } },
      // An attendance row for a student outside the enrolled set is ignored.
      { student_id: 'ghost', status: 'present', _count: { _all: 5 } },
    ]);

    const rows = await service.getGradeLevelOverview('u-1');

    expect(rows).toEqual([
      {
        gradeLevelId: 'g1',
        name: 'Grade 1',
        level: 1,
        students: 3,
        classes: 2,
        avgAttendance: 80, // round(8 / (8 + 2) * 100)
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

  it('yields 0% attendance when there are enrolled students but no attendance rows', async () => {
    prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't1' });
    prisma.grade_levels.findMany.mockResolvedValue([
      { id: 'g1', name: 'Grade 1', level: 1 },
    ]);
    prisma.student_enrollments.groupBy.mockResolvedValue([
      { grade_level_id: 'g1', _count: { student_id: 1 } },
    ]);
    prisma.student_enrollments.findMany.mockResolvedValue([
      { student_id: 's1', grade_level_id: 'g1' },
    ]);
    prisma.attendance_entries.groupBy.mockResolvedValue([]);

    const rows = await service.getGradeLevelOverview('u-1');
    expect(rows[0].avgAttendance).toBe(0);
  });
});
