import {
  ExecutionContext,
  INestApplication,
  ValidationPipe,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { Prisma } from '@prisma/client';
import request = require('supertest');
import type { Server } from 'node:http';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard, RoleScopedRequest } from '../auth/roles.guard';
import { PrismaService } from '../prisma/prisma.service';
import { SupabaseService } from '../supabase/supabase.service';
import { ApiReplayEffectBoundaryService } from '../common/api-replay/api-replay-effect-boundary.service';
import { FinanceInvoiceActionsController } from './finance-invoice-actions.controller';
import { FinanceInvoiceActionsService } from './finance-invoice-actions.service';
import { livePrincipalSnapshotReads } from './principal-snapshot.spec-helper';
import { ledgerHeadroomMocks } from './ledger-obligation.spec-helper';

const TENANT = '10000000-0000-4000-8000-000000000001';
const SCHOOL = '20000000-0000-4000-8000-000000000002';
const PAYMENT = '30000000-0000-4000-8000-000000000003';
const INVOICE = '40000000-0000-4000-8000-000000000004';
const USER = '50000000-0000-4000-8000-000000000005';
const STUDENT = '60000000-0000-4000-8000-000000000006';
const roles = ['finance', 'bursar'];

type PaymentState = {
  id: string;
  tenant_id: string;
  invoice_id: string;
  student_id: string;
  amount: Prisma.Decimal;
  currency: string;
  status: string;
  payment_method: string;
  payment_reference: string | null;
  metadata: null;
  notes: string;
  deleted_at: null;
};
type PaymentPatch = { status?: string; notes?: string };

