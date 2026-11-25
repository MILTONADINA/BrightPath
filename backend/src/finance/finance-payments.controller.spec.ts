import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import request = require('supertest');
import { FinancePaymentsController } from './finance-payments.controller';
import { PaymentsService } from './payments.service';
import { LegacySettlementDelegationService } from './legacy-settlement-delegation.service';
import { PrismaService } from '../prisma/prisma.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { livePrincipalSnapshotReads } from './principal-snapshot.spec-helper';

describe('FinancePaymentsController role scope', () => {
  const paymentService = { findAll: jest.fn(), findByInvoiceIds: jest.fn() };
  const settlements = { recordCreatePayment: jest.fn() };
  const controller = new FinancePaymentsController(
    paymentService as unknown as PaymentsService,
    settlements as never,
  );
  const invoiceId = '11111111-1111-4111-8111-111111111111';
  const organizationScope = {
    tenantWide: false,
    organizationIds: ['school-a'],
  };

  afterEach(() => jest.clearAllMocks());

  it('passes only route-authorized roles into family-scoped invoice reads', () => {
    controller.getPaymentsByInvoices(
      {
        user: { sub: 'parent-1' },
        userRoles: ['parent', 'nurse'],
        authorizedRoles: ['parent'],
        organizationScope,
      },
      invoiceId,
    );

    expect(paymentService.findByInvoiceIds).toHaveBeenCalledWith(
      'parent-1',
      [invoiceId],
      ['parent'],
      organizationScope,
    );
  });

  it('retains a staff role that actually authorized the route', () => {
    controller.getPaymentsByInvoices(
      {
        user: { sub: 'finance-1' },
        userRoles: ['parent', 'finance'],
        authorizedRoles: ['parent', 'finance'],
        organizationScope,
      },
      invoiceId,
    );

    expect(paymentService.findByInvoiceIds).toHaveBeenCalledWith(
      'finance-1',
      [invoiceId],
      ['parent', 'finance'],
      organizationScope,
    );
  });

  it('always requests the canonical generation-bound payment page', () => {
    controller.findAllPayments(
      {
        user: { sub: 'finance-1' },
        organizationScope,
      },
      {},
    );

    expect(paymentService.findAll).toHaveBeenCalledWith(
      'finance-1',
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      { limit: 100, after: undefined },
      organizationScope,
    );
  });
});

