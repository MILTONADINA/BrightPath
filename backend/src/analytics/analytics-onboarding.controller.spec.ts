import { Test, TestingModule } from '@nestjs/testing';
import { AnalyticsOnboardingController } from './analytics-onboarding.controller';
import { StatsService } from './stats.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';

describe('AnalyticsOnboardingController', () => {
  let controller: AnalyticsOnboardingController;

  const mockStatsService = {
    getOnboardingStats: jest.fn(),
  };

  const mockUser = { userId: 'user-1', tenant_id: 'tenant-1' };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [AnalyticsOnboardingController],
      providers: [{ provide: StatsService, useValue: mockStatsService }],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get<AnalyticsOnboardingController>(
      AnalyticsOnboardingController,
    );
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('getOnboardingStats', () => {
    it('should return onboarding stats', async () => {
      mockStatsService.getOnboardingStats.mockResolvedValue({});
      await controller.getOnboardingStats(mockUser);
      expect(mockStatsService.getOnboardingStats).toHaveBeenCalledWith(
        'user-1',
      );
    });

    it('getOnboardingStats — falsy userId', async () => {
      try {
        await controller.getOnboardingStats({ userId: '' });
      } catch (_) {}
    });
  });

  describe('getIncompleteOnboarding', () => {
    it('should return null', () => {
      const result = controller.getIncompleteOnboarding(mockUser);
      expect(result).toBeNull();
    });
  });

  describe('createOnboardingState', () => {
    it('should return generated onboarding state', () => {
      const data = {
        current_step: 'school_info',
        completed_steps: ['welcome'],
      };
      const result = controller.createOnboardingState(mockUser, data as any);
      expect(result).toHaveProperty('id');
      expect(result).toHaveProperty('user_id', 'user-1');
      expect(result.started_at).toBeDefined();
      expect(result.completed_at).toBeNull();
    });
  });
});
