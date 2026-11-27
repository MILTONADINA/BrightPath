import { Test, TestingModule } from '@nestjs/testing';
import { UnauthorizedException } from '@nestjs/common';
import { AnalyticsOnboardingController } from './analytics-onboarding.controller';
import { AnalyticsOnboardingStateService } from './analytics-onboarding-state.service';
import { StatsService } from './stats.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { CreateOnboardingStateDto } from './dto/create-onboarding-state.dto';

describe('AnalyticsOnboardingController', () => {
  let controller: AnalyticsOnboardingController;

  const mockStatsService = {
    getOnboardingStats: jest.fn(),
  };
  const mockStateService = {
    upsert: jest.fn(),
    findIncomplete: jest.fn(),
  };

  const mockUser = { userId: 'user-1', tenant_id: 'tenant-1' };
  const caller = { userId: 'user-1', tenantId: 'tenant-1' };
  const dto: CreateOnboardingStateDto = {
    persona: 'school_admin',
    current_step: 3,
    total_steps: 11,
    completed_steps: [1, 2],
    skipped_steps: [4],
    correlation_id: '6f1c2a52-3b0e-4c7d-9f55-0b6d1c0a9e11',
    metadata: { source: 'wizard' },
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [AnalyticsOnboardingController],
      providers: [
        { provide: StatsService, useValue: mockStatsService },
        {
          provide: AnalyticsOnboardingStateService,
          useValue: mockStateService,
        },
      ],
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

    it('rejects an empty userId with 401 before touching stats', async () => {
      await expect(
        controller.getOnboardingStats({ userId: '' }),
      ).rejects.toBeInstanceOf(UnauthorizedException);
      expect(mockStatsService.getOnboardingStats).not.toHaveBeenCalled();
    });
  });

  describe('getIncompleteOnboarding', () => {
    it('returns the caller tenant-scoped incomplete state from the service', async () => {
      const state = { id: 'row-1', completed_steps: [1] };
      mockStateService.findIncomplete.mockResolvedValue(state);
      await expect(controller.getIncompleteOnboarding(mockUser)).resolves.toBe(
        state,
      );
      expect(mockStateService.findIncomplete).toHaveBeenCalledWith(caller);
    });

    it('returns null when the caller has no incomplete state', async () => {
      mockStateService.findIncomplete.mockResolvedValue(null);
      await expect(
        controller.getIncompleteOnboarding(mockUser),
      ).resolves.toBeNull();
    });
  });

  describe('createOnboardingState', () => {
    it('persists through the service with JWT-derived identity and returns the stored row', async () => {
      const stored = {
        id: 'row-1',
        user_id: 'user-1',
        completed_steps: [1, 2],
      };
      mockStateService.upsert.mockResolvedValue(stored);
      const result = await controller.createOnboardingState(mockUser, dto);
      expect(mockStateService.upsert).toHaveBeenCalledWith(caller, dto);
      expect(result).toBe(stored);
    });

    it('prefers the JWT sub over the userId alias, as SupabaseGuard does', async () => {
      mockStateService.upsert.mockResolvedValue({ id: 'row-1' });
      await controller.createOnboardingState(
        { userId: 'alias', sub: 'user-1', tenant_id: 'tenant-1' },
        dto,
      );
      expect(mockStateService.upsert).toHaveBeenCalledWith(caller, dto);
    });
  });
});
