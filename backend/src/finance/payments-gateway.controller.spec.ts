import { Test, TestingModule } from '@nestjs/testing';
import { PaymentsGatewayController } from './payments-gateway.controller';
import { PaymentsGatewayService } from './payments-gateway.service';
import { FinanceBankService } from './finance-bank.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import type { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { MobileMoneyEntitlementGuard } from './mobile-money-entitlement.guard';
import { GUARDS_METADATA } from '@nestjs/common/constants';

const req = {
  user: { sub: 'u-1' },
  userRoles: ['admin'],
  authorizedRoles: ['admin'],
  headers: { 'x-request-id': 'refund-operation-1' },
} as unknown as AuthenticatedRequest;

describe('PaymentsGatewayController', () => {
  let controller: PaymentsGatewayController;
  let service: jest.Mocked<PaymentsGatewayService>;
  let bank: jest.Mocked<FinanceBankService>;

  beforeEach(async () => {
    service = {
      findByReference: jest.fn().mockResolvedValue({ id: 'pay-1' }),
      airtelInitiate: jest.fn().mockResolvedValue({ id: 'pay-2' }),
      stripeRefund: jest.fn().mockResolvedValue({
        success: true,
        refund_id: 're_1',
        status: 'completed',
      }),
    } as unknown as jest.Mocked<PaymentsGatewayService>;
    bank = {
      bankInitiate: jest.fn().mockResolvedValue({ id: 'pay-3' }),
    } as unknown as jest.Mocked<FinanceBankService>;
    const module: TestingModule = await Test.createTestingModule({
      controllers: [PaymentsGatewayController],
      providers: [
        { provide: PaymentsGatewayService, useValue: service },
        { provide: FinanceBankService, useValue: bank },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(MobileMoneyEntitlementGuard)
      .useValue({ canActivate: () => true })
      .compile();
    controller = module.get(PaymentsGatewayController);
  });

  afterEach(() => jest.clearAllMocks());

  it('gates the legacy Airtel initiation alias', () => {
    const guards =
      (Reflect.getMetadata(
        GUARDS_METADATA,
        PaymentsGatewayController.prototype.airtel,
      ) as Array<{ name?: string }> | undefined) ?? [];
    expect(guards.map((guard) => guard.name)).toContain(
      'MobileMoneyEntitlementGuard',
    );
  });

  it('byReference delegates with sub, reference and authorizedRoles', async () => {
    await controller.byReference('pi_123', req);
    expect(service.findByReference).toHaveBeenCalledWith('u-1', 'pi_123', [
      'admin',
    ]);
  });

  it('byReference forwards an empty roles array when req.userRoles is absent', async () => {
    await controller.byReference('pi_123', {
      user: { sub: 'u-1' },
    } as unknown as AuthenticatedRequest);
    expect(service.findByReference).toHaveBeenCalledWith('u-1', 'pi_123', []);
  });

  it('airtel delegates with sub and dto', async () => {
    const dto = {
      invoiceId: 'inv-1',
      reference: 'AIRTEL-1',
      phoneNumber: '256772123456',
      amount: 5000,
    };
    await controller.airtel(dto, req);
    expect(service.airtelInitiate).toHaveBeenCalledWith('u-1', dto, ['admin']);
  });

  it('stripeRefund delegates with sub and dto', async () => {
    const dto = {
      transactionId: 'pay-1',
      payment_intent_id: 'pi_1',
      amount: 100,
    };
    await controller.stripeRefund(dto, req);
    expect(service.stripeRefund).toHaveBeenCalledWith(
      'u-1',
      dto,
      'refund-operation-1',
    );
  });

  it('stripeRefund prefers an explicit idempotency key over the trace id', async () => {
    const dto = { transactionId: 'pay-1', amount: 100 };
    await controller.stripeRefund(dto, {
      user: { sub: 'u-1' },
      headers: {
        'idempotency-key': 'logical-refund-7',
        'x-request-id': 'trace-only-9',
      },
    } as unknown as AuthenticatedRequest);

    expect(service.stripeRefund).toHaveBeenCalledWith(
      'u-1',
      dto,
      'logical-refund-7',
    );
  });

  it('bankInitiate delegates to the bank service with sub and dto', async () => {
    const dto = {
      payment_reference: '11111111-1111-1111-1111-111111111111',
      amount: 500,
      payment_method: 'bank_transfer',
    };
    const res = await controller.bankInitiate(dto, req);
    expect(res).toEqual({ id: 'pay-3' });
    expect(bank.bankInitiate).toHaveBeenCalledWith('u-1', dto, ['admin']);
  });
});
