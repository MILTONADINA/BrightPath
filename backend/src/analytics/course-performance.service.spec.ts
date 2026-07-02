import { Test, TestingModule } from '@nestjs/testing';
import { CoursePerformanceService } from './course-performance.service';
import { PrismaService } from '../prisma/prisma.service';
import { StatsDashboardService } from './stats-dashboard.service';

describe('CoursePerformanceService', () => {
  let service: CoursePerformanceService;

  const mockPrisma = { grades: { findMany: jest.fn() } };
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
    expect(mockPrisma.grades.findMany).not.toHaveBeenCalled();
  });

  it('scopes to the JWT tenant with deleted_at:null and a bounded ordered query', async () => {
    mockDashboard.getTenantId.mockResolvedValue('tenant-1');
    mockPrisma.grades.findMany.mockResolvedValue([]);

    await service.getCoursePerformance('user-1', {
      classId: 'c1',
      subjectId: 's1',
    });

    expect(mockPrisma.grades.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          tenant_id: 'tenant-1',
          deleted_at: null,
          subject_id: 's1',
          class_section_id: 'c1',
        }),
        orderBy: { created_at: 'asc' },
        take: 2000,
      }),
    );
  });

  it('averages by subject and derives an upward trend from a recent/older split', async () => {
    mockDashboard.getTenantId.mockResolvedValue('tenant-1');
    // Math: older half avg 60, recent half avg 90 -> up; overall avg 75
    mockPrisma.grades.findMany.mockResolvedValue([
      {
        subject_id: 's1',
        percentage: 50,
        created_at: new Date('2026-01-01'),
        subjects: { name: 'Math' },
      },
      {
        subject_id: 's1',
        percentage: 70,
        created_at: new Date('2026-02-01'),
        subjects: { name: 'Math' },
      },
      {
        subject_id: 's1',
        percentage: 85,
        created_at: new Date('2026-03-01'),
        subjects: { name: 'Math' },
      },
      {
        subject_id: 's1',
        percentage: 95,
        created_at: new Date('2026-04-01'),
        subjects: { name: 'Math' },
      },
      {
        subject_id: null,
        percentage: 10,
        created_at: new Date('2026-01-01'),
        subjects: null,
      },
    ]);

    const result = await service.getCoursePerformance('user-1');

    expect(result).toEqual([{ name: 'Math', average: 75, trend: 'up' }]);
  });
});