// This fixture doubles authentication and persistence only. Requests traverse
// the real RolesGuard, controller, DTO, service, receipt helpers and ledger
// writers. SQL locks/integrity reads are simulated, not PostgreSQL evidence.
describe('W2-07a receipt verification provider ownership', () => {
  let app: INestApplication;
  let server: Server;
  let role = 'finance';
  let payment: PaymentState;
  let invoice: {
    id: string;
    amount_paid: Prisma.Decimal;
    total_amount: Prisma.Decimal;
    status: string;
    students: { organization_id: string };
  };
  const prisma = {
    ...livePrincipalSnapshotReads(TENANT),
    ...ledgerHeadroomMocks({}),
    organizations: {
      findFirst: jest.fn(async () => ({
        id: SCHOOL,
        type: 'school',
        is_active: true,
      })),
      findMany: jest.fn(async () => [{ id: SCHOOL, tenant_id: TENANT }]),
    },
    user_roles: {
      findMany: jest.fn(async () => [
        { role, tenant_id: TENANT, organization_id: SCHOOL },
      ]),
    },
    payments: {
      findFirst: jest.fn(
        async ({
          where,
          select,
        }: {
          where: { id: string; tenant_id: string; deleted_at?: null };
          select: Readonly<Record<string, boolean>>;
        }) => {
          if (where.id !== PAYMENT || where.tenant_id !== TENANT) return null;
          // Honor the projection so omitting payment_method cannot accidentally
          // pass the attack by receiving fields Prisma would not return.
          return Object.fromEntries(
            Object.entries(payment).filter(([key]) => select[key]),
          );
        },
      ),
      updateMany: jest.fn(
        async ({
          where,
          data,
        }: {
          where: { status: string };
          data: PaymentPatch;
        }) => {
          if (where.status !== payment.status) return { count: 0 };
          Object.assign(payment, data);
          return { count: 1 };
        },
      ),
      update: jest.fn(async ({ data }: { data: PaymentPatch }) => {
        Object.assign(payment, data);
        return { ...payment };
      }),
    },
    invoices: {
      findFirst: jest.fn(async () => ({ ...invoice })),
      updateMany: jest.fn(
        async ({
          data,
        }: {
          data: {
            amount_paid?: { increment: Prisma.Decimal };
            status?: string;
          };
        }) => {
          if (data.amount_paid) {
            invoice.amount_paid = invoice.amount_paid.plus(
              data.amount_paid.increment,
            );
          }
          if (data.status) invoice.status = data.status;
          return { count: 1 };
        },
      ),
    },
    refunds: { findFirst: jest.fn(async () => null) },
    payment_reversals: { findFirst: jest.fn(async () => null) },
    payment_installments: { findFirst: jest.fn(async () => null) },
    audit_logs: { create: jest.fn(async () => ({ id: 'audit-test' })) },
    $queryRaw: jest.fn(async () => [
      {
        payments: 1n,
        invoices: 1n,
        has_verified_factor: false,
        poisoned_invoice_relation: false,
        poisoned_payment_relation: false,
      },
    ]),
  };
  const database = {
    ...prisma,
    $transaction: jest.fn(
      async (callback: (tx: typeof prisma) => Promise<unknown>) =>
        callback(prisma),
    ),
  };

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      controllers: [FinanceInvoiceActionsController],
      providers: [
        FinanceInvoiceActionsService,
        RolesGuard,
        { provide: PrismaService, useValue: database },
        { provide: SupabaseService, useValue: {} },
        { provide: ApiReplayEffectBoundaryService, useValue: {} },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({
        canActivate(context: ExecutionContext) {
          const req = context.switchToHttp().getRequest<RoleScopedRequest>();
          role =
            req.headers?.['x-test-role'] === 'bursar' ? 'bursar' : 'finance';
          req.user = { sub: USER, tenant_id: TENANT };
          return true;
        },
      })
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
    server = app.getHttpServer<Server>();
  });

  afterAll(async () => app.close());

  beforeEach(() => {
    jest.clearAllMocks();
    payment = {
      id: PAYMENT,
      tenant_id: TENANT,
      invoice_id: INVOICE,
      student_id: STUDENT,
      amount: new Prisma.Decimal('250.00'),
      currency: 'KES',
      status: 'pending',
      payment_method: 'mpesa',
      payment_reference: 'provider-test-reference',
      metadata: null,
      notes: 'original evidence',
      deleted_at: null,
    };
    invoice = {
      id: INVOICE,
      amount_paid: new Prisma.Decimal('0.00'),
      total_amount: new Prisma.Decimal('250.00'),
      status: 'pending',
      students: { organization_id: SCHOOL },
    };
  });

  async function verify(actorRole: string, status: string) {
    return request(server)
      .patch(`/finance/receipts/${PAYMENT}/verify`)
      .set('x-test-role', actorRole)
      .send({ status, notes: 'staff override without provider evidence' });
  }

  const transitions = [
    ['pending', 'completed'],
    ['verified', 'completed'],
    ['pending', 'failed'],
    ['pending', 'rejected'],
    ['completed', 'failed'],
    ['completed', 'rejected'],
    ['completed', 'verified'],
    ['completed', 'pending'],
    ['completed', 'flagged'],
    ['completed', 'completed'],
    ['paid', 'failed'],
  ];
  const attacks = roles.flatMap((actorRole) =>
    ['mpesa', 'stripe', 'mtn'].flatMap((method) =>
      transitions.map(([from, to]) => ({ actorRole, method, from, to })),
    ),
  );

  it.each(attacks)(
    'W2-07a: $actorRole cannot verify $method from $from to $to without provider evidence',
    async ({ actorRole, method, from, to }) => {
      payment.payment_method = method;
      payment.status = from;
      if (from === 'completed' || from === 'paid') {
        invoice.amount_paid = payment.amount;
        invoice.status = 'paid';
      }
      const beforePayment = { ...payment };
      const beforeInvoice = { ...invoice };

      const response = await verify(actorRole, to);

      expect(response.status).toBe(409);
      expect(response.body.message).toMatch(/provider.*reconciliation/i);
      expect(payment).toEqual(beforePayment);
      expect(invoice).toEqual(beforeInvoice);
      expect(prisma.payments.updateMany).not.toHaveBeenCalled();
      expect(prisma.payments.update).not.toHaveBeenCalled();
      expect(prisma.invoices.updateMany).not.toHaveBeenCalled();
      expect(prisma.audit_logs.create).not.toHaveBeenCalled();
    },
  );

  it.each([
    'card',
    'mtn_momo',
    'mtn_mobile_money',
    'airtel',
    'airtel_money',
    'mobile_money',
    'orange_money',
    'tigopesa',
    'online',
    'bank_transfer',
    '  MpEsA  ',
    ' STRIPE ',
    ' MTN_MOMO ',
  ])(
    'W2-07a: provider alias %s cannot complete or downgrade a receipt',
    async (method) => {
      payment.payment_method = method;
      // Ownership is established by method even before an external reference exists.
      payment.payment_reference = null;
      const completion = await verify('finance', 'completed');
      expect(completion.status).toBe(409);
      expect(payment.status).toBe('pending');
      expect(invoice.amount_paid.toFixed(2)).toBe('0.00');

      payment.status = 'completed';
      invoice.amount_paid = payment.amount;
      const downgrade = await verify('bursar', 'failed');
      expect(downgrade.status).toBe(409);
      expect(payment.status).toBe('completed');
      expect(invoice.amount_paid.toFixed(2)).toBe('250.00');
      expect(prisma.payments.updateMany).not.toHaveBeenCalled();
      expect(prisma.payments.update).not.toHaveBeenCalled();
      expect(prisma.invoices.updateMany).not.toHaveBeenCalled();
    },
  );

  it.each(
    roles.flatMap((actorRole) =>
      ['cash', 'cheque'].flatMap((method) =>
        ['pending', 'verified'].map((from) => ({ actorRole, method, from })),
      ),
    ),
  )(
    'W2-07a: $actorRole can verify a $from manual $method receipt exactly once',
    async ({ actorRole, method, from }) => {
      payment.payment_method = method;
      payment.payment_reference = 'manual-receipt-test';
      payment.status = from;

      expect((await verify(actorRole, 'completed')).status).toBe(200);
      expect((await verify(actorRole, 'completed')).status).toBe(200);
      expect(payment.status).toBe('completed');
      expect(invoice.amount_paid.toFixed(2)).toBe('250.00');
      expect(invoice.status).toBe('paid');
      expect(prisma.payments.updateMany).toHaveBeenCalledTimes(1);
      expect(prisma.audit_logs.create).toHaveBeenCalledTimes(1);

      expect((await verify(actorRole, 'rejected')).status).toBe(200);
      expect(payment.status).toBe('rejected');
      expect(invoice.amount_paid.toFixed(2)).toBe('0.00');
    },
  );
});
