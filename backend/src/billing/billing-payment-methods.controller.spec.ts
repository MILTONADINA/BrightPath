import { requestFixture } from '../../test/request-fixture';
import { UnauthorizedException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { BillingPaymentMethodsController } from './billing-payment-methods.controller';
import { BillingPaymentMethodsService } from './billing-payment-methods.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';

describe('BillingPaymentMethodsController', () => {
  let controller: BillingPaymentMethodsController;
  const svc = { remove: jest.fn(), setDefault: jest.fn() };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [BillingPaymentMethodsController],
      providers: [{ provide: BillingPaymentMethodsService, useValue: svc }],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();
    controller = module.get(BillingPaymentMethodsController);
  });

  afterEach(() => jest.clearAllMocks());

  const req: any = {
    user: { sub: 'u1', tenant_id: 't1' },
    organizationScope: { tenantWide: true, organizationIds: [] },
  };

  it('remove delegates with the caller sub and id', () => {
    svc.remove.mockReturnValue({ success: true });
    expect(controller.remove(req, 'pm1')).toEqual({ success: true });
    expect(svc.remove).toHaveBeenCalledWith('u1', 'pm1', 't1');
  });

  it('setDefault delegates with the caller sub and id', () => {
    svc.setDefault.mockReturnValue({ success: true });
    expect(controller.setDefault(req, 'pm1')).toEqual({ success: true });
    expect(svc.setDefault).toHaveBeenCalledWith('u1', 'pm1', 't1');
  });

  it('falls back to an empty subject when the JWT user is absent', async () => {
    svc.remove.mockReturnValue({});
    await expect(async () =>
      controller.remove(
        requestFixture({
          organizationScope: { tenantWide: true, organizationIds: [] },
        }),
        'pm1',
      ),
    ).rejects.toBeInstanceOf(UnauthorizedException);
    expect(svc.remove).not.toHaveBeenCalled();
  });

  it('rejects a school-scoped finance role before mutating tenant-global payment methods', () => {
    expect(() =>
      controller.setDefault(
        {
          user: { sub: 'u1' },
          organizationScope: {
            tenantWide: false,
            organizationIds: ['school-a'],
          },
        } as any,
        'pm1',
      ),
    ).toThrow('Tenant-wide authority is required');
    expect(svc.setDefault).not.toHaveBeenCalled();
  });
});
