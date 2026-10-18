import { Test, TestingModule } from '@nestjs/testing';
import { BillingPlansController } from './billing-plans.controller';
import { AuthCalendarBillingService } from './auth-calendar-billing.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { SKIP_SUBSCRIPTION_KEY } from '../common/decorators/skip-subscription.decorator';
import { ForbiddenException } from '@nestjs/common';

describe('BillingPlansController', () => {
  let controller: BillingPlansController;
  let service: {
    getTenantId: jest.Mock;
    getActivePlanInstance: jest.Mock;
    getPlanTier: jest.Mock;
  };

  beforeEach(async () => {
    service = {
      getTenantId: jest.fn(),
      getActivePlanInstance: jest.fn(),
      getPlanTier: jest.fn(),
    };
    const module: TestingModule = await Test.createTestingModule({
      controllers: [BillingPlansController],
      providers: [{ provide: AuthCalendarBillingService, useValue: service }],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();
    controller = module.get(BillingPlansController);
  });

  afterEach(() => jest.clearAllMocks());

  it('resolves the tenant then returns its active plan instance', async () => {
    service.getTenantId.mockResolvedValue('t-1');
    const plan = { id: 'pi-1', tenant_id: 't-1', status: 'active' };
    service.getActivePlanInstance.mockResolvedValue(plan);

    const result = await controller.getActivePlan({
      user: { sub: 'u-1', tenant_id: 't-1' },
      organizationScope: { tenantWide: true, organizationIds: [] },
    } as never);

    expect(result).toBe(plan);
    expect(service.getTenantId).toHaveBeenCalledWith('u-1');
    expect(service.getActivePlanInstance).toHaveBeenCalledWith('t-1');
  });

  it('exempts only the blocked-subscription active-plan read', () => {
    expect(
      Reflect.getMetadata(
        SKIP_SUBSCRIPTION_KEY,
        BillingPlansController.prototype.getActivePlan,
      ),
    ).toBe(true);
    expect(
      Reflect.getMetadata(
        SKIP_SUBSCRIPTION_KEY,
        BillingPlansController.prototype.getPlanTier,
      ),
    ).not.toBe(true);
    expect(
      Reflect.getMetadata(SKIP_SUBSCRIPTION_KEY, BillingPlansController),
    ).not.toBe(true);
  });

  it('returns null when there is no active plan', async () => {
    service.getTenantId.mockResolvedValue('t-1');
    service.getActivePlanInstance.mockResolvedValue(null);
    const result = await controller.getActivePlan({
      user: { sub: 'u-1', tenant_id: 't-1' },
      organizationScope: { tenantWide: true, organizationIds: [] },
    } as never);
    expect(result).toBeNull();
  });

  it('rejects organization-scoped billing reads', async () => {
    await expect(
      controller.getActivePlan({
        user: { sub: 'u-1', tenant_id: 't-1' },
        organizationScope: {
          tenantWide: false,
          organizationIds: ['school-1'],
        },
      } as never),
    ).rejects.toThrow(ForbiddenException);
    expect(service.getTenantId).not.toHaveBeenCalled();
  });

  it('rejects active-plan reads without a tenant-bound JWT', async () => {
    await expect(
      controller.getActivePlan({
        user: { sub: 'u-1' },
        organizationScope: { tenantWide: true, organizationIds: [] },
      } as never),
    ).rejects.toThrow(ForbiddenException);
    expect(service.getTenantId).not.toHaveBeenCalled();
  });

  it('returns the plan tier for a plan id', async () => {
    service.getPlanTier.mockResolvedValue({ tier_name: 'professional' });
    const result = await controller.getPlanTier('p-1');
    expect(result).toEqual({ tier_name: 'professional' });
    expect(service.getPlanTier).toHaveBeenCalledWith('p-1');
  });
});
