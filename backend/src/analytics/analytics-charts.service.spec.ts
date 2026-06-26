import { Test, TestingModule } from '@nestjs/testing';
import { AnalyticsChartsService } from './analytics-charts.service';
import { PrismaService } from '../prisma/prisma.service';
import { StatsDashboardService } from './stats-dashboard.service';

describe('AnalyticsChartsService', () => {
  let service: AnalyticsChartsService;

  const mockPrisma = {
    grades: { findMany: jest.fn() },
    students: { findMany: jest.fn() },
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
      expect(mockPrisma.grades.findMany).not.toHaveBeenCalled();
    });

    it('scopes the query to the JWT-derived tenant and averages by subject', async () => {
      mockDashboard.getTenantId.mockResolvedValue('tenant-1');
      mockPrisma.grades.findMany.mockResolvedValue([
        { subject_id: 's1', percentage: 80, subjects: { name: 'Math' } },
        { subject_id: 's1', percentage: 60, subjects: { name: 'Math' } },
        { subject_id: 's2', percentage: 90, subjects: { name: 'English' } },
        { subject_id: null, percentage: 10, subjects: null },
      ]);

      const result = await service.getStudentPerformanceChart('user-1', {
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
        }),
      );
      expect(result).toEqual([
        { name: 'English', average: 90 },
        { name: 'Math', average: 70 },
      ]);
    });
  });

  describe('getGradeDistributionChart', () => {
    it('returns [] when the caller has no tenant (tenant-scope guard)', async () => {
      mockDashboard.getTenantId.mockResolvedValue('');

      const result = await service.getGradeDistributionChart('user-1');

      expect(result).toEqual([]);
      expect(mockPrisma.grades.findMany).not.toHaveBeenCalled();
    });

    it('buckets by letter_grade in canonical order, scoped to the JWT tenant', async () => {
      mockDashboard.getTenantId.mockResolvedValue('tenant-1');
      mockPrisma.grades.findMany.mockResolvedValue([
        { letter_grade: 'A', percentage: 85 },
        { letter_grade: 'a', percentage: 81 },
        { letter_grade: 'C', percentage: 65 },
        { letter_grade: 'B', percentage: 72 },
      ]);

      const result = await service.getGradeDistributionChart('user-1', {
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
        }),
      );
      expect(result).toEqual([
        { grade: 'A', count: 2 },
        { grade: 'B', count: 1 },
        { grade: 'C', count: 1 },
      ]);
    });

    it('derives a letter from percentage when letter_grade is missing', async () => {
      mockDashboard.getTenantId.mockResolvedValue('tenant-1');
      mockPrisma.grades.findMany.mockResolvedValue([
        { letter_grade: null, percentage: 95 }, // A
        { letter_grade: null, percentage: 30 }, // F
        { letter_grade: '', percentage: 55 }, // D
      ]);

      const result = await service.getGradeDistributionChart('user-1');

      expect(result).toEqual([
        { grade: 'A', count: 1 },
        { grade: 'D', count: 1 },
        { grade: 'F', count: 1 },
      ]);
    });
  });

  describe('getEnrollmentChart', () => {
    it('returns [] when the caller has no tenant (tenant-scope guard)', async () => {
      mockDashboard.getTenantId.mockResolvedValue('');

      const result = await service.getEnrollmentChart('user-1');

      expect(result).toEqual([]);
      expect(mockPrisma.students.findMany).not.toHaveBeenCalled();
    });

    it('buckets students by enrollment month, sorted ascending', async () => {
      mockDashboard.getTenantId.mockResolvedValue('tenant-1');
      mockPrisma.students.findMany.mockResolvedValue([
        { enrollment_date: new Date('2026-01-15T00:00:00Z') },
        { enrollment_date: new Date('2026-01-20T00:00:00Z') },
        { enrollment_date: new Date('2026-02-02T00:00:00Z') },
        { enrollment_date: null },
      ]);

      const result = await service.getEnrollmentChart('user-1', 6);

      expect(mockPrisma.students.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            tenant_id: 'tenant-1',
            deleted_at: null,
          }),
        }),
      );
      expect(result).toEqual([
        { month: '2026-01', enrollments: 2 },
        { month: '2026-02', enrollments: 1 },
      ]);
    });
  });
});
