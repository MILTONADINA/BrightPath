import { Test, TestingModule } from '@nestjs/testing';
import { CoursePerformanceService } from './course-performance.service';
import { PrismaService } from '../prisma/prisma.service';
import { StatsDashboardService } from './stats-dashboard.service';

describe('CoursePerformanceService', () => {
  let service: CoursePerformanceService;

  const mockPrisma = {
    grades: { findMany: jest.fn() },
    $queryRaw: jest.fn(),
  };
  const mockDashboard = { getTenantId: jest.fn() };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CoursePerformanceService,
        { provide: PrismaService, useValue: mockPrisma },
        { provide: StatsDashboardService, useValue: mockDashboard },
      ],
    }).compile();

    service = module.get<CoursePerformanceService>(CoursePerformanceService);
    jest.clearAllMocks();
  });

  it('returns [] when the caller has no tenant (tenant-scope guard)', async () => {
    mockDashboard.getTenantId.mockResolvedValue('');

    const result = await service.getCoursePerformance('user-1');

    expect(result).toEqual([]);
    expect(mockPrisma.$queryRaw).not.toHaveBeenCalled();
    expect(mockPrisma.grades.findMany).not.toHaveBeenCalled();
  });

  it('averages the FULL set via a DB aggregate (no take cap) and windows only the trend', async () => {
    mockDashboard.getTenantId.mockResolvedValue('tenant-1');
    // Full-set aggregate reports average 82 across ALL grades...
    mockPrisma.$queryRaw.mockResolvedValue([
      { subject_id: 's1', name: 'Math', average: 82 },
    ]);
    // ...while the bounded recent window (DESC) holds two rows averaging 65.
    // The service reverses the DESC page, so [70, 60] -> ascending [60, 70].
    mockPrisma.grades.findMany.mockResolvedValue([
      { subject_id: 's1', percentage: 70 },
      { subject_id: 's1', percentage: 60 },
    ]);

    const result = await service.getCoursePerformance('user-1');

    // average is the DB figure (82), NOT the recent-window re-average (65)
    expect(result).toEqual([{ name: 'Math', average: 82, trend: 'up' }]);
    // aggregate path runs exactly once and never caps rows (no findMany take)
    expect(mockPrisma.$queryRaw).toHaveBeenCalledTimes(1);
    // trend path grabs the MOST-RECENT window: desc + bounded take, projected
    expect(mockPrisma.grades.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        select: { subject_id: true, percentage: true },
        orderBy: { created_at: 'desc' },
        take: 2000,
      }),
    );
  });

  it('scopes both queries to the JWT tenant with deleted_at:null and applies filters', async () => {
    mockDashboard.getTenantId.mockResolvedValue('tenant-1');
    mockPrisma.$queryRaw.mockResolvedValue([]);
    mockPrisma.grades.findMany.mockResolvedValue([]);

    await service.getCoursePerformance('user-1', {
      classId: 'c1',
      subjectId: 's1',
    });

    expect(mockPrisma.$queryRaw).toHaveBeenCalledTimes(1);
    expect(mockPrisma.grades.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          tenant_id: 'tenant-1',
          deleted_at: null,
          subject_id: 's1',
          class_section_id: 'c1',
        }),
        orderBy: { created_at: 'desc' },
        take: 2000,
      }),
    );
  });

  it('derives an upward trend from a recent/older split of the windowed rows', async () => {
    mockDashboard.getTenantId.mockResolvedValue('tenant-1');
    mockPrisma.$queryRaw.mockResolvedValue([
      { subject_id: 's1', name: 'Math', average: 75 },
    ]);
    // DESC page (newest first); after reverse -> ascending [50, 70, 85, 95]:
    // older half avg 60, recent half avg 90 -> up.
    mockPrisma.grades.findMany.mockResolvedValue([
      { subject_id: 's1', percentage: 95 },
      { subject_id: 's1', percentage: 85 },
      { subject_id: 's1', percentage: 70 },
      { subject_id: 's1', percentage: 50 },
    ]);

    const result = await service.getCoursePerformance('user-1');

    expect(result).toEqual([{ name: 'Math', average: 75, trend: 'up' }]);
  });
});
