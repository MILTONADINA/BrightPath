import {
  type ExecutionContext,
  type INestApplication,
  ValidationPipe,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { Prisma } from '@prisma/client';
import request from 'supertest';
import { PrismaService } from '../prisma/prisma.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard, type RoleScopedRequest } from '../auth/roles.guard';
import { EntitlementsService } from '../entitlements/entitlements.service';
import { LegacyFinanceWriterGuard } from '../finance-adjustments/legacy/legacy-finance-writer.guard';
import { FinanceGatewayPaymentsController } from './finance-gateway-payments.controller';
import { FinanceGatewayPaymentsService } from './finance-gateway-payments.service';
import { FinanceGatewayStripeService } from './finance-gateway-stripe.service';
import { FinanceMomoService } from './finance-momo.service';
import { FinanceGatewaySettingsService } from './finance-gateway-settings.service';
import { FinanceProviderGate } from './finance-provider-decision-gate.helper';
import { BankTransferService } from './bank-transfer.service';
import { PaymentsGatewayController } from './payments-gateway.controller';
import { PaymentsGatewayService } from './payments-gateway.service';
import { FinanceBankService } from './finance-bank.service';
import * as mpesa from './mpesa-stk-push.helper';
import * as momo from './momo-initiation-outcome.helper';
import * as attempt from '../financial/financial-mpesa-initiation.helper';
import * as pending from './pending-payment-idempotency.helper';
import * as momoPending from './momo-pending-payment.helper';

jest.mock('./finance-gateway-invoice.helper', () => ({
  ...jest.requireActual('./finance-gateway-invoice.helper'),
  resolveChargeContext: jest.fn(async () => ({
    studentId: 'student',
    organizationId: SCHOOL,
    currency: 'kes',
    balance: new Prisma.Decimal(500),
  })),
}));
jest.mock('./merchant-initiation-binding.guard', () => ({
  resolveSchoolFeeMerchantBinding: jest
    .fn()
    .mockResolvedValue({ binding_id: 'binding' }),
}));
jest.mock('./pending-payment-idempotency.helper', () => ({
  mpesaDuplicatePendingResponse: jest.fn().mockResolvedValue(null),
  findRecentPendingPayment: jest.fn().mockResolvedValue(null),
  reserveInvoicePaymentAttempt: jest
    .fn()
    .mockResolvedValue({ token: 'reservation' }),
  releaseInvoicePaymentAttempt: jest.fn(),
}));
jest.mock('../financial/financial-mpesa-initiation.helper', () => ({
  ...jest.requireActual('../financial/financial-mpesa-initiation.helper'),
  createMpesaInitiationAttempt: jest
    .fn()
    .mockResolvedValue({ id: 'payment', provisionalReference: 'pending' }),
  finalizeMpesaInitiationAttempt: jest.fn(),
}));
jest.mock('./mpesa-stk-push.helper', () => ({
  ...jest.requireActual('./mpesa-stk-push.helper'),
  raiseMpesaStkPush: jest
    .fn()
    .mockResolvedValue({ CheckoutRequestID: 'checkout' }),
}));
jest.mock('./momo-pending-payment.helper', () => ({
  createMomoPendingPayment: jest.fn().mockResolvedValue('payment'),
}));
jest.mock('./momo-initiation-outcome.helper', () => ({
  raiseMomoAndRecordOutcome: jest.fn().mockResolvedValue(true),
}));

const TENANT = '11111111-1111-4111-8111-111111111111';
const SCHOOL = '22222222-2222-4222-8222-222222222222';
const INVOICE = '33333333-3333-4333-8333-333333333333';
const ACTOR = '44444444-4444-4444-8444-444444444444';
const ROUTES = [
  { path: '/finance/mpesa/initiate', provider: 'mpesa' },
  { path: '/finance/payments/mtn/initiate', provider: 'mtn' },
  { path: '/finance/payments/airtel/initiate', provider: 'airtel' },
  { path: '/payments/airtel/initiate', provider: 'airtel' },
] as const;
type Route = (typeof ROUTES)[number];

function decision(provider: string, overrides: Record<string, unknown> = {}) {
  return {
    id: 'prompt-decision',
    tenant_id: TENANT,
    organization_id: SCHOOL,
    family: 'MONEY',
    operation: 'PROMPT',
    provider,
    account_ref: '174379',
    environment: 'SANDBOX',
    country: 'KE',
    currency: 'KES',
    valid_from: new Date(Date.now() - 60_000),
    valid_to: new Date(Date.now() + 60_000),
    revoked_at: null,
    ...overrides,
  };
}

async function harness(route: Route) {
  const prisma = {
    invoices: {
      findFirst: jest.fn(
        async ({
          where,
        }: {
          where: {
            tenant_id: string;
            id: string;
            organization_id?: { in: string[] };
          };
        }) =>
          where.tenant_id === TENANT &&
          where.id === INVOICE &&
          (!where.organization_id || where.organization_id.in.includes(SCHOOL))
            ? { organization_id: SCHOOL, currency: 'KES' }
            : null,
      ),
    },
    provider_operation_decisions: {
      findMany: jest.fn(
        async ({
          where,
        }: {
          where: {
            tenant_id: string;
            organization_id: string;
            family: string;
            operation: string;
          };
        }) =>
          where.tenant_id === TENANT &&
          where.organization_id === SCHOOL &&
          where.family === 'MONEY' &&
          where.operation === 'PROMPT'
            ? [decision(route.provider)]
            : [],
      ),
    },
    payment_gateway_settings: {
      findFirst: jest.fn().mockResolvedValue({ test_mode: true }),
    },
    tenants: {
      findUnique: jest.fn().mockResolvedValue({ country_code: 'KE' }),
    },
    user_roles: {
      findMany: jest
        .fn()
        .mockResolvedValue([{ role: 'bursar', organization_id: SCHOOL }]),
    },
    audit_logs: { create: jest.fn().mockResolvedValue({}) },
  };
  const config: Record<string, unknown> = {
    is_enabled: true,
    is_sandbox: true,
    merchant_environment: 'sandbox',
    business_shortcode: '174379',
    account_ref: '174379',
    merchant_account_ref: '174379',
    country: 'KE',
    currency: 'KES',
    consumer_key: 'fixture',
    consumer_secret: 'fixture',
    passkey: 'fixture',
    callback_url: 'https://example.test/callback',
    collection_url: 'https://example.test/collect',
    api_key: 'fixture',
  };
  const gateways = {
    getForTenant: jest.fn(async () => config),
    getForCharge: jest.fn(async () => config),
  };
  const module = await Test.createTestingModule({
    controllers: [FinanceGatewayPaymentsController, PaymentsGatewayController],
    providers: [
      FinanceGatewayPaymentsService,
      FinanceMomoService,
      PaymentsGatewayService,
      { provide: PrismaService, useValue: prisma },
      { provide: FinanceGatewaySettingsService, useValue: gateways },
      {
        provide: FinanceProviderGate,
        useValue: { admit: jest.fn().mockResolvedValue('collect-decision') },
      },
      { provide: FinanceGatewayStripeService, useValue: {} },
      { provide: BankTransferService, useValue: {} },
      { provide: FinanceBankService, useValue: {} },
      {
        provide: EntitlementsService,
        useValue: {
          getTenantEntitlements: jest
            .fn()
            .mockResolvedValue([
              { feature_key: 'mobile_money', is_enabled: true },
            ]),
        },
      },
    ],
  })
    .overrideGuard(SupabaseGuard)
    .useValue({
      canActivate(context: ExecutionContext) {
        Object.assign(context.switchToHttp().getRequest<RoleScopedRequest>(), {
          user: { sub: ACTOR, tenant_id: TENANT },
          tenantId: TENANT,
          authorizedRoles: ['bursar'],
          organizationScope: { tenantWide: false, organizationIds: [SCHOOL] },
        });
        return true;
      },
    })
    .overrideGuard(RolesGuard)
    .useValue({ canActivate: () => true })
    // Activation-boundary fixture only: production containment is unchanged.
    .overrideGuard(LegacyFinanceWriterGuard)
    .useValue({ canActivate: () => true })
    .compile();
  const app = module.createNestApplication();
  app.useGlobalPipes(
    new ValidationPipe({
      transform: true,
      whitelist: true,
      forbidNonWhitelisted: true,
    }),
  );
  await app.init();
  const body =
    route.provider === 'mpesa'
      ? { invoiceId: INVOICE, phoneNumber: '254712345678', amount: 100 }
      : route.path === '/payments/airtel/initiate'
        ? {
            invoiceId: INVOICE,
            phoneNumber: '254712345678',
            amount: '100',
            reference: 'ignored',
          }
        : { invoiceId: INVOICE, phone: '254712345678', amount: '100' };
  return { app, prisma, gateways, config, body };
}

function expectNoEffects() {
  expect(pending.reserveInvoicePaymentAttempt).not.toHaveBeenCalled();
  expect(attempt.createMpesaInitiationAttempt).not.toHaveBeenCalled();
  expect(momoPending.createMomoPendingPayment).not.toHaveBeenCalled();
  expect(mpesa.raiseMpesaStkPush).not.toHaveBeenCalled();
  expect(momo.raiseMomoAndRecordOutcome).not.toHaveBeenCalled();
}

describe.each(ROUTES)('W2-08b HTTP $path', (route) => {
  let app: INestApplication | undefined;
  beforeEach(() => jest.clearAllMocks());
  afterEach(async () => {
    await app?.close();
    app = undefined;
  });

  it.each(['account', 'environment'])(
    '%s drift refuses before reservation, pending payment or provider call',
    async (dimension) => {
      const h = await harness(route);
      app = h.app;
      h.gateways.getForCharge.mockResolvedValue({
        ...h.config,
        ...(dimension === 'account'
          ? {
              business_shortcode: '999999',
              account_ref: '999999',
              merchant_account_ref: '999999',
            }
          : { is_sandbox: false, merchant_environment: 'production' }),
      });
      const response = await request(app.getHttpServer())
        .post(route.path)
        .send(h.body);
      expect(response.status).toBe(403);
      expect(response.body).toMatchObject({
        code: 'PROVIDER.ACCOUNT.MISMATCH',
      });
      expectNoEffects();
      expect(h.prisma.audit_logs.create).toHaveBeenCalledWith({
        data: expect.objectContaining({ action: 'operation.admission.denied' }),
      });
    },
  );

  it('exact admission dispatches the immutable admitted configuration once', async () => {
    const h = await harness(route);
    app = h.app;
    const response = await request(app.getHttpServer())
      .post(route.path)
      .send(h.body);
    expect(response.status).toBe(201);
    expect(pending.reserveInvoicePaymentAttempt).toHaveBeenCalledTimes(1);
    expect(h.prisma.invoices.findFirst).toHaveBeenLastCalledWith({
      where: {
        id: INVOICE,
        tenant_id: TENANT,
        deleted_at: null,
        organization_id: { in: [SCHOOL] },
      },
      select: { organization_id: true, currency: true },
    });
    expect(
      h.prisma.provider_operation_decisions.findMany,
    ).toHaveBeenLastCalledWith(
      expect.objectContaining({
        where: {
          tenant_id: TENANT,
          organization_id: SCHOOL,
          family: 'MONEY',
          operation: 'PROMPT',
        },
      }),
    );
    if (route.provider === 'mpesa') {
      expect(attempt.createMpesaInitiationAttempt).toHaveBeenCalledTimes(1);
      expect(mpesa.raiseMpesaStkPush).toHaveBeenCalledWith(
        h.config,
        expect.objectContaining({ invoiceId: INVOICE }),
        expect.any(Number),
      );
      expect(
        Object.isFrozen(jest.mocked(mpesa.raiseMpesaStkPush).mock.calls[0][0]),
      ).toBe(true);
    } else {
      expect(momoPending.createMomoPendingPayment).toHaveBeenCalledTimes(1);
      expect(momo.raiseMomoAndRecordOutcome).toHaveBeenCalledWith(
        expect.anything(),
        expect.anything(),
        expect.objectContaining({ config: h.config, gateway: route.provider }),
      );
      expect(
        Object.isFrozen(
          jest.mocked(momo.raiseMomoAndRecordOutcome).mock.calls[0][2].config,
        ),
      ).toBe(true);
    }
  });

  it('exact LIVE admission permits the live dispatch snapshot', async () => {
    const h = await harness(route);
    app = h.app;
    Object.assign(h.config, {
      is_sandbox: false,
      merchant_environment: 'production',
    });
    h.prisma.payment_gateway_settings.findFirst.mockResolvedValue({
      test_mode: false,
    });
    h.prisma.provider_operation_decisions.findMany.mockResolvedValue([
      decision(route.provider, { environment: 'LIVE' }),
    ]);
    const response = await request(app.getHttpServer())
      .post(route.path)
      .send(h.body);
    expect(response.status).toBe(201);
    expect(pending.reserveInvoicePaymentAttempt).toHaveBeenCalledTimes(1);
    if (route.provider === 'mpesa') {
      expect(mpesa.raiseMpesaStkPush).toHaveBeenCalledWith(
        expect.objectContaining({
          is_sandbox: false,
          business_shortcode: '174379',
        }),
        expect.anything(),
        expect.any(Number),
      );
    } else {
      expect(momo.raiseMomoAndRecordOutcome).toHaveBeenCalledWith(
        expect.anything(),
        expect.anything(),
        expect.objectContaining({
          config: expect.objectContaining({
            merchant_environment: 'production',
            account_ref: '174379',
          }),
        }),
      );
    }
  });

  it('a substituted decision id cannot replace the original dispatch authority', async () => {
    const h = await harness(route);
    app = h.app;
    h.prisma.provider_operation_decisions.findMany
      .mockResolvedValueOnce([decision(route.provider)])
      .mockResolvedValue([
        decision(route.provider, { id: 'replacement-decision' }),
      ]);
    const response = await request(app.getHttpServer())
      .post(route.path)
      .send(h.body);
    expect(response.status).toBe(403);
    expect(response.body).toMatchObject({
      code: 'PROVIDER.OPERATION.NOT_ADMITTED',
    });
    expectNoEffects();
  });

  it('raw account or merchant account mismatch never inherits normalized admission', async () => {
    const h = await harness(route);
    app = h.app;
    h.gateways.getForCharge.mockResolvedValue({
      ...h.config,
      ...(route.provider === 'mpesa'
        ? { business_shortcode: ' 174379 ' }
        : { merchant_account_ref: 'other-merchant' }),
    });
    const response = await request(app.getHttpServer())
      .post(route.path)
      .send(h.body);
    expect(response.status).toBe(403);
    expect(response.body).toMatchObject({ code: 'PROVIDER.ACCOUNT.MISMATCH' });
    expectNoEffects();
  });

  it('a retry of an existing pending payment never reserves or dispatches again', async () => {
    const h = await harness(route);
    app = h.app;
    const first = await request(app.getHttpServer())
      .post(route.path)
      .send(h.body);
    expect(first.status).toBe(201);
    if (route.provider === 'mpesa') {
      const duplicate = jest.mocked(pending.mpesaDuplicatePendingResponse);
      duplicate.mockResolvedValueOnce({
        paymentId: 'payment',
        checkoutRequestId: 'checkout',
        status: 'pending',
      });
    } else {
      const duplicate = jest.mocked(pending.findRecentPendingPayment);
      duplicate.mockResolvedValueOnce({
        id: 'payment',
        payment_reference: 'reference',
        currency: 'KES',
      });
    }
    const retry = await request(app.getHttpServer())
      .post(route.path)
      .send(h.body);
    expect(retry.status).toBe(201);
    expect(pending.reserveInvoicePaymentAttempt).toHaveBeenCalledTimes(1);
    expect(
      route.provider === 'mpesa'
        ? mpesa.raiseMpesaStkPush
        : momo.raiseMomoAndRecordOutcome,
    ).toHaveBeenCalledTimes(1);
  });

  it.each(['NONE', 'COLLECTION', 'REFUND'])(
    '%s refuses before admission or dispatch configuration reads through the HTTP route',
    async (operation) => {
      const h = await harness(route);
      app = h.app;
      h.prisma.provider_operation_decisions.findMany.mockResolvedValue(
        operation === 'NONE' ? [] : [decision(route.provider, { operation })],
      );
      const response = await request(app.getHttpServer())
        .post(route.path)
        .send(h.body);
      expect(response.status).toBe(403);
      expect(response.body).toMatchObject({
        code: 'PROVIDER.OPERATION.NOT_ADMITTED',
      });
      expect(h.gateways.getForTenant).not.toHaveBeenCalled();
      expect(
        h.prisma.payment_gateway_settings.findFirst,
      ).not.toHaveBeenCalled();
      expect(h.gateways.getForCharge).not.toHaveBeenCalled();
      expectNoEffects();
    },
  );

  it.each(['revoked', 'expired'])(
    '%s initial authority answers exactly typed 409',
    async (state) => {
      const h = await harness(route);
      app = h.app;
      h.prisma.provider_operation_decisions.findMany.mockResolvedValue([
        decision(
          route.provider,
          state === 'revoked'
            ? { revoked_at: new Date(0) }
            : { valid_to: new Date(0) },
        ),
      ]);
      const response = await request(app.getHttpServer())
        .post(route.path)
        .send(h.body);
      expect(response.status).toBe(409);
      expect(response.body).toMatchObject({ code: 'PROVIDER.AUTHORITY.STALE' });
      expect(h.gateways.getForCharge).not.toHaveBeenCalled();
      expectNoEffects();
    },
  );

  it.each(['revoked', 'expired'])(
    '%s authority at dispatch answers exactly typed 409',
    async (state) => {
      const h = await harness(route);
      app = h.app;
      h.prisma.provider_operation_decisions.findMany
        .mockResolvedValueOnce([decision(route.provider)])
        .mockResolvedValue([
          decision(
            route.provider,
            state === 'revoked'
              ? { revoked_at: new Date(0) }
              : { valid_to: new Date(0) },
          ),
        ]);
      const response = await request(app.getHttpServer())
        .post(route.path)
        .send(h.body);
      expect(response.status).toBe(409);
      expect(response.body).toMatchObject({ code: 'PROVIDER.AUTHORITY.STALE' });
      expectNoEffects();
    },
  );
});
