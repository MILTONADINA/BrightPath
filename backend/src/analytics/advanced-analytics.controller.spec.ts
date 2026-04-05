import { Test, TestingModule } from '@nestjs/testing';
import { AdvancedAnalyticsController } from './advanced-analytics.controller';
import { AdvancedAnalyticsService } from './advanced-analytics.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';

describe('AdvancedAnalyticsController', () => {
  let controller: AdvancedAnalyticsController;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [AdvancedAnalyticsController],
      providers: [
        { provide: AdvancedAnalyticsService, useValue: {} },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get<AdvancedAnalyticsController>(AdvancedAnalyticsController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('endpoint delegation', () => {
    const mockSvc = {
      getPerformanceTrends: jest.fn().mockResolvedValue([]),
      getStudentsAtRisk: jest.fn().mockResolvedValue([]),
      getStudentEngagement: jest.fn().mockResolvedValue({}),
      getAdvancedAnalytics: jest.fn().mockResolvedValue({}),
      getClassPerformanceComparison: jest.fn().mockResolvedValue([]),
    };
    let ctrl;
    beforeEach(async () => {
      const mod = await Test.createTestingModule({
        controllers: [AdvancedAnalyticsController],
        providers: [{ provide: AdvancedAnalyticsService, useValue: mockSvc }],
      })
        .overrideGuard(SupabaseGuard).useValue({ canActivate: () => true })
        .overrideGuard(RolesGuard).useValue({ canActivate: () => true })
        .compile();
      ctrl = mod.get(AdvancedAnalyticsController);
    });

    it('getPerformanceTrends delegates', async () => {
      await ctrl.getPerformanceTrends({ sub: 'u1' }, 's1', 'term1');
      expect(mockSvc.getPerformanceTrends).toHaveBeenCalledWith('u1', 's1', 'term1');
    });

    it('getStudentsAtRisk delegates', async () => {
      await ctrl.getStudentsAtRisk({ sub: 'u1' });
      expect(mockSvc.getStudentsAtRisk).toHaveBeenCalledWith('u1');
    });

    it('getClassPerformanceComparison delegates', async () => {
      await ctrl.getClassPerformanceComparison({ sub: 'u1' }, 'ay1');
      expect(mockSvc.getClassPerformanceComparison).toHaveBeenCalledWith('u1', 'ay1');
    });
  });

});
