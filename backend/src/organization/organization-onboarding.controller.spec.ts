import { Test, TestingModule } from '@nestjs/testing';
import { OrganizationOnboardingController } from './organization-onboarding.controller';
import { OrganizationService } from './organization.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { UpdateOnboardingStateDto } from './dto/update-onboarding-state.dto';
import { TrackOnboardingEventDto } from './dto/track-onboarding-event.dto';

describe('OrganizationOnboardingController', () => {
  let controller: OrganizationOnboardingController;

  const mockService = {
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

  describe('getTenantOnboardingStatus', () => {
    it('forwards validated keyset pagination to the service', async () => {
      const query = {
        cursor: '00000000-0000-4000-8000-000000000012',
        limit: 25,
      };
      mockService.getTenantOnboardingStatus.mockResolvedValue({
        items: [],
        total: 0,
        hasMore: false,
        nextCursor: null,
      });

      await controller.getTenantOnboardingStatus(query);

      expect(mockService.getTenantOnboardingStatus).toHaveBeenCalledWith(query);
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
    it('is refused before any write while no analytics inventory is approved (feature 83 FR-004)', async () => {
      mockService.trackOnboardingEvent.mockResolvedValue({});
      const dto = {
        eventType: 'step_completed',
        stepName: 'school_info',
        startedAt: '2026-07-29T10:00:00.000Z',
        completedAt: '2026-07-29T10:01:30.000Z',
        metadata: { source: 'portal' },
      };
      await expect(
        controller.trackOnboardingEvent(
          { sub: 'u1', tenant_id: 't1' } as any,
          dto as any,
        ),
      ).rejects.toMatchObject({
        response: { code: 'RELEASE.OPERATION.DISABLED' },
      });
      expect(mockService.trackOnboardingEvent).not.toHaveBeenCalled();
    });
  });

  describe('empty tenant claim: self-scoped onboarding never fabricates a tenant', () => {
    const noTenant = { sub: '', tenant_id: '' };

    it('getUserOnboardingState reads by sub only (no role, no tenant)', async () => {
      mockService.getUserOnboardingState.mockResolvedValue({ step: 1 });
      await expect(
        controller.getUserOnboardingState(noTenant),
      ).resolves.toEqual({ step: 1 });
      expect(mockService.getUserOnboardingState).toHaveBeenCalledWith('');
      expect(mockService.getUserOnboardingState.mock.calls[0]).toHaveLength(1);
    });

    it('updateOnboardingState forwards sub, body and the (empty) tenant claim unchanged', async () => {
      const body = new UpdateOnboardingStateDto();
      mockService.updateOnboardingState.mockResolvedValue({ ok: true });
      await controller.updateOnboardingState(noTenant, body);
      expect(mockService.updateOnboardingState).toHaveBeenCalledWith(
        '',
        body,
        '',
        undefined,
      );
    });

    it('completeOnboarding completes by sub only (no role, no tenant)', async () => {
      mockService.completeOnboarding.mockResolvedValue({ ok: true });
      await controller.completeOnboarding(noTenant);
      expect(mockService.completeOnboarding).toHaveBeenCalledWith('');
      expect(mockService.completeOnboarding.mock.calls[0]).toHaveLength(1);
    });

    it('trackOnboardingEvent is refused as RELEASE.OPERATION.DISABLED and persists nothing', async () => {
      await expect(
        controller.trackOnboardingEvent(
          noTenant,
          new TrackOnboardingEventDto(),
        ),
      ).rejects.toMatchObject({
        response: { code: 'RELEASE.OPERATION.DISABLED' },
      });
      expect(mockService.trackOnboardingEvent).not.toHaveBeenCalled();
    });
  });
});
