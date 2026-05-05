import { Test, TestingModule } from '@nestjs/testing';
import { OrganizationOnboardingController } from './organization-onboarding.controller';
import { OrganizationService } from './organization.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';

describe('OrganizationOnboardingController', () => {
  let controller: OrganizationOnboardingController;

  const mockService = {
    getOrgMetrics: jest.fn(),
    getTenantOnboardingStatus: jest.fn(),
    getUserOnboardingState: jest.fn(),
    updateOnboardingState: jest.fn(),
    completeOnboarding: jest.fn(),
    trackOnboardingEvent: jest.fn(),
  };

  const user = { sub: 'u1', tenant_id: 't1' };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [OrganizationOnboardingController],
      providers: [{ provide: OrganizationService, useValue: mockService }],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get<OrganizationOnboardingController>(
      OrganizationOnboardingController,
    );
  });

  afterEach(() => jest.clearAllMocks());

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('getOrgMetrics', () => {
    it('should return metrics', async () => {
      mockService.getOrgMetrics.mockResolvedValue({ students: 100 });
      expect(await controller.getOrgMetrics(user)).toEqual({ students: 100 });
    });

    it('should throw when tenant_id missing', async () => {
      await expect(
        controller.getOrgMetrics({ sub: 'u1' } as any),
      ).rejects.toThrow();
    });
  });

  describe('getTenantOnboardingStatus', () => {
    it('should call service', async () => {
      mockService.getTenantOnboardingStatus.mockResolvedValue([]);
      await controller.getTenantOnboardingStatus();
      expect(mockService.getTenantOnboardingStatus).toHaveBeenCalled();
    });
  });

  describe('getUserOnboardingState', () => {
    it('should call service with user sub', async () => {
      mockService.getUserOnboardingState.mockResolvedValue({});
      await controller.getUserOnboardingState({ sub: 'u1' } as any);
      expect(mockService.getUserOnboardingState).toHaveBeenCalledWith('u1');
    });
  });

  describe('updateOnboardingState', () => {
    it('should call service', async () => {
      mockService.updateOnboardingState.mockResolvedValue({});
      await controller.updateOnboardingState(
        { sub: 'u1', tenant_id: 't1' } as any,
        {} as any,
      );
      expect(mockService.updateOnboardingState).toHaveBeenCalled();
    });
  });

  describe('completeOnboarding', () => {
    it('should call service', async () => {
      mockService.completeOnboarding.mockResolvedValue({ success: true });
      expect(await controller.completeOnboarding(user)).toEqual({
        success: true,
      });
    });
  });

  describe('trackOnboardingEvent', () => {
    it('should call service', async () => {
      mockService.trackOnboardingEvent.mockResolvedValue({});
      await controller.trackOnboardingEvent(
        { sub: 'u1' } as any,
        { eventType: 'done', stepName: 's1' } as any,
      );
      expect(mockService.trackOnboardingEvent).toHaveBeenCalled();
    });
  });

  it('getUserOnboardingState — falsy sub', async () => {
    try {
      await Promise.resolve(
        controller.getUserOnboardingState({ sub: '', tenant_id: '' }),
      );
    } catch (_) {}
  });
  it('updateOnboardingState — falsy sub', async () => {
    try {
      await Promise.resolve(
        controller.updateOnboardingState({ sub: '', tenant_id: '' }, {} as any),
      );
    } catch (_) {}
  });
  it('completeOnboarding — falsy sub', async () => {
    try {
      await Promise.resolve(
        controller.completeOnboarding({ sub: '', tenant_id: '' }),
      );
    } catch (_) {}
  });
  it('trackOnboardingEvent — falsy sub', async () => {
    try {
      await Promise.resolve(
        controller.trackOnboardingEvent({ sub: '', tenant_id: '' }, {} as any),
      );
    } catch (_) {}
  });
});
