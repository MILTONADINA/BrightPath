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
import type { ExecutionContext } from '@nestjs/common';
import type { RoleScopedRequest } from '../auth/roles.guard';
import type { PrismaService } from '../prisma/prisma.service';
import type { EncryptionService } from '../common/encryption.service';
import {
  FixtureProvider,
  approvingFixtureEntitlements,
} from '../common/fixtures/provider-operation-fixture-provider';
import { createProviderOperationFakePrisma } from '../common/fixtures/provider-operation-fake-prisma';
import { LegacyPromptAdmissionGuard } from './legacy-prompt-admission.guard';
import { ProviderMoneyMessagesIdentityService } from './provider-money-messages-identity.service';
import { ProviderMoneyMessagesIdentityController } from './provider-money-messages-identity.controller';
import type { PromptDispatchAdmission } from './prompt-dispatch-admission.helper';

const PROMPT_ADMISSION: PromptDispatchAdmission = Object.freeze({
  tenantId: 'tenant-1',
  invoiceId: 'inv-1',
  decisionId: 'prompt-decision',
  context: Object.freeze({
    organizationId: 'school-1',
    accountRef: '174379',
    environment: 'SANDBOX',
    country: 'KE',
    currency: 'KES',
  }),
});

const req = {
  user: { sub: 'u-1' },
  userRoles: ['parent', 'teacher'],
  authorizedRoles: ['parent'],
  promptDispatchAdmission: PROMPT_ADMISSION,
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
      // FR-006 PROMPT admission is driven for real in its own describe below / FR-006 spec.
      .overrideGuard(LegacyPromptAdmissionGuard)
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
      undefined,
      PROMPT_ADMISSION,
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
    expect(momo.initiate).toHaveBeenCalledWith(
      'u-1',
      'mtn',
      dto,
      ['parent'],
      undefined,
      PROMPT_ADMISSION,
    );
    await controller.airtel(req, dto);
    expect(momo.initiate).toHaveBeenCalledWith(
      'u-1',
      'airtel',
      dto,
      ['parent'],
      undefined,
      PROMPT_ADMISSION,
    );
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
      undefined,
      PROMPT_ADMISSION,
    );
    expect(pay.mpesaStatus).toHaveBeenCalledWith('u-1', 'checkout-1', [
      'parent',
    ]);
    expect(stripeSvc.createStripeIntent).toHaveBeenCalledWith(
      'u-1',
      stripeDto,
      ['parent'],
    );
    expect(momo.initiate).toHaveBeenNthCalledWith(
      1,
      'u-1',
      'mtn',
      momoDto,
      ['parent'],
      undefined,
      PROMPT_ADMISSION,
    );
    expect(momo.initiate).toHaveBeenNthCalledWith(
      2,
      'u-1',
      'airtel',
      momoDto,
      ['parent'],
      undefined,
      PROMPT_ADMISSION,
    );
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

  it('mpesaStatus refuses with 401 when the JWT has no sub (?. branch)', async () => {
    await expect(async () =>
      controller.mpesaStatus(requestFixture({}), 'chk-2'),
    ).rejects.toBeInstanceOf(UnauthorizedException);
    expect(pay.mpesaStatus).not.toHaveBeenCalled();
  });

  it('refuses with 401 when the JWT has no sub', async () => {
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

/**
 * Feature 75 D4 anchor (BP-BLUEPRINT-0450-PROMPT-AC-001, FR-005, FR-009):
 * with only collection (and refund) admitted for the very provider account a
 * prompt would use, no mobile payment prompt is sent. Proven on both prompt
 * paths: the legacy initiation routes (mpesa, MTN, Airtel) through their
 * LegacyPromptAdmissionGuard, which runs before the handler and therefore
 * before the provider, and the new POST /finance/payment-prompts route through
 * ProviderMoneyMessagesIdentityController with zero FixtureProvider calls.
 */
describe('FinanceGatewayPaymentsController', () => {
  const f75T = 'a8a8a8a8-a8a8-4a8a-8a8a-a8a8a8a8a8a8';
  const f75S = 'c8c8c8c8-c8c8-4c8c-8c8c-c8c8c8c8c8c8';
  const f75Invoice = '08080808-0808-4808-8808-080808080808';
  const f75Payer = 'e8e8e8e8-e8e8-4e8e-8e8e-e8e8e8e8e8e8';
  const f75Actor = 'f8f8f8f8-f8f8-4f8f-8f8f-f8f8f8f8f8f8';

  const f75Decision = (
    operation: string,
    provider: string,
    accountRef: string,
    country = 'KE',
  ) => ({
    id: `dec-${operation}-${provider}`,
    tenant_id: f75T,
    organization_id: f75S,
    family: 'MONEY',
    operation,
    provider,
    product_version: 'fixture-1',
    account_ref: accountRef,
    environment: 'SANDBOX',
    country,
    currency: 'KES',
    evidence_digest: 'fixture',
    valid_from: new Date(Date.now() - 86_400_000),
    valid_to: new Date(Date.now() + 86_400_000),
    revoked_at: null,
  });

  const f75Routes = [
    {
      handler: 'mpesa' as const,
      provider: 'mpesa',
      config: { business_shortcode: '174379', is_sandbox: true },
      accountRef: '174379',
      body: { invoiceId: f75Invoice, phoneNumber: '254712345678', amount: 100 },
    },
    {
      handler: 'mtn' as const,
      provider: 'mtn',
      config: { account_ref: 'mtn-1', country: 'KE' },
      accountRef: 'mtn-1',
      body: {
        invoiceId: f75Invoice,
        phoneNumber: '254712345678',
        amount: '100.00',
      },
    },
    {
      handler: 'airtel' as const,
      provider: 'airtel',
      config: { account_ref: 'airtel-1', country: 'KE' },
      accountRef: 'airtel-1',
      body: {
        invoiceId: f75Invoice,
        phoneNumber: '254712345678',
        amount: '100.00',
      },
    },
  ];

  function f75LegacyHarness(route: (typeof f75Routes)[number]) {
    // Only collection and refund are admitted for this exact provider account.
    const decisions = [
      f75Decision('COLLECTION', route.provider, route.accountRef),
      f75Decision('REFUND', route.provider, route.accountRef),
    ];
    const prisma = {
      invoices: {
        findFirst: jest
          .fn()
          .mockResolvedValue({ organization_id: f75S, currency: 'KES' }),
      },
      payment_gateway_settings: {
        findFirst: jest.fn().mockResolvedValue({ test_mode: true }),
      },
      tenants: {
        findUnique: jest.fn().mockResolvedValue({ country_code: 'KE' }),
      },
      provider_operation_decisions: {
        findMany: jest.fn(({ where }: { where: Record<string, unknown> }) =>
          Promise.resolve(
            decisions.filter(
              (d) =>
                d.tenant_id === where.tenant_id &&
                d.organization_id === where.organization_id &&
                d.family === where.family &&
                d.operation === where.operation,
            ),
          ),
        ),
      },
      audit_logs: { create: jest.fn().mockResolvedValue({}) },
    };
    const gateways = {
      getForTenant: jest.fn().mockResolvedValue(route.config),
    };
    const guard = new LegacyPromptAdmissionGuard(
      new Reflector(),
      prisma as never,
      gateways as never,
    );
    const pay = {
      initiateMpesa: jest.fn().mockResolvedValue({ status: 'pending' }),
    };
    const momo = { initiate: jest.fn().mockResolvedValue({ success: true }) };
    const controller = new FinanceGatewayPaymentsController(
      pay as unknown as FinanceGatewayPaymentsService,
      {} as unknown as FinanceGatewayStripeService,
      momo as unknown as FinanceMomoService,
      {} as unknown as BankTransferService,
    );
    const request = {
      tenantId: f75T,
      user: { sub: f75Actor, tenant_id: f75T },
      authorizedRoles: ['finance'],
      organizationScope: { tenantWide: true, organizationIds: [] },
      body: route.body,
    };
    const context = {
      getHandler: () =>
        FinanceGatewayPaymentsController.prototype[route.handler],
      getClass: () => FinanceGatewayPaymentsController,
      switchToHttp: () => ({ getRequest: () => request }),
    } as unknown as ExecutionContext;
    // The Nest pipeline: method guards run first; the handler only if they pass.
    const send = async () => {
      await guard.canActivate(context);
      const handler = controller[route.handler] as (...a: unknown[]) => unknown;
      return handler.call(controller, request, route.body);
    };
    return { prisma, pay, momo, send };
  }

  it('denies a mobile payment prompt before sending when only collection is enabled', async () => {
    // Legacy initiation routes: the admission guard is wired on every prompt handler.
    for (const route of f75Routes) {
      const guards = Reflect.getMetadata(
        GUARDS_METADATA,
        FinanceGatewayPaymentsController.prototype[route.handler],
      ) as unknown[];
      expect(guards).toContain(LegacyPromptAdmissionGuard);

      const h = f75LegacyHarness(route);
      await expect(h.send()).rejects.toMatchObject({
        status: 403,
        response: { code: 'PROVIDER.OPERATION.NOT_ADMITTED' },
      });
      expect(h.pay.initiateMpesa).not.toHaveBeenCalled();
      expect(h.momo.initiate).not.toHaveBeenCalled();
      expect(h.prisma.audit_logs.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          action: 'operation.admission.denied',
          status: 'operation_not_admitted',
          changes: { operation: 'PROMPT', decision_id: null },
        }),
      });
    }

    // New route: POST /finance/payment-prompts on a collection-only configuration.
    const db = createProviderOperationFakePrisma();
    db.provider_operation_decisions.rows.push(
      f75Decision('COLLECTION', 'fixture', 'acct-1'),
      f75Decision('REFUND', 'fixture', 'acct-1'),
    );
    const fixture = new FixtureProvider({ PROMPT: 'ACCEPTED' });
    const operations = new ProviderMoneyMessagesIdentityController(
      new ProviderMoneyMessagesIdentityService(
        db as unknown as PrismaService,
        {
          encrypt: (v: string) => `ciphertext:${v.length}`,
        } as unknown as EncryptionService,
        fixture,
        { 'finance.prompt.send': ['finance'] },
        approvingFixtureEntitlements(),
      ),
    );
    const promptReq = {
      user: { sub: f75Actor, tenant_id: f75T },
      tenantId: f75T,
      roleRows: [{ role: 'finance', organization_id: null }],
      organizationScope: { tenantWide: true, organizationIds: [] },
    } as unknown as RoleScopedRequest;
    await expect(
      operations.createPrompt(promptReq, {
        intent_id: '08080808-0808-4808-8808-0808080808ff',
        organization_id: f75S,
        provider: 'fixture',
        account_ref: 'acct-1',
        environment: 'SANDBOX',
        country: 'KE',
        amount_minor: '10000',
        currency: 'KES',
        payer_id: f75Payer,
        obligation_ref: 'inv-0001',
      }),
    ).rejects.toMatchObject({
      code: 'PROVIDER.OPERATION.NOT_ADMITTED',
      status: 403,
    });
    expect(fixture.calls).toHaveLength(0);
    expect(db.operation_intents.rows).toHaveLength(0);
    expect(db.operation_effects.rows).toHaveLength(0);
  });
});
