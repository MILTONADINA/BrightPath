import { Test, TestingModule } from '@nestjs/testing';
import { AnalyticsChartsService } from './analytics-charts.service';
import { PrismaService } from '../prisma/prisma.service';
import { StatsDashboardService } from './stats-dashboard.service';

describe('AnalyticsChartsService', () => {
  let service: AnalyticsChartsService;

  const mockPrisma = {
    grades: { groupBy: jest.fn(), findMany: jest.fn() },
    subjects: { findMany: jest.fn() },
    students: { findMany: jest.fn() },
    $queryRaw: jest.fn(),
  };
  const mockDashboard = { getTenantId: jest.fn() };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AnalyticsChartsService,
        { provide: PrismaService, useValue: mockPrisma },
        { provide: StatsDashboardService, useValue: mockDashboard },
      ],
    }).compile();

    service = module.get<AnalyticsChartsService>(AnalyticsChartsService);
    jest.clearAllMocks();
  });

  describe('getStudentPerformanceChart', () => {
    it('returns [] when the caller has no tenant (tenant-scope guard)', async () => {
      mockDashboard.getTenantId.mockResolvedValue('');

      const result = await service.getStudentPerformanceChart('user-1');

      expect(result).toEqual([]);
      expect(mockPrisma.grades.groupBy).not.toHaveBeenCalled();
    });

    it('averages the FULL grade set DB-side (groupBy _avg), scoped to the JWT tenant', async () => {
      mockDashboard.getTenantId.mockResolvedValue('tenant-1');
      // The DB does the averaging over every matching row (not a capped page):
      // s1 -> 70, s2 -> 90. A null subject_id bucket is defensively dropped.
      mockPrisma.grades.groupBy.mockResolvedValue([
        { subject_id: 's1', _avg: { percentage: 70 } },
        { subject_id: 's2', _avg: { percentage: 90 } },
        { subject_id: null, _avg: { percentage: 5 } },
      ]);
      mockPrisma.subjects.findMany.mockResolvedValue([
        { id: 's1', name: 'Math' },
        { id: 's2', name: 'English' },
      ]);

      const result = await service.getStudentPerformanceChart('user-1', {
        classId: 'c1',
        subjectId: 's1',
      });

      const groupByArg = mockPrisma.grades.groupBy.mock.calls[0][0];
      expect(groupByArg).toEqual(
        expect.objectContaining({
          by: ['subject_id'],
          where: expect.objectContaining({
            tenant_id: 'tenant-1',
            deleted_at: null,
            subject_id: 's1',
            class_section_id: 'c1',
          }),
          _avg: { percentage: true },
        }),
      );
      // Locking assertion: the aggregate path must NOT cap rows with a page.
      expect(groupByArg).not.toHaveProperty('take');
      // Sorted by subject name; null-subject bucket excluded.
      expect(result).toEqual([
        { name: 'English', average: 90 },
        { name: 'Math', average: 70 },
      ]);
    });

    it('rounds the DB average to two decimals and falls back to "Unknown"', async () => {
      mockDashboard.getTenantId.mockResolvedValue('tenant-1');
      mockPrisma.grades.groupBy.mockResolvedValue([
        { subject_id: 's9', _avg: { percentage: 73.456 } },
      ]);
      mockPrisma.subjects.findMany.mockResolvedValue([]); // no name row

      const result = await service.getStudentPerformanceChart('user-1');

      expect(result).toEqual([{ name: 'Unknown', average: 73.46 }]);
    });
  });

  describe('getGradeDistributionChart', () => {
    it('returns [] when the caller has no tenant (tenant-scope guard)', async () => {
      mockDashboard.getTenantId.mockResolvedValue('');

      const result = await service.getGradeDistributionChart('user-1');

      expect(result).toEqual([]);
      expect(mockPrisma.$queryRaw).not.toHaveBeenCalled();
    });

    it('buckets the FULL set DB-side ($queryRaw GROUP BY) and orders A..F, unknowns last', async () => {
      mockDashboard.getTenantId.mockResolvedValue('tenant-1');
      // The DB already normalized/bucketed every matching row; the service only
      // coerces the count (bigint-safe) and applies canonical ordering. Rows
      // arrive unordered to prove the sort. No grades.findMany page is used.
      mockPrisma.$queryRaw.mockResolvedValue([
        { grade: 'C', count: 1 },
        { grade: 'A', count: 2n },
        { grade: 'X', count: 3 },
        { grade: 'B', count: 1 },
        { grade: 'Y', count: 4 },
      ]);

      const result = await service.getGradeDistributionChart('user-1', {
        classId: 'c1',
        subjectId: 's1',
      });

      expect(mockPrisma.$queryRaw).toHaveBeenCalledTimes(1);
      expect(mockPrisma.grades.findMany).not.toHaveBeenCalled();
      expect(result).toEqual([
        { grade: 'A', count: 2 },
        { grade: 'B', count: 1 },
        { grade: 'C', count: 1 },
        { grade: 'X', count: 3 },
        { grade: 'Y', count: 4 },
      ]);
    });
  });

  describe('getEnrollmentChart', () => {
    it('returns [] when the caller has no tenant (tenant-scope guard)', async () => {
      mockDashboard.getTenantId.mockResolvedValue('');

      const result = await service.getEnrollmentChart('user-1');

      expect(result).toEqual([]);
      expect(mockPrisma.$queryRaw).not.toHaveBeenCalled();
    });

    it('counts enrollments per month over the FULL set DB-side ($queryRaw GROUP BY)', async () => {
      mockDashboard.getTenantId.mockResolvedValue('tenant-1');
      // Month buckets come pre-grouped and ORDER BY 1 from SQL; the service maps
      // the shape and coerces counts. No students.findMany page is used.
      mockPrisma.$queryRaw.mockResolvedValue([
        { month: '2026-01', enrollments: 2n },
        { month: '2026-02', enrollments: 1 },
      ]);

      const result = await service.getEnrollmentChart('user-1', 6);

      expect(mockPrisma.$queryRaw).toHaveBeenCalledTimes(1);
      expect(mockPrisma.students.findMany).not.toHaveBeenCalled();
      expect(result).toEqual([
        { month: '2026-01', enrollments: 2 },
        { month: '2026-02', enrollments: 1 },
      ]);
    });

    it('binds a start date with a zeroed time-of-day (no @db.Date drop on the 1st)', async () => {
      mockDashboard.getTenantId.mockResolvedValue('tenant-1');
      mockPrisma.$queryRaw.mockResolvedValue([]);

      await service.getEnrollmentChart('user-1', 12);

      // Prisma.sql interpolates ${tenantId} then ${startDate}; the second bound
      // value is the window start. Without zeroing the time it carries the
      // current wall-clock, so a timestamp compared against @db.Date drops a
      // student enrolled on the 1st of the earliest month.
      const sql = mockPrisma.$queryRaw.mock.calls[0][0];
      const startDate = sql.values[1] as Date;
      expect(startDate).toBeInstanceOf(Date);
      expect(startDate.getHours()).toBe(0);
      expect(startDate.getMinutes()).toBe(0);
      expect(startDate.getSeconds()).toBe(0);
      expect(startDate.getMilliseconds()).toBe(0);
      expect(startDate.getDate()).toBe(1);
    });
  });
});
