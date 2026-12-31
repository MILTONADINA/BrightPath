import { Test, TestingModule } from '@nestjs/testing';
import { PlatformSubscriptionsController } from './platform-subscriptions.controller';
import { PlatformService } from './platform.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { OperatorPickerGuard } from './operator-picker.guard';
import { PlatformOperatorGrantGuard } from './platform-operator-grant.guard';

// These three cases moved verbatim from platform-tenants.controller.spec.ts
// when R101 split the subscription endpoints out of PlatformTenantsController
// (prettier expanded a signature and pushed that file to 152 against the
// 150-line controller cap). Routes, guards and roles are unchanged, so the
// assertions are unchanged too — this is a pure file split, and keeping the
// tests proves the delegation still behaves identically.
describe('PlatformSubscriptionsController', () => {
  let controller: PlatformSubscriptionsController;
  let platform: {
    upsertSubscriptionPlan: jest.Mock;
    getTenantSubscription: jest.Mock;
    upsertTenantSubscription: jest.Mock;
  };

  beforeEach(async () => {
    platform = {
      upsertSubscriptionPlan: jest.fn(),
      getTenantSubscription: jest.fn(),
      upsertTenantSubscription: jest.fn(),
    };
    const module: TestingModule = await Test.createTestingModule({
      controllers: [PlatformSubscriptionsController],
      providers: [{ provide: PlatformService, useValue: platform }],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(PlatformOperatorGrantGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(OperatorPickerGuard)
      .useValue({ canActivate: () => true })
      .compile();
    controller = module.get(PlatformSubscriptionsController);
  });

  afterEach(() => jest.clearAllMocks());

  it('upsertSubscriptionPlan forwards plan body', () => {
    platform.upsertSubscriptionPlan.mockReturnValue({ id: 'plan-1' });
    const result = controller.upsertSubscriptionPlan({ name: 'Pro' } as never);
    expect(platform.upsertSubscriptionPlan).toHaveBeenCalledWith({
      name: 'Pro',
    });
    expect(result).toEqual({ id: 'plan-1' });
  });

  it('getTenantSubscription forwards tenantId', async () => {
    platform.getTenantSubscription.mockResolvedValue({ plan: 'pro' });
    const result = await controller.getTenantSubscription('tenant-1');
    expect(platform.getTenantSubscription).toHaveBeenCalledWith('tenant-1');
    expect(result).toEqual({ plan: 'pro' });
  });

  it('upsertTenantSubscription is retired (feature 36 US-36.2) and reaches no service', () => {
    let caught: unknown;
    try {
      controller.upsertTenantSubscription('tenant-1');
    } catch (error) {
      caught = error;
    }
    expect(caught).toMatchObject({ code: 'PLATFORM.OPERATION.RETIRED' });
    expect((caught as { getStatus(): number }).getStatus()).toBe(410);
    expect(platform.upsertTenantSubscription).not.toHaveBeenCalled();
  });
});
