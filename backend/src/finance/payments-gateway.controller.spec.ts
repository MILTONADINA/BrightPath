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
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import type { PromptDispatchAdmission } from './prompt-dispatch-admission.helper';

const PROMPT_ADMISSION: PromptDispatchAdmission = Object.freeze({
  tenantId: 'tenant-1',
  invoiceId: 'inv-1',
  decisionId: 'prompt-decision',
  context: Object.freeze({
    organizationId: 'school-a',
    accountRef: 'airtel-1',
    environment: 'SANDBOX',
    country: 'UG',
    currency: 'UGX',
  }),
});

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
  promptDispatchAdmission: PROMPT_ADMISSION,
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
    expect(service.airtelInitiate).toHaveBeenCalledWith(
      'u-1',
      dto,
      ['admin'],
      undefined,
      PROMPT_ADMISSION,
    );
  });

  it('stripeRefund answers the registered disabled response and never reaches the provider money service', () => {
    // FR-028/FR-029: no provider refund operation is admitted, so the route
    // must refuse before a provider refund is started or a legacy row written.
    let caught: unknown;
    try {
      controller.stripeRefund();
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(DomainException);
    expect((caught as DomainException).code).toBe(
      ErrorCode.RELEASE_OPERATION_DISABLED,
    );
    expect((caught as DomainException).getStatus()).toBe(404);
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
