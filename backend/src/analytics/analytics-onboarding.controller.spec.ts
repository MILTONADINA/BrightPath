import { NotFoundException, UnauthorizedException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { AnalyticsOnboardingController } from './analytics-onboarding.controller';
import { AnalyticsOnboardingStateService } from './analytics-onboarding-state.service';
import { StatsService } from './stats.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RoleScopedRequest, RolesGuard } from '../auth/roles.guard';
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
  const req = {
    user: { sub: 'user-1', tenant_id: 'tenant-1' },
    authorizedRoleRows: [{ role: 'school_admin', organization_id: 'org-1' }],
  } as unknown as RoleScopedRequest;
  const caller = { userId: 'user-1', tenantId: 'tenant-1' };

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
      await controller.getOnboardingStats(mockUser, req);
      expect(mockStatsService.getOnboardingStats).toHaveBeenCalledWith(
        'user-1',
        expect.objectContaining({
          tenantId: 'tenant-1',
          organizationScope: { tenantWide: false, organizationIds: ['org-1'] },
        }),
      );
    });

    it('getOnboardingStats — falsy userId is rejected before any tenant lookup', async () => {
      await expect(
        controller.getOnboardingStats({ userId: '' }, req),
      ).rejects.toThrow(UnauthorizedException);
      expect(mockStatsService.getOnboardingStats).not.toHaveBeenCalled();
    });
  });

  describe('getIncompleteOnboarding', () => {
    it('returns the persisted incomplete state for the caller and tenant', async () => {
      const row = { id: 'os-1', persona: 'school_admin', completed_at: null };
      mockStateService.findIncomplete.mockResolvedValue(row);
      await expect(controller.getIncompleteOnboarding(mockUser)).resolves.toBe(
        row,
      );
      expect(mockStateService.findIncomplete).toHaveBeenCalledWith(caller);
    });

    it('answers a typed 404, never a null 200, when there is no incomplete state', async () => {
      mockStateService.findIncomplete.mockResolvedValue(null);
      await expect(
        controller.getIncompleteOnboarding(mockUser),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('caller identity', () => {
    it('uses sub before userId, the same precedence as SupabaseGuard', async () => {
      mockStateService.findIncomplete.mockResolvedValue({ id: 'os-1' });
      await controller.getIncompleteOnboarding({
        sub: 'sub-1',
        userId: 'other-id',
        tenant_id: 'tenant-1',
      });
      expect(mockStateService.findIncomplete).toHaveBeenCalledWith({
        userId: 'sub-1',
        tenantId: 'tenant-1',
      });
    });

    it('throws Unauthorized at the edge when neither sub nor userId is set', async () => {
      const anonymous = { tenant_id: 'tenant-1' } as unknown as typeof mockUser;
      expect(() => controller.getIncompleteOnboarding(anonymous)).toThrow(
        UnauthorizedException,
      );
      expect(() =>
        controller.createOnboardingState(
          anonymous,
          {} as CreateOnboardingStateDto,
        ),
      ).toThrow(UnauthorizedException);
      expect(mockStateService.findIncomplete).not.toHaveBeenCalled();
      expect(mockStateService.upsert).not.toHaveBeenCalled();
    });

    it('hands the service no tenant when the token has none, so it rejects', async () => {
      mockStateService.findIncomplete.mockResolvedValue({ id: 'os-1' });
      await controller.getIncompleteOnboarding({ userId: 'user-1' });
      expect(mockStateService.findIncomplete).toHaveBeenCalledWith({
        userId: 'user-1',
        tenantId: undefined,
      });
    });

    it('falls back to userId when sub is absent', async () => {
      mockStateService.findIncomplete.mockResolvedValue({ id: 'os-1' });
      await controller.getIncompleteOnboarding(mockUser);
      expect(mockStateService.findIncomplete).toHaveBeenCalledWith(caller);
    });
  });

  describe('createOnboardingState', () => {
    it('persists through the service and returns the stored row, not a fabricated one', async () => {
      const data = {
        persona: 'school_admin',
        current_step: 2,
        total_steps: 11,
        completed_steps: [1],
        skipped_steps: [],
        correlation_id: 'c-1',
        metadata: {},
      } satisfies CreateOnboardingStateDto;
      const stored = { id: 'db-row-uuid', user_id: 'user-1', ...data };
      mockStateService.upsert.mockResolvedValue(stored);

      const result = await controller.createOnboardingState(mockUser, data);

      expect(mockStateService.upsert).toHaveBeenCalledWith(caller, data);
      expect(result).toBe(stored);
    });
  });
});
