import { UnauthorizedException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { requestFixture } from '../../test/request-fixture';
import { FinancePlatformWritesController } from './finance-platform-writes.controller';
import { FinancePlatformWritesService } from './finance-platform-writes.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';

const req = requestFixture({
  user: { sub: 'u-1', userId: 'u-1', tenant_id: 't-1' },
});

describe('FinancePlatformWritesController', () => {
  let controller: FinancePlatformWritesController;
  let writes: {
    createFeeProfile: jest.Mock;
    deleteSubscriptionPlan: jest.Mock;
    createTenantInvoice: jest.Mock;
    recordSubscriptionPayment: jest.Mock;
  };

  beforeEach(async () => {
    writes = {
      createFeeProfile: jest.fn().mockResolvedValue({ id: 'fp' }),
      deleteSubscriptionPlan: jest.fn().mockResolvedValue({ success: true }),
      createTenantInvoice: jest.fn().mockResolvedValue({ invoiceId: 'si' }),
      recordSubscriptionPayment: jest
        .fn()
        .mockResolvedValue({ paymentId: 'sp' }),
    };
    const module: TestingModule = await Test.createTestingModule({
      controllers: [FinancePlatformWritesController],
      providers: [{ provide: FinancePlatformWritesService, useValue: writes }],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();
    controller = module.get(FinancePlatformWritesController);
  });

  afterEach(() => jest.clearAllMocks());

  it('createFeeProfile delegates with the caller sub', async () => {
    const dto = { name: 'T', amount: 100 };
    await controller.createFeeProfile(req, dto);
    expect(writes.createFeeProfile).toHaveBeenCalledWith('u-1', dto);
  });

  it('deletePlan delegates with the actor + id', async () => {
    await controller.deletePlan(req, 'plan-1');
    expect(writes.deleteSubscriptionPlan).toHaveBeenCalledWith(
      'u-1',
      't-1',
      'plan-1',
    );
  });

  it('deletePlan permits a tenantless global administrator', async () => {
    const noTenant = requestFixture({ user: { sub: 'u-1', userId: 'u-1' } });
    await expect(controller.deletePlan(noTenant, 'plan-1')).resolves.toEqual({
      success: true,
    });
    expect(writes.deleteSubscriptionPlan).toHaveBeenCalledWith(
      'u-1',
      undefined,
      'plan-1',
    );
  });

  it('deletePlan still refuses a missing actor', () => {
    expect(() => controller.deletePlan(requestFixture(), 'plan-1')).toThrow(
      UnauthorizedException,
    );
    expect(writes.deleteSubscriptionPlan).not.toHaveBeenCalled();
  });

  it('createTenantInvoice delegates with a numeric stamp', async () => {
    const dto = {
      amount: 100,
      description: 'June',
      due_date: '2026-07-15',
      clientRequestId: '11111111-1111-4111-8111-111111111111',
    };
    await controller.createTenantInvoice('tenant-9', dto);
    expect(writes.createTenantInvoice).toHaveBeenCalledWith(
      'tenant-9',
      dto,
      expect.any(Number),
    );
  });

  it('recordSubscriptionPayment delegates with caller sub + invoice id + dto', async () => {
    const dto = { amount: 100, method: 'mpesa', transactionId: 'TX-9' };
    expect(
      await controller.recordSubscriptionPayment(req, 'inv-1', dto),
    ).toEqual({ paymentId: 'sp' });
    expect(writes.recordSubscriptionPayment).toHaveBeenCalledWith(
      'u-1',
      'inv-1',
      dto,
    );
  });
});
