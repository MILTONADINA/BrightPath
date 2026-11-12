import { Test, TestingModule } from '@nestjs/testing';
import { PaymentsGatewayController } from './payments-gateway.controller';
import { PaymentsGatewayService } from './payments-gateway.service';
import { FinanceBankService } from './finance-bank.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import type { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { MobileMoneyEntitlementGuard } from './mobile-money-entitlement.guard';
import { LegacyPromptAdmissionGuard } from './legacy-prompt-admission.guard';
import { GUARDS_METADATA } from '@nestjs/common/constants';

const REFUND_OPERATION = '22222222-2222-4222-8222-222222222222';
const organizationScope = {
  tenantWide: false,
  organizationIds: ['school-a'],
};
const req = {
  user: { sub: 'u-1' },
  userRoles: ['admin'],
  authorizedRoles: ['admin'],
  organizationScope,
  headers: {
    'idempotency-key': REFUND_OPERATION,
    'x-request-id': 'trace-only-1',
  },
} as unknown as RoleScopedRequest;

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
      // FR-006 PROMPT admission is driven for real in its own describe below / FR-006 spec.
      .overrideGuard(LegacyPromptAdmissionGuard)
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
      REFUND_OPERATION,
      organizationScope,
    );
  });

  it('stripeRefund prefers an explicit idempotency key over the trace id', async () => {
    const dto = { transactionId: 'pay-1', amount: 100 };
    await controller.stripeRefund(dto, {
      user: { sub: 'u-1' },
      headers: {
        'idempotency-key': '33333333-3333-4333-8333-333333333333',
        'x-request-id': 'trace-only-9',
      },
    } as unknown as RoleScopedRequest);

    expect(service.stripeRefund).toHaveBeenCalledWith(
      'u-1',
      dto,
      '33333333-3333-4333-8333-333333333333',
      undefined,
    );
  });

  it('stripeRefund rejects a changing trace id when no logical idempotency key exists', () => {
    const dto = { transactionId: 'pay-1', amount: 100 };

    expect(() =>
      controller.stripeRefund(dto, {
        user: { sub: 'u-1' },
        headers: { 'x-request-id': 'fresh-trace-per-request' },
      } as unknown as RoleScopedRequest),
    ).toThrow('Idempotency-Key must be a client-generated UUID v4');
    expect(service.stripeRefund).not.toHaveBeenCalled();
  });

  it('stripeRefund rejects a malformed logical key before the money service', () => {
    const dto = { transactionId: 'pay-1', amount: 100 };

    expect(() =>
      controller.stripeRefund(dto, {
        user: { sub: 'u-1' },
        headers: { 'idempotency-key': 'not-a-refund-uuid' },
      } as unknown as RoleScopedRequest),
    ).toThrow('Idempotency-Key must be a client-generated UUID v4');
    expect(service.stripeRefund).not.toHaveBeenCalled();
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
