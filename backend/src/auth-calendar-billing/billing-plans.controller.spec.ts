import { Test, TestingModule } from '@nestjs/testing';
import { BillingPlansController } from './billing-plans.controller';
import { AuthCalendarBillingService } from './auth-calendar-billing.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';

describe('BillingPlansController', () => {
  let controller: BillingPlansController;
  let service: { getTenantId: jest.Mock; getActivePlanInstance: jest.Mock };

  beforeEach(async () => {
    service = {
      getTenantId: jest.fn(),
      getActivePlanInstance: jest.fn(),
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

    const result = await controller.getActivePlan({ sub: 'u-1' });

    expect(result).toBe(plan);
    expect(service.getTenantId).toHaveBeenCalledWith('u-1');
    expect(service.getActivePlanInstance).toHaveBeenCalledWith('t-1');
  });

  it('returns null when there is no active plan', async () => {
    service.getTenantId.mockResolvedValue('t-1');
    service.getActivePlanInstance.mockResolvedValue(null);
    const result = await controller.getActivePlan({ sub: 'u-1' });
    expect(result).toBeNull();
  });
});
