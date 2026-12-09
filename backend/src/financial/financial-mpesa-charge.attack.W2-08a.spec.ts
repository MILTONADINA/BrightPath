import type { INestApplication, ExecutionContext } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { PrismaService } from '../prisma/prisma.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard, type RoleScopedRequest } from '../auth/roles.guard';
import { EntitlementsService } from '../entitlements/entitlements.service';
import { FinanceGatewaySettingsService } from '../finance/finance-gateway-settings.service';
import { LegacySettlementDelegationService } from '../finance/legacy-settlement-delegation.service';
import { FinancialController } from './financial.controller';
import { FinancialService } from './financial.service';
import { FinancialFeesService } from './financial-fees.service';
import { FinancialPaymentsService } from './financial-payments.service';
import { FinancialMpesaStatusService } from './financial-mpesa-status.service';
import { FinancialMpesaService } from './financial-mpesa.service';
import { FinancialMpesaPromptAdmissionGuard } from './financial-mpesa-prompt-admission.guard';
import * as initiation from './financial-mpesa-initiation.helper';
import { reserveInvoicePaymentAttempt } from '../finance/pending-payment-idempotency.helper';
import { emptyObligationHeadroomTables } from '../common/testing/empty-obligation-headroom.spec-helper';

jest.mock('./financial-mpesa-initiation.helper', () => ({
  ...jest.requireActual('./financial-mpesa-initiation.helper'),
  createMpesaInitiationAttempt: jest.fn(),
  requestMpesaStkPush: jest.fn(),
  finalizeMpesaInitiationAttempt: jest.fn(),
}));
jest.mock('./financial-mpesa-idempotency.helper', () => ({
  mpesaInFlightResponse: jest.fn().mockResolvedValue(null),
}));
jest.mock('../finance/pending-payment-idempotency.helper', () => ({
  reserveInvoicePaymentAttempt: jest
    .fn()
    .mockResolvedValue({ token: 'reservation' }),
  releaseInvoicePaymentAttempt: jest.fn(),
}));
jest.mock('../finance/merchant-initiation-binding.guard', () => ({
  resolveSchoolFeeMerchantBinding: jest
    .fn()
    .mockResolvedValue({ binding_id: 'binding' }),
}));

const TENANT = '11111111-1111-4111-8111-111111111111';
const SCHOOL_A = '22222222-2222-4222-8222-222222222222';
const SCHOOL_B = '33333333-3333-4333-8333-333333333333';
const INVOICE = '44444444-4444-4444-8444-444444444444';
const ACTOR = '55555555-5555-4555-8555-555555555555';
const STUDENT = '66666666-6666-4666-8666-666666666666';
const BODY = {
  invoice_id: INVOICE,
  phone_number: '254712345678',
  amount: '100',
};
const ROUTE = '/financial/mpesa/stk-push';

