import { Test, TestingModule } from '@nestjs/testing';
import { AnalyticsController } from './analytics.controller';
import { StatsService } from './stats.service';
import { InsightsService } from './insights.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';

describe('AnalyticsController', () => {
  let controller: AnalyticsController;

  const mockStatsService = {
    getDashboardStats: jest.fn(),
    getAttendanceTrends: jest.fn(),
    getFinancialTrends: jest.fn(),
    getAcademicPerformance: jest.fn(),
    getOnboardingStats: jest.fn(),
    getRecentSignups: jest.fn(),
    fetchValidationRules: jest.fn(),
    calculateRealTimeUsage: jest.fn(),
    fetchSystemHealthMetrics: jest.fn(),
    fetchPerformanceMetrics: jest.fn(),
    getNetworkAnalytics: jest.fn(),
    getStudentEnrollmentStats: jest.fn(),
    getOnboardingFunnelData: jest.fn(),
    trackOnboardingEvent: jest.fn(),
    getClassComparisons: jest.fn(),
    getAttendanceByClass: jest.fn(),
    getRevenueByPaymentMethod: jest.fn(),
    getTopPerformers: jest.fn(),
    fetchEngagementMetrics: jest.fn(),
  };

  const mockInsightsService = {
    getInsights: jest.fn(),
    clearCache: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [AnalyticsController],
      providers: [
        { provide: StatsService, useValue: mockStatsService },
        { provide: InsightsService, useValue: mockInsightsService },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get<AnalyticsController>(AnalyticsController);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  it('should have GET methods', () => {
    expect(controller.getDashboardStats).toBeDefined();
    expect(controller.getAttendanceTrends).toBeDefined();
    expect(controller.getFinancialTrends).toBeDefined();
    expect(controller.getAcademicPerformance).toBeDefined();
    expect(controller.getSchoolStats).toBeDefined();
  });

  it('should have POST methods', () => {
    expect(controller.refreshInsights).toBeDefined();
    expect(controller.trackOnboardingEvent).toBeDefined();
    expect(controller.createOnboardingState).toBeDefined();
  });
});