describe('FinancePaymentsController bursar HTTP permissions', () => {
  let app: INestApplication;
  const tenantId = '22222222-2222-4222-8222-222222222222';
  const paymentId = '33333333-3333-4333-8333-333333333333';
  const studentId = '44444444-4444-4444-8444-444444444444';
  const rolesByUser = new Map<string, string>();
  const prisma = {
    user_roles: {
      findMany: jest.fn(
        ({ where }: { where: { user_id: string; tenant_id: string } }) => [
          {
            role: rolesByUser.get(where.user_id) ?? 'teacher',
            tenant_id: where.tenant_id,
          },
        ],
      ),
      findFirst: jest.fn(),
    },
    organizations: {
      findMany: jest.fn(async () => []),
      findFirst: jest.fn(async () => null),
    },
    schools: { findMany: jest.fn(async () => []) },
    // FR-014 (ADR-006): the reads RolesGuard's per-request snapshot needs.
    ...livePrincipalSnapshotReads(tenantId),
  };
  const paymentService = {
    findAll: jest.fn((userId: string) => ({
      tag: `payment-list-for-${userId}`,
      data: [{ id: `listed-payment-for-${userId}` }],
      total: 1,
    })),
    // FR-028 R1: the legacy writer must stay unreachable from this route.
    create: jest.fn(),
    reconcile: jest.fn((userId: string, id: string) => ({
      tag: `payment-reconciled-by-${userId}`,
      id,
      status: 'completed',
    })),
    findByInvoice: jest.fn((userId: string, id: string) => ({
      tag: `invoice-payments-read-by-${userId}`,
      invoice_id: id,
      data: [{ id: `invoice-payment-for-${userId}` }],
    })),
    findRecent: jest.fn((userId: string) => ({
      tag: `recent-payments-for-${userId}`,
    })),
  };

  // FR-028 R1: POST /finance/payments records a feature-18 manual settlement.
  const settlements = {
    recordCreatePayment: jest.fn((caller: { user: { sub: string } }) => ({
      tag: `settlement-recorded-by-${caller.user.sub}`,
      id: `settlement-for-${caller.user.sub}`,
      intent_id: `settlement-intent-for-${caller.user.sub}`,
    })),
  };

  beforeAll(async () => {
    const authGuard = {
      canActivate: (context: {
        switchToHttp: () => { getRequest: () => Record<string, unknown> };
      }) => {
        const req = context.switchToHttp().getRequest() as {
          headers: Record<string, string | undefined>;
          user?: Record<string, string>;
        };
        const role = req.headers['x-test-role'] ?? 'teacher';
        const userId = `payments-${role}-only-user`;
        rolesByUser.set(userId, role);
        req.user = { sub: userId, tenant_id: tenantId };
        return true;
      },
    };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [FinancePaymentsController],
      providers: [
        RolesGuard,
        { provide: PrismaService, useValue: prisma },
        { provide: PaymentsService, useValue: paymentService },
        {
          provide: LegacySettlementDelegationService,
          useValue: settlements,
        },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue(authGuard)
      .compile();

    app = module.createNestApplication();
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    await app.init();
  });

  afterAll(async () => app.close());

  beforeEach(() => jest.clearAllMocks());

  const exerciseCentralPaymentWorkflow = async (role: string) => {
    const userId = `payments-${role}-only-user`;
    const [list, create, reconcile] = await Promise.all([
      request(app.getHttpServer())
        .get('/finance/payments')
        .set('x-test-role', role),
      request(app.getHttpServer())
        .post('/finance/payments')
        .set('x-test-role', role)
        .send({
          receipt_number: `RCP-${role}`,
          student_id: studentId,
          // R122 / INV-MONEY: CreatePaymentDto.amount is @IsExactMoney — money
          // crosses the wire as an exact decimal string, so a JSON number is a
          // 400 before the route is ever reached. The body must be a valid one
          // for this to be a test of bursar AUTHORIZATION.
          amount: '725.50',
          payment_method: 'cash',
          payment_date: '2026-08-14',
          status: 'completed',
        }),
      request(app.getHttpServer())
        .post(`/finance/payments/${paymentId}/reconcile`)
        .set('x-test-role', role)
        .send({ receiptNumber: `RECON-${role}` }),
    ]);
    const invoicePayments = await request(app.getHttpServer())
      .get(`/finance/invoices/${paymentId}/payments`)
      .set('x-test-role', role);

    expect({
      list: list.status,
      create: create.status,
      reconcile: reconcile.status,
      invoicePayments: invoicePayments.status,
    }).toEqual({
      list: 200,
      create: 201,
      // FR-028 R4: reconciliation of a legacy pending payment is DISABLED.
      reconcile: 404,
      invoicePayments: 200,
    });
    expect(list.body).toEqual({
      tag: `payment-list-for-${userId}`,
      data: [{ id: `listed-payment-for-${userId}` }],
      total: 1,
    });
    expect(create.body).toEqual({
      tag: `settlement-recorded-by-${userId}`,
      id: `settlement-for-${userId}`,
      intent_id: `settlement-intent-for-${userId}`,
    });
    // FR-028 R1: the route records a ledger settlement; it never inserts into
    // the legacy `payments` table through PaymentsService.
    expect(paymentService.create).not.toHaveBeenCalled();
    expect(settlements.recordCreatePayment).toHaveBeenCalledWith(
      expect.objectContaining({
        user: expect.objectContaining({ sub: userId }),
      }),
      expect.objectContaining({ payment_method: 'cash', amount: '725.50' }),
    );
    // FR-028 R4: the DISABLED writer answers the registered 404 before any
    // domain read, so the legacy reconcile never runs.
    expect(reconcile.body).toMatchObject({
      code: 'RELEASE.OPERATION.DISABLED',
      message: 'This operation is not enabled',
    });
    expect(paymentService.reconcile).not.toHaveBeenCalled();
    expect(invoicePayments.body).toEqual({
      tag: `invoice-payments-read-by-${userId}`,
      invoice_id: paymentId,
      data: [{ id: `invoice-payment-for-${userId}` }],
    });
  };

  it.each(['bursar', 'university_bursar'])(
    'allows a %s-only user to perform the core payment workflow',
    exerciseCentralPaymentWorkflow,
  );

  it('keeps a user with no finance-capable role forbidden on all four operations', async () => {
    const [list, create, reconcile] = await Promise.all([
      request(app.getHttpServer())
        .get('/finance/payments')
        .set('x-test-role', 'teacher'),
      request(app.getHttpServer())
        .post('/finance/payments')
        .set('x-test-role', 'teacher')
        .send({
          receipt_number: 'RCP-NON-FINANCE-TEACHER',
          student_id: studentId,
          amount: '10.00',
          payment_method: 'cash',
          payment_date: '2026-08-14',
        }),
      request(app.getHttpServer())
        .post(`/finance/payments/${paymentId}/reconcile`)
        .set('x-test-role', 'teacher')
        .send({ receiptNumber: 'RECON-NON-FINANCE-TEACHER' }),
    ]);
    const invoicePayments = await request(app.getHttpServer())
      .get(`/finance/invoices/${paymentId}/payments`)
      .set('x-test-role', 'teacher');

    for (const response of [list, create, reconcile, invoicePayments]) {
      expect(response.status).toBe(403);
      expect(response.body).toMatchObject({
        statusCode: 403,
        error: 'Forbidden',
      });
      expect(response.body.message).toContain('Insufficient permissions');
    }
    expect(paymentService.findAll).not.toHaveBeenCalled();
    expect(paymentService.create).not.toHaveBeenCalled();
    expect(paymentService.reconcile).not.toHaveBeenCalled();
    expect(paymentService.findByInvoice).not.toHaveBeenCalled();
  });

  it.each(['bursar', 'university_bursar'])(
    'allows a %s to read the recent-payment dashboard feed',
    async (role) => {
      const res = await request(app.getHttpServer())
        .get('/finance/payments/recent')
        .set('x-test-role', role)
        .expect(200);

      expect(res.body).toEqual({
        tag: `recent-payments-for-payments-${role}-only-user`,
      });
      expect(paymentService.findRecent).toHaveBeenCalledWith(
        `payments-${role}-only-user`,
        10,
        { tenantWide: true, organizationIds: [] },
      );
    },
  );

  it('retains the JWT tenant scope and rejects a spoofed payment tenant', async () => {
    const allowed = await request(app.getHttpServer())
      .get('/finance/payments')
      .set('x-test-role', 'bursar')
      .expect(200);

    expect(allowed.body.tag).toBe('payment-list-for-payments-bursar-only-user');
    expect(prisma.user_roles.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          user_id: 'payments-bursar-only-user',
          tenant_id: tenantId,
        },
      }),
    );

    jest.clearAllMocks();
    const spoofed = await request(app.getHttpServer())
      .get('/finance/payments')
      .set('x-test-role', 'bursar')
      .set('x-tenant-id', '55555555-5555-4555-8555-555555555555')
      .expect(403);

    expect(spoofed.body).toMatchObject({
      statusCode: 403,
      message: 'Tenant context mismatch',
      error: 'Forbidden',
    });
    expect(paymentService.findAll).not.toHaveBeenCalled();
  });
});