function decision(overrides: Record<string, unknown> = {}) {
  return {
    id: 'prompt-decision',
    tenant_id: TENANT,
    organization_id: SCHOOL_B,
    family: 'MONEY',
    operation: 'PROMPT',
    provider: 'mpesa',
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

type RoleRow = { role: string; organization_id: string };

async function harness(
  options: {
    decisions?: ReturnType<typeof decision>[];
    roles?: RoleRow[];
    authorizedRoles?: string[];
  } = {},
) {
  const roles = options.roles ?? [
    { role: 'bursar', organization_id: SCHOOL_B },
  ];
  const authorizedRoles = options.authorizedRoles ?? ['bursar'];
  const invoice = {
    id: INVOICE,
    tenant_id: TENANT,
    organization_id: SCHOOL_B,
    student_id: STUDENT,
    total_amount: '500',
    amount_paid: '0',
    currency: 'KES',
    status: 'issued',
  };
  const decisions = options.decisions ?? [];
  const prisma = {
    ...emptyObligationHeadroomTables(),
    invoices: {
      findFirst: jest.fn(
        ({
          where,
        }: {
          where: {
            id: string;
            tenant_id: string;
            organization_id?: { in: string[] };
          };
        }) =>
          Promise.resolve(
            where.id === INVOICE &&
              where.tenant_id === TENANT &&
              (!where.organization_id ||
                where.organization_id.in.includes(SCHOOL_B))
              ? invoice
              : null,
          ),
      ),
    },
    user_roles: { findMany: jest.fn().mockResolvedValue(roles) },
    students: { findFirst: jest.fn().mockResolvedValue(null) },
    guardians: { findFirst: jest.fn().mockResolvedValue(null) },
    provider_operation_decisions: {
      findMany: jest.fn(
        ({
          where,
        }: {
          where: {
            tenant_id: string;
            organization_id: string;
            family: string;
            operation: string;
          };
        }) =>
          Promise.resolve(
            decisions.filter(
              (row) =>
                row.tenant_id === where.tenant_id &&
                row.organization_id === where.organization_id &&
                row.family === where.family &&
                row.operation === where.operation,
            ),
          ),
      ),
    },
    payment_gateway_settings: {
      findFirst: jest.fn().mockResolvedValue({ test_mode: true }),
    },
    tenants: {
      findUnique: jest.fn().mockResolvedValue({ country_code: 'KE' }),
    },
    audit_logs: { create: jest.fn().mockResolvedValue({}) },
    payments: { create: jest.fn().mockResolvedValue({ id: 'payment' }) },
    $queryRaw: jest.fn().mockResolvedValue([]),
    $transaction: jest.fn(),
  };
  const gateways = {
    getForTenant: jest.fn(async (): Promise<Record<string, unknown>> => ({
      is_enabled: true,
      is_sandbox: true,
      business_shortcode: '174379',
      consumer_key: 'synthetic-key',
      consumer_secret: 'synthetic-secret',
      passkey: 'synthetic-passkey',
    })),
  };
  const module = await Test.createTestingModule({
    controllers: [FinancialController],
    providers: [
      FinancialMpesaService,
      FinancialService,
      { provide: FinancialFeesService, useValue: {} },
      { provide: FinancialPaymentsService, useValue: {} },
      { provide: FinancialMpesaStatusService, useValue: {} },
      { provide: PrismaService, useValue: prisma },
      { provide: FinanceGatewaySettingsService, useValue: gateways },
      { provide: LegacySettlementDelegationService, useValue: {} },
      {
        provide: ConfigService,
        useValue: new ConfigService({
          MPESA_CALLBACK_URL: 'https://api.example.test/mpesa/callback',
        }),
      },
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
        const req = context.switchToHttp().getRequest<RoleScopedRequest>();
        Object.assign(req, {
          user: { sub: ACTOR, tenant_id: TENANT },
          authorizedRoles,
          userRoles: roles.map((row) => row.role),
          organizationScope: {
            tenantWide: false,
            organizationIds: roles
              .filter((row) => authorizedRoles.includes(row.role))
              .map((row) => row.organization_id),
          },
        });
        return true;
      },
    })
    .overrideGuard(RolesGuard)
    .useValue({ canActivate: () => true })
    .compile();
  const db = module.get(PrismaService);
  prisma.$transaction.mockImplementation(
    (read: (tx: PrismaService) => Promise<unknown>) => read(db),
  );
  jest
    .mocked(initiation.createMpesaInitiationAttempt)
    .mockImplementation(async () => {
      await prisma.payments.create();
      return { id: 'payment', provisionalReference: 'pending' };
    });
  jest.mocked(initiation.requestMpesaStkPush).mockResolvedValue({
    CheckoutRequestID: 'checkout',
    MerchantRequestID: 'merchant',
    ResponseCode: '0',
    ResponseDescription: 'accepted',
    CustomerMessage: 'accepted',
  });
  const app = module.createNestApplication();
  await app.init();
  return { app, prisma, gateways, service: module.get(FinancialMpesaService) };
}

describe('W2-08a: legacy STK push admission and invoice school authority', () => {
  let app: INestApplication | undefined;
  beforeEach(() => jest.clearAllMocks());
  afterEach(async () => {
    await app?.close();
    app = undefined;
  });

  it.each(['NONE', 'COLLECTION', 'REFUND'])(
    'W2-08a: H1 %s cannot admit the legacy alias before gateway reads or payment writes',
    async (operation) => {
      const h = await harness({
        decisions: operation === 'NONE' ? [] : [decision({ operation })],
      });
      app = h.app;
      const response = await request(app.getHttpServer())
        .post(ROUTE)
        .send(BODY);
      expect(response.status).toBe(403);
      expect(response.body).toMatchObject({
        code: 'PROVIDER.OPERATION.NOT_ADMITTED',
      });
      expect(h.gateways.getForTenant).not.toHaveBeenCalled();
      expect(
        h.prisma.payment_gateway_settings.findFirst,
      ).not.toHaveBeenCalled();
      expect(h.prisma.payments.create).not.toHaveBeenCalled();
      expect(initiation.createMpesaInitiationAttempt).not.toHaveBeenCalled();
      expect(initiation.requestMpesaStkPush).not.toHaveBeenCalled();
      expect(h.prisma.audit_logs.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          action: 'operation.admission.denied',
          changes: { operation: 'PROMPT', decision_id: null },
        }),
      });
    },
  );

  it('W2-08a: H2 an admitted prompt does not let school-A bursar charge school-B invoice through the service', async () => {
    const h = await harness({
      decisions: [decision()],
      roles: [{ role: 'bursar', organization_id: SCHOOL_A }],
    });
    app = h.app;
    await expect(
      h.service.initiateMpesaPayment(TENANT, ACTOR, BODY, ['bursar']),
    ).rejects.toMatchObject({ status: 403 });
    expect(h.gateways.getForTenant).not.toHaveBeenCalled();
    expect(h.prisma.payments.create).not.toHaveBeenCalled();
    expect(initiation.requestMpesaStkPush).not.toHaveBeenCalled();
  });

  it('W2-08a: H2 the HTTP alias conceals school-B invoices exactly like missing invoices', async () => {
    const h = await harness({
      decisions: [decision()],
      roles: [{ role: 'bursar', organization_id: SCHOOL_A }],
    });
    app = h.app;
    const foreign = await request(app.getHttpServer()).post(ROUTE).send(BODY);
    const missing = await request(app.getHttpServer())
      .post(ROUTE)
      .send({
        ...BODY,
        invoice_id: '77777777-7777-4777-8777-777777777777',
      });
    expect(foreign.status).toBe(403);
    expect(foreign.body).toEqual(missing.body);
    expect(h.prisma.invoices.findFirst).toHaveBeenCalledWith({
      where: {
        id: INVOICE,
        tenant_id: TENANT,
        deleted_at: null,
        organization_id: { in: [SCHOOL_A] },
      },
      select: { organization_id: true },
    });
    expect(
      h.prisma.provider_operation_decisions.findMany,
    ).not.toHaveBeenCalled();
    expect(h.gateways.getForTenant).not.toHaveBeenCalled();
    expect(h.prisma.payments.create).not.toHaveBeenCalled();
    expect(initiation.requestMpesaStkPush).not.toHaveBeenCalled();
  });

  it('W2-08a: H2 a foreign-school bursar role cannot bypass the local parent family check', async () => {
    const h = await harness({
      decisions: [decision()],
      roles: [
        { role: 'bursar', organization_id: SCHOOL_A },
        { role: 'parent', organization_id: SCHOOL_B },
      ],
      authorizedRoles: ['bursar', 'parent'],
    });
    app = h.app;
    await expect(
      h.service.initiateMpesaPayment(TENANT, ACTOR, BODY, ['bursar', 'parent']),
    ).rejects.toMatchObject({ status: 403 });
    expect(h.prisma.payments.create).not.toHaveBeenCalled();
    expect(initiation.requestMpesaStkPush).not.toHaveBeenCalled();
  });

  it('W2-08a: H2 empty route roles cannot authorize any invoice', async () => {
    const h = await harness({ decisions: [decision()] });
    app = h.app;
    await expect(
      h.service.initiateMpesaPayment(TENANT, ACTOR, BODY, []),
    ).rejects.toMatchObject({ status: 403 });
    expect(h.prisma.payments.create).not.toHaveBeenCalled();
  });

  it('W2-08a: exact PROMPT admission admits a same-school bursar through the snake-case invoice alias', async () => {
    const h = await harness({ decisions: [decision()] });
    app = h.app;
    // Observe the real Nest guard without replacing its implementation: the
    // HTTP request must both be admitted and reach the payment handler.
    const guard = app.get(FinancialMpesaPromptAdmissionGuard);
    const admission = jest.spyOn(guard, 'canActivate');
    const response = await request(app.getHttpServer()).post(ROUTE).send(BODY);
    expect(admission).toHaveBeenCalledTimes(1);
    await expect(admission.mock.results[0].value).resolves.toBe(true);
    expect(response.status).toBe(201);
    expect(response.body).toMatchObject({ checkout_request_id: 'checkout' });
    expect(initiation.requestMpesaStkPush).toHaveBeenCalledTimes(1);
    expect(initiation.requestMpesaStkPush).toHaveBeenCalledWith(
      expect.objectContaining({
        shortcode: '174379',
        baseUrl: 'https://sandbox.safaricom.co.ke',
      }),
    );
    expect(h.prisma.payments.create).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['account', { business_shortcode: '999999' }],
    ['environment', { is_sandbox: false }],
    ['raw account', { business_shortcode: ' 174379 ' }],
    ['missing environment', { is_sandbox: undefined }],
    ['country', { country: 'UG' }],
    ['currency', { currency: 'USD' }],
  ])(
    'W2-08a: F1 gateway %s drift refuses before payment creation or dispatch',
    async (_dimension, drift) => {
      const h = await harness({ decisions: [decision()] });
      app = h.app;
      const admittedGateway = await h.gateways.getForTenant();
      h.gateways.getForTenant.mockClear();
      h.gateways.getForTenant
        .mockResolvedValueOnce(admittedGateway)
        .mockResolvedValue({ ...admittedGateway, ...drift });

      const response = await request(app.getHttpServer())
        .post(ROUTE)
        .send(BODY);

      expect(response.status).toBe(403);
      expect(response.body).toMatchObject({
        code: 'PROVIDER.ACCOUNT.MISMATCH',
      });
      expect(h.gateways.getForTenant).toHaveBeenCalledTimes(2);
      expect(reserveInvoicePaymentAttempt).not.toHaveBeenCalled();
      expect(h.prisma.payments.create).not.toHaveBeenCalled();
      expect(initiation.createMpesaInitiationAttempt).not.toHaveBeenCalled();
      expect(initiation.requestMpesaStkPush).not.toHaveBeenCalled();
      expect(h.prisma.audit_logs.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          action: 'operation.admission.denied',
          changes: { operation: 'PROMPT', decision_id: null },
        }),
      });
    },
  );

  it('W2-08a: exact LIVE admission preserves live dispatch to the admitted account', async () => {
    const h = await harness({ decisions: [decision({ environment: 'LIVE' })] });
    app = h.app;
    const gateway = await h.gateways.getForTenant();
    h.gateways.getForTenant.mockResolvedValue({
      ...gateway,
      is_sandbox: false,
    });

    const response = await request(app.getHttpServer()).post(ROUTE).send(BODY);

    expect(response.status).toBe(201);
    expect(h.prisma.payments.create).toHaveBeenCalledTimes(1);
    expect(initiation.requestMpesaStkPush).toHaveBeenCalledWith(
      expect.objectContaining({
        shortcode: '174379',
        baseUrl: 'https://api.safaricom.co.ke',
      }),
    );
  });

  it('W2-08a: revoked admission at dispatch refuses before a pending payment', async () => {
    const h = await harness({ decisions: [decision()] });
    app = h.app;
    h.prisma.provider_operation_decisions.findMany
      .mockResolvedValueOnce([decision()])
      .mockResolvedValueOnce([decision({ revoked_at: new Date(0) })]);

    const response = await request(app.getHttpServer()).post(ROUTE).send(BODY);

    expect(response.status).toBe(409);
    expect(response.body).toMatchObject({ code: 'PROVIDER.AUTHORITY.STALE' });
    expect(reserveInvoicePaymentAttempt).not.toHaveBeenCalled();
    expect(h.prisma.payments.create).not.toHaveBeenCalled();
    expect(initiation.requestMpesaStkPush).not.toHaveBeenCalled();
  });

  it.each([
    { provider: 'airtel' },
    { account_ref: 'other-account' },
    { environment: 'LIVE' },
    { country: 'UG' },
    { currency: 'UGX' },
    { revoked_at: new Date(0) },
    { valid_to: new Date(0) },
  ])(
    'W2-08a: mismatched or stale PROMPT authority denies before a pending row (%j)',
    async (overrides) => {
      const h = await harness({ decisions: [decision(overrides)] });
      app = h.app;
      const response = await request(app.getHttpServer())
        .post(ROUTE)
        .send(BODY);
      expect([403, 409]).toContain(response.status);
      const stale = 'revoked_at' in overrides || 'valid_to' in overrides;
      expect(response.status).toBe(stale ? 409 : 403);
      if (stale)
        expect(response.body).toMatchObject({
          code: 'PROVIDER.AUTHORITY.STALE',
        });
      expect(h.prisma.payments.create).not.toHaveBeenCalled();
      expect(initiation.requestMpesaStkPush).not.toHaveBeenCalled();
    },
  );
});
