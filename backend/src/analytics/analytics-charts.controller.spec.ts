import { Test, TestingModule } from '@nestjs/testing';
import { AnalyticsChartsController } from './analytics-charts.controller';
import { AnalyticsChartsService } from './analytics-charts.service';
import { AttendanceBreakdownService } from './attendance-breakdown.service';
import { CoursePerformanceService } from './course-performance.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';

describe('AnalyticsChartsController', () => {
  let controller: AnalyticsChartsController;

  const mockService = {
    getStudentPerformanceChart: jest.fn(),
    getGradeDistributionChart: jest.fn(),
    getEnrollmentChart: jest.fn(),
  };
  const mockBreakdownService = { getAttendanceBreakdown: jest.fn() };
  const mockCoursePerformanceService = { getCoursePerformance: jest.fn() };
  const mockUser = { userId: 'user-1' };
  const req = {
    user: { sub: 'user-1', tenant_id: 'tenant-1' },
    authorizedRoleRows: [{ role: 'admin', organization_id: 'school-a' }],
  } as never;
  const context = {
    tenantId: 'tenant-1',
    userId: 'user-1',
    authorizedRoleRows: [{ role: 'admin', organization_id: 'school-a' }],
    organizationScope: {
      tenantWide: false,
      organizationIds: ['school-a'],
    },
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [AnalyticsChartsController],
      providers: [
        { provide: AnalyticsChartsService, useValue: mockService },
        {
          provide: AttendanceBreakdownService,
          useValue: mockBreakdownService,
        },
        {
          provide: CoursePerformanceService,
          useValue: mockCoursePerformanceService,
        },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get<AnalyticsChartsController>(
      AnalyticsChartsController,
    );
    jest.clearAllMocks();
  });

  it('is defined', () => {
    expect(controller).toBeDefined();
  });

  describe('getStudentPerformanceChart', () => {
    it('passes the caller userId and filters to the service (tenant derived from JWT)', async () => {
      const rows = [{ name: 'Math', average: 72.5 }];
      mockService.getStudentPerformanceChart.mockResolvedValue(rows);

      const result = await controller.getStudentPerformanceChart(
        mockUser,
        { classId: 'class-1', subjectId: 'subject-1' },
        req,
      );

      expect(mockService.getStudentPerformanceChart).toHaveBeenCalledWith(
        'user-1',
        { classId: 'class-1', subjectId: 'subject-1' },
        context,
      );
      expect(result).toBe(rows);
    });

    it('handles absent filters', async () => {
      mockService.getStudentPerformanceChart.mockResolvedValue([]);

      await controller.getStudentPerformanceChart(mockUser, {}, req);

      expect(mockService.getStudentPerformanceChart).toHaveBeenCalledWith(
        'user-1',
        { classId: undefined, subjectId: undefined },
        context,
      );
    });
  });

  describe('getGradeDistributionChart', () => {
    it('passes the caller userId and filters to the service (tenant from JWT)', async () => {
      const rows = [{ grade: 'A', count: 5 }];
      mockService.getGradeDistributionChart.mockResolvedValue(rows);

      const result = await controller.getGradeDistributionChart(
        mockUser,
        { classId: 'class-1', subjectId: 'subject-1' },
        req,
      );

      expect(mockService.getGradeDistributionChart).toHaveBeenCalledWith(
        'user-1',
        { classId: 'class-1', subjectId: 'subject-1' },
        context,
      );
      expect(result).toBe(rows);
    });
  });

  describe('getAttendanceBreakdown', () => {
    it('passes the caller userId to the service (tenant derived from JWT)', async () => {
      const breakdown = {
        total: 10,
        slices: [
          { status: 'present', label: 'Present', count: 9, percentage: 90 },
        ],
      };
      mockBreakdownService.getAttendanceBreakdown.mockResolvedValue(breakdown);

      const result = await controller.getAttendanceBreakdown(mockUser, req);

      expect(mockBreakdownService.getAttendanceBreakdown).toHaveBeenCalledWith(
        'user-1',
        context,
      );
      expect(result).toBe(breakdown);
    });
  });

  describe('getCoursePerformance', () => {
    it('passes the caller userId and filters to the service (tenant from JWT)', async () => {
      const rows = [{ name: 'Math', average: 72.5, trend: 'up' }];
      mockCoursePerformanceService.getCoursePerformance.mockResolvedValue(rows);

      const result = await controller.getCoursePerformance(
        mockUser,
        { classId: 'class-1', subjectId: 'subject-1' },
        req,
      );

      expect(
        mockCoursePerformanceService.getCoursePerformance,
      ).toHaveBeenCalledWith(
        'user-1',
        { classId: 'class-1', subjectId: 'subject-1' },
        context,
      );
      expect(result).toBe(rows);
    });
  });

  describe('getEnrollmentChart', () => {
    it('defaults the window to 12 months', async () => {
      mockService.getEnrollmentChart.mockResolvedValue([]);

      await controller.getEnrollmentChart(mockUser, req, undefined);

      expect(mockService.getEnrollmentChart).toHaveBeenCalledWith(
        'user-1',
        12,
        context,
      );
    });

    it('clamps the window to a maximum of 24 months', async () => {
      mockService.getEnrollmentChart.mockResolvedValue([]);

      await controller.getEnrollmentChart(mockUser, req, '99');

      expect(mockService.getEnrollmentChart).toHaveBeenCalledWith(
        'user-1',
        24,
        context,
      );
    });

    it('falls back to 12 for non-positive values', async () => {
      mockService.getEnrollmentChart.mockResolvedValue([]);

      await controller.getEnrollmentChart(mockUser, req, '0');

      expect(mockService.getEnrollmentChart).toHaveBeenCalledWith(
        'user-1',
        12,
        context,
      );
    });
  });
});
