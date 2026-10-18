import { requestFixture } from '../../test/request-fixture';
import { UnauthorizedException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { Reflector } from '@nestjs/core';
import { Request } from 'express';
import { FinanceGatewayPaymentsController } from './finance-gateway-payments.controller';
import { FinanceGatewayPaymentsService } from './finance-gateway-payments.service';
import { FinanceGatewayStripeService } from './finance-gateway-stripe.service';
import { FinanceMomoService } from './finance-momo.service';
import { BankTransferService } from './bank-transfer.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { ROLES_KEY } from '../auth/roles.decorator';
import { GUARDS_METADATA } from '@nestjs/common/constants';
import { MobileMoneyEntitlementGuard } from './mobile-money-entitlement.guard';

const req = {
  user: { sub: 'u-1' },
  userRoles: ['parent', 'teacher'],
  authorizedRoles: ['parent'],
} as unknown as Request;

describe('FinanceGatewayPaymentsController', () => {
  let controller: FinanceGatewayPaymentsController;
  let pay: jest.Mocked<FinanceGatewayPaymentsService>;
  let stripeSvc: jest.Mocked<FinanceGatewayStripeService>;
  let momo: jest.Mocked<FinanceMomoService>;
  let bankTransfer: jest.Mocked<BankTransferService>;

  beforeEach(async () => {
    pay = {
      initiateMpesa: jest.fn().mockResolvedValue({ status: 'pending' }),
      mpesaStatus: jest.fn().mockResolvedValue({ status: 'success' }),
    } as unknown as jest.Mocked<FinanceGatewayPaymentsService>;
    stripeSvc = {
      createStripeIntent: jest.fn().mockResolvedValue({ clientSecret: 'cs' }),
    } as unknown as jest.Mocked<FinanceGatewayStripeService>;
    momo = {
      initiate: jest.fn().mockResolvedValue({ success: true }),
    } as unknown as jest.Mocked<FinanceMomoService>;
    bankTransfer = {
      recordBankTransfer: jest
        .fn()
        .mockResolvedValue({ id: 'pay-1', status: 'pending' }),
      listPayableAccounts: jest.fn().mockResolvedValue([
        {
          id: 'acc-1',
          bank_name: 'Equity',
          account_name: 'Demo School',
          account_number: '0123456789',
          currency: 'KES',
        },
      ]),
    } as unknown as jest.Mocked<BankTransferService>;
    const module: TestingModule = await Test.createTestingModule({
      controllers: [FinanceGatewayPaymentsController],
      providers: [
        { provide: FinanceGatewayPaymentsService, useValue: pay },
        { provide: FinanceGatewayStripeService, useValue: stripeSvc },
        { provide: FinanceMomoService, useValue: momo },
        { provide: BankTransferService, useValue: bankTransfer },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(MobileMoneyEntitlementGuard)
      .useValue({ canActivate: () => true })
      .compile();
    controller = module.get(FinanceGatewayPaymentsController);
  });

  afterEach(() => jest.clearAllMocks());

  it('gates every mobile-money route while leaving Stripe and bank routes alone', () => {
    const guardNames = (method: keyof FinanceGatewayPaymentsController) => {
      const guards =
        (Reflect.getMetadata(
          GUARDS_METADATA,
          FinanceGatewayPaymentsController.prototype[method],
        ) as Array<{ name?: string }> | undefined) ?? [];
      return guards.map((guard) => guard.name);
    };

    for (const method of ['mpesa', 'mpesaStatus', 'mtn', 'airtel'] as const) {
      expect(guardNames(method)).toContain('MobileMoneyEntitlementGuard');
    }
    expect(guardNames('stripe')).not.toContain('MobileMoneyEntitlementGuard');
    expect(guardNames('bankTransferRecord')).not.toContain(
      'MobileMoneyEntitlementGuard',
    );
  });

  it('mpesa delegates with a numeric stamp', async () => {
    const dto = { invoiceId: 'inv-1', phoneNumber: '254700', amount: 100 };
    await controller.mpesa(req, dto);
    expect(pay.initiateMpesa).toHaveBeenCalledWith(
      'u-1',
      dto,
      expect.any(Number),
      ['parent'],
    );
  });

  it('stripe delegates', async () => {
    const dto = { invoiceId: 'inv-1', amount: 50 };
    await controller.stripe(req, dto);
    expect(stripeSvc.createStripeIntent).toHaveBeenCalledWith('u-1', dto, [
      'parent',
    ]);
  });

  it('mtn + airtel delegate with the gateway key', async () => {
    const dto = { phone: '256772', amount: 100, reference: 'r' };
    await controller.mtn(req, dto);
    expect(momo.initiate).toHaveBeenCalledWith('u-1', 'mtn', dto, ['parent']);
    await controller.airtel(req, dto);
    expect(momo.initiate).toHaveBeenCalledWith('u-1', 'airtel', dto, [
      'parent',
    ]);
  });

  it('bankTransferRecord delegates with the caller sub + a numeric stamp', async () => {
    const dto = {
      invoice_id: 'inv-1',
      amount: 500,
      payment_reference: 'FT26ABC',
    };
    await controller.bankTransferRecord(req, dto);
    expect(bankTransfer.recordBankTransfer).toHaveBeenCalledWith(
      'u-1',
      dto,
      expect.any(Number),
      ['parent'],
    );
  });

  it('forwards only the roles authorized for this route to every payer-scoped service', async () => {
    const mpesaDto = {
      invoiceId: 'inv-1',
      phoneNumber: '254700',
      amount: 100,
    };
    const stripeDto = { invoiceId: 'inv-1', amount: 100 };
    const momoDto = {
      invoiceId: 'inv-1',
      phone: '254700',
      amount: 100,
      reference: 'ref-1',
    };
    const bankDto = {
      invoice_id: 'inv-1',
      amount: '100.00',
      payment_reference: 'REF-1',
      bank_account_id: 'acc-1',
    };

    await controller.mpesa(req, mpesaDto);
    await controller.mpesaStatus(req, 'checkout-1');
    await controller.stripe(req, stripeDto);
    await controller.mtn(req, momoDto);
    await controller.airtel(req, momoDto);
    await controller.bankTransferRecord(req, bankDto);

    expect(pay.initiateMpesa).toHaveBeenCalledWith(
      'u-1',
      mpesaDto,
      expect.any(Number),
      ['parent'],
    );
    expect(pay.mpesaStatus).toHaveBeenCalledWith('u-1', 'checkout-1', [
      'parent',
    ]);
    expect(stripeSvc.createStripeIntent).toHaveBeenCalledWith(
      'u-1',
      stripeDto,
      ['parent'],
    );
    expect(momo.initiate).toHaveBeenNthCalledWith(1, 'u-1', 'mtn', momoDto, [
      'parent',
    ]);
    expect(momo.initiate).toHaveBeenNthCalledWith(2, 'u-1', 'airtel', momoDto, [
      'parent',
    ]);
    expect(bankTransfer.recordBankTransfer).toHaveBeenCalledWith(
      'u-1',
      bankDto,
      expect.any(Number),
      ['parent'],
    );
  });

  it('bankTransferAccounts delegates with the caller sub', async () => {
    const res = await controller.bankTransferAccounts(req, {
      invoice_id: 'inv-1',
    });
    expect(bankTransfer.listPayableAccounts).toHaveBeenCalledWith(
      'u-1',
      'inv-1',
      ['parent'],
    );
    expect(res).toEqual([
      {
        id: 'acc-1',
        bank_name: 'Equity',
        account_name: 'Demo School',
        account_number: '0123456789',
        currency: 'KES',
      },
    ]);
  });

  it('mpesaStatus delegates with the caller sub and checkout id', async () => {
    await controller.mpesaStatus(req, 'chk-1');
    expect(pay.mpesaStatus).toHaveBeenCalledWith('u-1', 'chk-1', ['parent']);
  });

  it('mpesaStatus falls back to empty sub when req.user is undefined (?. branch)', async () => {
    await expect(async () =>
      controller.mpesaStatus(requestFixture({}), 'chk-2'),
    ).rejects.toBeInstanceOf(UnauthorizedException);
    expect(pay.mpesaStatus).not.toHaveBeenCalled();
  });

  it('falls back to empty sub when JWT has none', async () => {
    await expect(async () =>
      controller.stripe(requestFixture({ user: {} }), {
        invoiceId: 'i',
        amount: 1,
      }),
    ).rejects.toBeInstanceOf(UnauthorizedException);
    expect(stripeSvc.createStripeIntent).not.toHaveBeenCalled();
  });

  // R63: a logged-in STUDENT must be able to initiate/poll a fee payment for
  // their OWN invoice (the Flutter "Pay fees" flow). Without 'student' in
  // PAY_ROLES every gateway call 403'd. Ownership is still enforced per-charge
  // server-side (assertCallerLinkedToInvoiceStudent / resolveAccessibleStudentIds).
  describe('PAY_ROLES grant the student role (R63)', () => {
    const reflector = new Reflector();
    const handlers: Array<[string, (...a: any[]) => unknown]> = [
      ['mpesa', controllerProto('mpesa')],
      ['mpesaStatus', controllerProto('mpesaStatus')],
      ['stripe', controllerProto('stripe')],
      ['mtn', controllerProto('mtn')],
      ['airtel', controllerProto('airtel')],
      ['bankTransferRecord', controllerProto('bankTransferRecord')],
      ['bankTransferAccounts', controllerProto('bankTransferAccounts')],
    ];

    it.each(handlers)("%s grants 'student' (and keeps parent)", (_name, fn) => {
      const roles = reflector.get<string[]>(ROLES_KEY, fn);
      expect(roles).toContain('student');
      expect(roles).toContain('parent');
    });
  });
});

function controllerProto(method: keyof FinanceGatewayPaymentsController) {
  return FinanceGatewayPaymentsController.prototype[method] as (
    ...a: any[]
  ) => unknown;
}
