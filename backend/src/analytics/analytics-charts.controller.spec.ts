import { Test, TestingModule } from '@nestjs/testing';
import { AnalyticsChartsController } from './analytics-charts.controller';
import { AnalyticsChartsService } from './analytics-charts.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';

describe('AnalyticsChartsController', () => {
  let controller: AnalyticsChartsController;

  const mockService = {
    getStudentPerformanceChart: jest.fn(),
    getEnrollmentChart: jest.fn(),
  };
  const mockUser = { userId: 'user-1' };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [AnalyticsChartsController],
      providers: [{ provide: AnalyticsChartsService, useValue: mockService }],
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

      const result = await controller.getStudentPerformanceChart(mockUser, {
        classId: 'class-1',
        subjectId: 'subject-1',
      });

      expect(mockService.getStudentPerformanceChart).toHaveBeenCalledWith(
        'user-1',
        { classId: 'class-1', subjectId: 'subject-1' },
      );
      expect(result).toBe(rows);
    });

    it('handles absent filters', async () => {
      mockService.getStudentPerformanceChart.mockResolvedValue([]);

      await controller.getStudentPerformanceChart(mockUser, {});

      expect(mockService.getStudentPerformanceChart).toHaveBeenCalledWith(
        'user-1',
        { classId: undefined, subjectId: undefined },
      );
    });
  });

  describe('getEnrollmentChart', () => {
    it('defaults the window to 12 months', async () => {
      mockService.getEnrollmentChart.mockResolvedValue([]);

      await controller.getEnrollmentChart(mockUser, undefined);

      expect(mockService.getEnrollmentChart).toHaveBeenCalledWith('user-1', 12);
    });

    it('clamps the window to a maximum of 24 months', async () => {
      mockService.getEnrollmentChart.mockResolvedValue([]);

      await controller.getEnrollmentChart(mockUser, '99');

      expect(mockService.getEnrollmentChart).toHaveBeenCalledWith('user-1', 24);
    });

    it('falls back to 12 for non-positive values', async () => {
      mockService.getEnrollmentChart.mockResolvedValue([]);

      await controller.getEnrollmentChart(mockUser, '0');

      expect(mockService.getEnrollmentChart).toHaveBeenCalledWith('user-1', 12);
    });
  });
});
