import { prismaSqlDouble } from '../common/testing/prisma-sql.spec-helper';
import { invoiceRow, paymentRow } from '../finance/finance-rows.spec-helper';
import { Test, TestingModule } from '@nestjs/testing';
import {
  ValidationPipe,
  ArgumentMetadata,
  BadRequestException,
} from '@nestjs/common';
import { FinancialPaymentsService } from './financial-payments.service';
import { RecordPaymentDto } from './financial.controller';
import { PrismaService } from '../prisma/prisma.service';
import { STUDENT_IDENTITY_SELECT } from '../institution/services/student-identity-select';
import { Prisma } from '@prisma/client';
import { InvoiceOverCreditException } from '../finance/credit-invoice';
import {
  emptyObligationHeadroomTables,
  mockObligationHeadroom,
} from '../common/testing/empty-obligation-headroom.spec-helper';

jest.mock('../finance/finance-exact-relation-guard.helper', () => ({
  lockAndAssertInvoiceRelations: jest
    .fn()
    .mockImplementation(async (tx: unknown, args: Record<string, unknown>) =>
      Object.freeze({
        tx,
        tenantId: args.tenantId,
        invoiceId: args.invoiceId,
        actorScope: args.actorScope,
      }),
    ),
  lockAndAssertPaymentRelations: jest.fn().mockResolvedValue(undefined),
}));

describe('FinancialPaymentsService', () => {
  let service: FinancialPaymentsService;

  const transaction: jest.MockedFunction<PrismaService['$transaction']> =
    jest.fn();
  const mockPrismaService = {
    $transaction: transaction,
    $queryRaw: jest.fn(),
    invoices: {
      findFirst: jest.fn(),
      update: jest.fn(),
      aggregate: jest.fn(),
      groupBy: jest.fn(),
    },
    payments: {
      findMany: jest.fn(),
      findFirst: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      aggregate: jest.fn(),
      count: jest.fn(),
    },
    // Used by assertStudentInTenant (via resolvePaymentStudentId) for the
    // invoice-less path: validates the DTO student_id belongs to this tenant.
    students: {
      findFirst: jest.fn(),
      // R63: childStudentIds() now also resolves the caller's OWN student row
      // (students.profile_id == userId) so a STUDENT can read their own
      // receipt/invoices. A parent has no own-student row, so this returns []
      // and parent scoping is unchanged.
      findMany: jest.fn().mockResolvedValue([]),
    },
    // R55-01: childStudentIds() resolves the parent's linked children for the
    // getReceipt parent-scope (cross-family IDOR guard).
    student_guardians: {
      findMany: jest.fn(),
    },
    // resolveTenantLocalDate() reads tenants.timezone to default an omitted
    // payment_date to the tenant-LOCAL @db.Date (UTC fallback when unset).
    tenants: {
      findUnique: jest
        .fn()
        .mockResolvedValue({ timezone: 'UTC', currency: 'KES' }),
    },
  };

  function withPaymentLock<T extends object>(
    tx: T,
  ): T & { $executeRaw: jest.Mock; $queryRaw: jest.Mock } {
    if (!('students' in tx)) {
      Object.assign(tx, { students: mockPrismaService.students });
    }
    for (const [table, double] of Object.entries(
      emptyObligationHeadroomTables(),
    )) {
      if (!(table in tx)) Object.assign(tx, { [table]: double });
    }
    if (!('$executeRaw' in tx)) {
      Object.assign(tx, { $executeRaw: jest.fn().mockResolvedValue(1) });
    }
    if (!('$queryRaw' in tx)) {
      Object.assign(tx, {
        $queryRaw: jest.fn().mockImplementation((query) => {
          const sql = query.strings.join(' ');
          if (sql.includes('locked_invoice AS MATERIALIZED'))
            return [{ invoices: 1n }];
          if (sql.includes('locked_payment AS MATERIALIZED'))
            return [{ payments: 1n }];
          return [
            {
              poisoned_invoice_relation: false,
              poisoned_payment_relation: false,
            },
          ];
        }),
      });
    }
    return tx as T & { $executeRaw: jest.Mock; $queryRaw: jest.Mock };
  }

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        FinancialPaymentsService,
        { provide: PrismaService, useValue: mockPrismaService },
      ],
    }).compile();

    service = module.get<FinancialPaymentsService>(FinancialPaymentsService);
    (mockPrismaService as any).$transaction = jest.fn((cb: Function) =>
      cb(mockPrismaService),
    );
    mockPrismaService.$queryRaw.mockResolvedValue([
      {
        poisoned_invoice_relation: false,
        poisoned_payment_relation: false,
      },
    ]);
    mockPrismaService.payments.count.mockResolvedValue(0);
    mockPrismaService.students.findMany.mockResolvedValue([]);
    mockPrismaService.student_guardians.findMany.mockResolvedValue([]);
    // Default: a DTO student_id resolves to a same-tenant student (the invoice-
    // less recordPayment path validates via assertStudentInTenant). Individual
    // tests override this to null to exercise the cross-tenant 404 branch.
    mockPrismaService.students.findFirst.mockResolvedValue({
      id: 'stu-1',
      organization_id: 'school-1',
    });
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  // ===========================================================================
  // PAYMENTS
  // ===========================================================================

  describe('recordPayment', () => {
    it('R121 rejects a future client payment_date before recording it', async () => {
      const mockTx = {
        payments: {
          create: jest.fn().mockResolvedValue({ id: 'future-payment' }),
          findFirst: jest.fn().mockResolvedValue(null),
        },
        invoices: { findFirst: jest.fn(), updateMany: jest.fn() },
      };
      (mockPrismaService as any).$transaction = jest.fn((cb: Function) =>
        cb(withPaymentLock(mockTx)),
      );

      await expect(
        service.recordPayment('t1', 'user-1', {
          student_id: 'stu-1',
          amount: '120000.00',
          payment_method: 'cash',
          payment_date: '2099-08-15',
        }),
      ).rejects.toThrow(/payment_date 2099-08-15 is in the future/);
      expect(mockPrismaService.$transaction).not.toHaveBeenCalled();
      expect(mockTx.payments.create).not.toHaveBeenCalled();
    });

    it('should create a payment without invoice linkage', async () => {
      const paymentResult = { id: 'pay-1', amount: 10000 };
      const mockTx = {
        payments: {
          create: jest.fn().mockResolvedValue(paymentResult),
          findFirst: jest.fn().mockResolvedValue(null),
        },
        invoices: { findFirst: jest.fn(), update: jest.fn() },
      };
      (mockPrismaService as any).$transaction = jest.fn((cb: Function) =>
        cb(withPaymentLock(mockTx)),
      );

      const result = await service.recordPayment('t1', 'user-1', {
        student_id: 'stu-1',
        amount: '10000.00',
        payment_method: 'cash',
        payment_date: '2026-04-01',
      });

      expect(result).toEqual(paymentResult);
      expect(mockTx.payments.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          tenant_id: 't1',
          amount: new Prisma.Decimal('10000.00'),
          payment_method: 'cash',
          status: 'completed',
          processed_by: 'user-1',
        }),
      });
      expect(mockTx.invoices.findFirst).not.toHaveBeenCalled();
    });

    it('should update invoice balance when invoice_id provided and fully paid', async () => {
      const paymentResult = { id: 'pay-2', amount: 50000 };
      const invoice = {
        id: 'inv-1',
        amount_paid: 0,
        total_amount: 50000,
        currency: 'KES',
      };
      const mockTx = {
        payments: {
          create: jest.fn().mockResolvedValue(paymentResult),
          findFirst: jest.fn().mockResolvedValue(null),
        },
        invoices: {
          // First call: the start-of-tx read (overpayment guard). Second call:
          // the post-increment re-read used to recompute status (R10-09).
          findFirst: jest
            .fn()
            .mockResolvedValueOnce(invoice)
            .mockResolvedValueOnce({
              amount_paid: 50000,
              total_amount: 50000,
              students: { organization_id: 'school-1' },
            }),
          updateMany: jest.fn().mockResolvedValue({ count: 1 }),
        },
      };
      (mockPrismaService as any).$transaction = jest.fn((cb: Function) =>
        cb(withPaymentLock(mockTx)),
      );

      await service.recordPayment('t1', 'user-1', {
        student_id: 'stu-1',
        amount: '50000.00',
        payment_method: 'mpesa',
        payment_date: '2026-04-01',
        invoice_id: 'inv-1',
      });

      // The increment is its own atomic statement (no status alongside it),
      // now overpayment-guarded with `amount_paid: { lte: total - amount }`.
      expect(mockTx.invoices.updateMany).toHaveBeenNthCalledWith(1, {
        where: expect.objectContaining({
          id: 'inv-1',
          tenant_id: 't1',
          status: { notIn: ['cancelled', 'void', 'refunded'] },
          amount_paid: { lte: new Prisma.Decimal('0.00') },
        }),
        data: { amount_paid: { increment: new Prisma.Decimal('50000.00') } },
      });
      // The status is recomputed from the fresh post-increment read.
      expect(mockTx.invoices.updateMany).toHaveBeenNthCalledWith(2, {
        where: { id: 'inv-1', tenant_id: 't1', deleted_at: null },
        data: expect.objectContaining({ status: 'paid' }),
      });
    });

    it('persists an invoice-linked payment in the invoice currency', async () => {
      const create = jest.fn().mockResolvedValue({ id: 'pay-usd' });
      const mockTx = {
        payments: {
          create,
          findFirst: jest.fn().mockResolvedValue(null),
        },
        invoices: {
          findFirst: jest
            .fn()
            .mockResolvedValueOnce({
              id: 'inv-usd',
              student_id: 'stu-1',
              amount_paid: 0,
              total_amount: 100,
              status: 'pending',
              currency: 'USD',
            })
            .mockResolvedValueOnce({
              amount_paid: 25,
              total_amount: 100,
              students: { organization_id: 'school-1' },
            }),
          updateMany: jest.fn().mockResolvedValue({ count: 1 }),
        },
      };
      (mockPrismaService as any).$transaction = jest.fn((cb: Function) =>
        cb(withPaymentLock(mockTx)),
      );

      await service.recordPayment('t1', 'user-1', {
        invoice_id: 'inv-usd',
        amount: '25.00',
        payment_method: 'cash',
        payment_date: '2026-04-01',
      });

      expect(create.mock.calls[0][0].data.currency).toBe('USD');
    });

    it('persists an invoice-less payment in the tenant currency', async () => {
      mockPrismaService.tenants.findUnique.mockResolvedValue({
        timezone: 'Africa/Accra',
        currency: 'GHS',
      });
      const create = jest.fn().mockResolvedValue({ id: 'pay-ghs' });
      const mockTx = {
        payments: {
          create,
          findFirst: jest.fn().mockResolvedValue(null),
        },
        invoices: { findFirst: jest.fn(), updateMany: jest.fn() },
      };
      (mockPrismaService as any).$transaction = jest.fn((cb: Function) =>
        cb(withPaymentLock(mockTx)),
      );

      await service.recordPayment('t1', 'user-1', {
        student_id: 'stu-1',
        amount: '25.00',
        payment_method: 'cash',
        payment_date: '2026-04-01',
      });

      expect(create.mock.calls[0][0].data.currency).toBe('GHS');
    });

    // B65 sweep (INV-MONEY-043): 80.00 of committed aid on a 100.00 invoice
    // leaves 20.00. A 100.00 manual payment passes the aid-blind CAS but is
    // refused by the shared headroom with a typed 400 (rollback), not left to
    // fail at COMMIT.
    it('refuses a manual payment above the headroom left after committed aid', async () => {
      const mockTx = prismaSqlDouble();
      mockObligationHeadroom(mockTx, 'KES', 8000n);
      jest
        .spyOn(mockTx.payments, 'create')
        .mockResolvedValue(paymentRow({ id: 'pay-aid' }));
      jest.spyOn(mockTx.payments, 'findFirst').mockResolvedValue(null);
      jest
        .spyOn(mockTx.invoices, 'findFirst')
        .mockResolvedValueOnce(invoiceRow())
        .mockResolvedValueOnce(
          invoiceRow({ amount_paid: new Prisma.Decimal(100) }),
        );
      jest.spyOn(mockTx.invoices, 'updateMany').mockResolvedValue({ count: 1 });
      mockPrismaService.$transaction.mockImplementation(async (cb) =>
        cb(mockTx),
      );

      await expect(
        service.recordPayment('t1', 'user-1', {
          student_id: 'stu-1',
          amount: '100.00',
          payment_method: 'cash',
          payment_date: '2026-04-01',
          invoice_id: 'inv-1',
        }),
      ).rejects.toBeInstanceOf(InvoiceOverCreditException);
    });

    it('should set invoice status to partial when not fully paid', async () => {
      const paymentResult = { id: 'pay-3', amount: 10000 };
      const invoice = {
        id: 'inv-1',
        amount_paid: 0,
        total_amount: 50000,
        currency: 'KES',
      };
      const mockTx = {
        payments: {
          create: jest.fn().mockResolvedValue(paymentResult),
          findFirst: jest.fn().mockResolvedValue(null),
        },
        invoices: {
          findFirst: jest
            .fn()
            .mockResolvedValueOnce(invoice)
            .mockResolvedValueOnce({
              amount_paid: 10000,
              total_amount: 50000,
              students: { organization_id: 'school-1' },
            }),
          updateMany: jest.fn().mockResolvedValue({ count: 1 }),
        },
      };
      (mockPrismaService as any).$transaction = jest.fn((cb: Function) =>
        cb(withPaymentLock(mockTx)),
      );

      await service.recordPayment('t1', 'user-1', {
        student_id: 'stu-1',
        amount: '10000.00',
        payment_method: 'cash',
        payment_date: '2026-04-01',
        invoice_id: 'inv-1',
      });

      expect(mockTx.invoices.updateMany).toHaveBeenNthCalledWith(2, {
        where: { id: 'inv-1', tenant_id: 't1', deleted_at: null },
        data: expect.objectContaining({ status: 'partial' }),
      });
    });

    // R10-09 regression: status must follow the POST-increment amount_paid, not
    // the stale start-of-tx snapshot. This models a concurrent payment that
    // committed between the start read and the re-read: the start read shows
    // amount_paid=60 (this payment alone over a 100 total), but the fresh read
    // shows 100 (both payments landed: 60 + 40) -> status must be 'paid', not
    // 'partial'. (Was 120/100: an over-credited total the record-payment path
    // now refuses, see the aid and over-credit refusal tests below.)
    it('should recompute status from the fresh post-increment read, not the stale read', async () => {
      const paymentResult = { id: 'pay-race', amount: 60 };
      const mockTx = {
        payments: {
          create: jest.fn().mockResolvedValue(paymentResult),
          findFirst: jest.fn().mockResolvedValue(null),
        },
        invoices: {
          findFirst: jest
            .fn()
            // Start-of-tx read: another 60 already paid by a concurrent txn is
            // NOT visible here (this read sees amount_paid=0). Stale newPaid=60.
            .mockResolvedValueOnce({
              id: 'inv-1',
              amount_paid: 0,
              total_amount: 100,
              currency: 'KES',
            })
            // Post-increment re-read: the concurrent payment has now landed too,
            // so the true amount_paid is 100 -> fully paid.
            .mockResolvedValueOnce({
              amount_paid: 100,
              total_amount: 100,
              students: { organization_id: 'school-1' },
            }),
          updateMany: jest.fn().mockResolvedValue({ count: 1 }),
        },
      };
      (mockPrismaService as any).$transaction = jest.fn((cb: Function) =>
        cb(withPaymentLock(mockTx)),
      );

      await service.recordPayment('t1', 'user-1', {
        student_id: 'stu-1',
        amount: '60.00',
        payment_method: 'mpesa',
        payment_date: '2026-04-01',
        invoice_id: 'inv-1',
      });

      // Status derived from the fresh 100/100 -> 'paid'. A stale computation
      // from 60/100 would have wrongly stamped 'partial'.
      expect(mockTx.invoices.updateMany).toHaveBeenNthCalledWith(2, {
        where: { id: 'inv-1', tenant_id: 't1', deleted_at: null },
        data: expect.objectContaining({ status: 'paid' }),
      });
    });

    it('rejects a provided invoice_id that does not resolve in-tenant (anti-IDOR)', async () => {
      // A foreign/non-existent invoice_id must be rejected, not persisted —
      // otherwise findAllPayments include:{invoices} later leaks the victim row.
      const mockTx = {
        payments: {
          create: jest.fn(),
          findFirst: jest.fn().mockResolvedValue(null),
        },
        invoices: {
          findFirst: jest.fn().mockResolvedValue(null),
          updateMany: jest.fn(),
        },
      };
      (mockPrismaService as any).$transaction = jest.fn((cb: Function) =>
        cb(withPaymentLock(mockTx)),
      );

      await expect(
        service.recordPayment('t1', 'user-1', {
          student_id: 'stu-1',
          amount: '10000.00',
          payment_method: 'cash',
          payment_date: '2026-04-01',
          invoice_id: 'inv-foreign',
        }),
      ).rejects.toThrow('Invoice not found');
      expect(mockTx.payments.create).not.toHaveBeenCalled();
    });

    it('should skip the status recompute if the invoice vanished after the increment', async () => {
      const paymentResult = { id: 'pay-5', amount: 100 };
      const mockTx = {
        payments: {
          create: jest.fn().mockResolvedValue(paymentResult),
          findFirst: jest.fn().mockResolvedValue(null),
        },
        invoices: {
          findFirst: jest
            .fn()
            .mockResolvedValueOnce({
              id: 'inv-1',
              amount_paid: 0,
              total_amount: 100,
              currency: 'KES',
            })
            // Fresh re-read returns null (row gone) -> no second updateMany.
            .mockResolvedValueOnce(null),
          updateMany: jest.fn().mockResolvedValue({ count: 1 }),
        },
      };
      (mockPrismaService as any).$transaction = jest.fn((cb: Function) =>
        cb(withPaymentLock(mockTx)),
      );

      await service.recordPayment('t1', 'user-1', {
        student_id: 'stu-1',
        amount: '100.00',
        payment_method: 'cash',
        payment_date: '2026-04-01',
        invoice_id: 'inv-1',
      });

      // Only the increment ran; the status updateMany was skipped.
      expect(mockTx.invoices.updateMany).toHaveBeenCalledTimes(1);
      expect(mockTx.invoices.updateMany).toHaveBeenCalledWith({
        where: expect.objectContaining({
          id: 'inv-1',
          tenant_id: 't1',
          status: { notIn: ['cancelled', 'void', 'refunded'] },
          amount_paid: { lte: new Prisma.Decimal('0.00') },
        }),
        data: { amount_paid: { increment: new Prisma.Decimal('100.00') } },
      });
    });

    it('rejects a positive payment when the invoice total is null/non-positive', async () => {
      const tx = {
        payments: {
          create: jest
            .fn()
            .mockResolvedValue({ id: 'p1', amount: 50, invoice_id: 'inv1' }),
          findFirst: jest.fn().mockResolvedValue(null),
        },
        invoices: {
          findFirst: jest.fn().mockResolvedValue({
            id: 'inv1',
            amount_paid: null,
            total_amount: null,
            currency: 'KES',
            student_id: 's1',
            status: 'pending',
          }),
          updateMany: jest.fn().mockResolvedValue({ count: 1 }),
        },
      };
      (mockPrismaService as any).$transaction = jest.fn((cb: Function) =>
        cb(withPaymentLock(tx)),
      );

      await expect(
        service.recordPayment('t1', 'user-1', {
          amount: '50.00',
          invoice_id: 'inv1',
          payment_method: 'cash',
          student_id: 's1',
          payment_date: '2024-01-01',
        }),
      ).rejects.toThrow('positive total');

      expect(tx.payments.create).not.toHaveBeenCalled();
      expect(tx.invoices.updateMany).not.toHaveBeenCalled();
    });

    it('R14: rejects when the atomic invoice increment matches zero rows', async () => {
      // The pre-read is payable, but a concurrent cancel wins before the guarded
      // increment. The completed payment insert must roll back with the conflict.
      const tx = {
        payments: {
          create: jest.fn().mockResolvedValue({ id: 'p1', amount: 50 }),
          findFirst: jest.fn().mockResolvedValue(null),
        },
        invoices: {
          findFirst: jest.fn().mockResolvedValue({
            id: 'inv1',
            amount_paid: 0,
            total_amount: 100,
            currency: 'KES',
            student_id: 's1',
            status: 'pending',
          }),
          updateMany: jest.fn().mockResolvedValue({ count: 0 }), // race-cancelled
        },
      };
      (mockPrismaService as any).$transaction = jest.fn((cb: Function) =>
        cb(withPaymentLock(tx)),
      );

      await expect(
        service.recordPayment('t1', 'user-1', {
          amount: '50.00',
          invoice_id: 'inv1',
          payment_method: 'cash',
          student_id: 's1',
          payment_date: '2024-01-01',
        }),
      ).rejects.toThrow('exceeds outstanding balance');

      // Only the zero-row increment ran; no status recompute may follow it.
      const statusWrite = tx.invoices.updateMany.mock.calls.find(
        (c: [{ data?: { status?: unknown } }]) =>
          c[0].data?.status !== undefined,
      );
      expect(statusWrite).toBeUndefined();
    });

    // =======================================================================
    // R20-01 regression: DTO <-> service contract drift over the real HTTP path
    // =======================================================================

    // The bug was masked because the unit specs above hand-build the service
    // arg. On the live route the body first passes the global ValidationPipe
    // (whitelist + forbidNonWhitelisted), so this test reproduces the body the
    // service ACTUALLY receives and feeds THAT to recordPayment.
    const pipe = new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    });
    const meta: ArgumentMetadata = {
      type: 'body',
      metatype: RecordPaymentDto,
      data: '',
    };

    it('RecordPaymentDto keeps student_id, payment_date and transaction_reference through the whitelist pipe', async () => {
      const body = await pipe.transform(
        {
          // R122: money crosses JSON as an exact decimal STRING (@IsExactMoney).
          amount: '500.00',
          payment_method: 'cash',
          student_id: '11111111-2222-4333-8444-555555555555',
          payment_date: '2026-04-01',
          transaction_reference: 'TX-1',
          // An undeclared field MUST be rejected (forbidNonWhitelisted) — proves
          // the pipe is active so the survivors above are meaningful.
        },
        meta,
      );
      expect(body).toMatchObject({
        student_id: '11111111-2222-4333-8444-555555555555',
        payment_date: '2026-04-01',
        transaction_reference: 'TX-1',
      });
    });

    it('RecordPaymentDto rejects an undeclared field (forbidNonWhitelisted)', async () => {
      await expect(
        pipe.transform(
          {
            amount: '500.00',
            payment_method: 'cash',
            student_id: '11111111-2222-4333-8444-555555555555',
            payment_reference: 'legacy-name', // old/undeclared name -> 400
          },
          meta,
        ),
      ).rejects.toThrow();
    });

    it('records a payment from the whitelisted DTO body (student_id + payment_date survive -> NOT-NULL columns set)', async () => {
      const validated: RecordPaymentDto = await pipe.transform(
        {
          amount: '500.00',
          payment_method: 'cash',
          student_id: '11111111-2222-4333-8444-555555555555',
          payment_date: '2026-04-01',
          transaction_reference: 'TX-2',
        },
        meta,
      );

      const created = jest.fn().mockResolvedValue({ id: 'pay-dto' });
      const mockTx = {
        payments: { create: created, findFirst: jest.fn() },
        invoices: { findFirst: jest.fn(), updateMany: jest.fn() },
      };
      (mockPrismaService as any).$transaction = jest.fn((cb: Function) =>
        cb(withPaymentLock(mockTx)),
      );

      await service.recordPayment('t1', 'user-1', validated);

      const arg = created.mock.calls[0][0].data;
      // NOT-NULL columns the old DTO starved: both must be set, not undefined.
      expect(arg.student_id).toBe('11111111-2222-4333-8444-555555555555');
      expect(arg.payment_date).toBeInstanceOf(Date);
      expect(Number.isNaN(arg.payment_date.getTime())).toBe(false);
      // Idempotency reference must be persisted from transaction_reference.
      expect(arg.payment_reference).toBe('TX-2');
    });

    it('reads the idempotency reference from transaction_reference (dedup now fires)', async () => {
      const mockTx = {
        payments: {
          create: jest.fn(),
          findFirst: jest.fn().mockResolvedValue({ id: 'existing' }),
        },
        invoices: { findFirst: jest.fn(), updateMany: jest.fn() },
      };
      (mockPrismaService as any).$transaction = jest.fn((cb: Function) =>
        cb(withPaymentLock(mockTx)),
      );

      await expect(
        service.recordPayment('t1', 'user-1', {
          amount: '500.00',
          payment_method: 'cash',
          student_id: 's1',
          transaction_reference: 'DUP-1',
        }),
      ).rejects.toThrow(/Duplicate payment/);

      expect(mockTx.payments.findFirst).toHaveBeenCalledWith({
        where: { payment_reference: 'DUP-1', tenant_id: 't1' },
        select: { id: true },
      });
      expect(mockTx.payments.create).not.toHaveBeenCalled();
    });

    it('defaults payment_date to the tenant-local calendar date when the DTO omits it', async () => {
      // Africa/Nairobi (UTC+3): derive the tenant's day first, then normalize it
      // to the UTC-midnight Date Prisma requires for an @db.Date write.
      mockPrismaService.tenants.findUnique.mockResolvedValue({
        timezone: 'Africa/Nairobi',
        currency: 'KES',
      });
      const created = jest.fn().mockResolvedValue({ id: 'pay-now' });
      const mockTx = {
        payments: { create: created, findFirst: jest.fn() },
        invoices: { findFirst: jest.fn(), updateMany: jest.fn() },
      };
      (mockPrismaService as any).$transaction = jest.fn((cb: Function) =>
        cb(withPaymentLock(mockTx)),
      );

      await service.recordPayment('t1', 'user-1', {
        amount: '500.00',
        payment_method: 'cash',
        student_id: 's1',
      });

      const arg = created.mock.calls[0][0].data;
      const expected = new Intl.DateTimeFormat('en-CA', {
        timeZone: 'Africa/Nairobi',
      }).format(new Date());
      expect(arg.payment_date).toEqual(new Date(`${expected}T00:00:00.000Z`));
      expect(mockPrismaService.tenants.findUnique).toHaveBeenCalledWith({
        where: { id: 't1' },
        select: { timezone: true },
      });
    });

    it('derives student_id FROM the tenant-scoped invoice, ignoring a forged body student_id (anti-IDOR)', async () => {
      const created = jest.fn().mockResolvedValue({ id: 'pay-idor' });
      const mockTx = {
        payments: { create: created, findFirst: jest.fn() },
        invoices: {
          // 1st read: overpayment guard + student derivation; 2nd: post-increment
          // status recompute.
          findFirst: jest
            .fn()
            .mockResolvedValueOnce({
              amount_paid: 0,
              total_amount: 1000,
              currency: 'KES',
              student_id: 'invoice-student',
            })
            .mockResolvedValueOnce({
              amount_paid: 500,
              total_amount: 1000,
              students: { organization_id: 'school-1' },
            }),
          updateMany: jest.fn().mockResolvedValue({ count: 1 }),
        },
      };
      (mockPrismaService as any).$transaction = jest.fn((cb: Function) =>
        cb(withPaymentLock(mockTx)),
      );

      await service.recordPayment('t1', 'user-1', {
        amount: '500.00',
        payment_method: 'cash',
        invoice_id: 'inv-1',
        student_id: 'attacker-supplied-other-student',
      });

      // The persisted FK is the invoice's student, NOT the forged body value.
      expect(created.mock.calls[0][0].data.student_id).toBe('invoice-student');
      // The invoice read scopes by tenant_id and excludes soft-deleted rows.
      expect(mockTx.invoices.findFirst).toHaveBeenNthCalledWith(1, {
        where: expect.objectContaining({
          id: 'inv-1',
          tenant_id: 't1',
          deleted_at: null,
        }),
        select: {
          amount_paid: true,
          total_amount: true,
          student_id: true,
          status: true,
          currency: true,
          organization_id: true,
          students: { select: { organization_id: true } },
        },
      });
    });

    it.each(['cancelled', 'void', 'refunded'])(
      'refuses to record a payment against a %s (written-off) invoice — no resurrection',
      async (status) => {
        const created = jest.fn();
        const mockTx = {
          payments: { create: created, findFirst: jest.fn() },
          invoices: {
            findFirst: jest.fn().mockResolvedValue({
              amount_paid: 0,
              total_amount: 1000,
              currency: 'KES',
              student_id: 'stu-1',
              status,
            }),
            updateMany: jest.fn(),
          },
        };
        (mockPrismaService as any).$transaction = jest.fn((cb: Function) =>
          cb(withPaymentLock(mockTx)),
        );
        await expect(
          service.recordPayment('t1', 'user-1', {
            amount: '1000.00',
            payment_method: 'cash',
            invoice_id: 'inv-1',
          }),
        ).rejects.toThrow(BadRequestException);
        // no payment row is created and the invoice is not credited
        expect(created).not.toHaveBeenCalled();
        expect(mockTx.invoices.updateMany).not.toHaveBeenCalled();
      },
    );

    it('rejects an invoice-less payment with no student_id (NOT-NULL FK fail-closed)', async () => {
      const mockTx = {
        payments: { create: jest.fn(), findFirst: jest.fn() },
        invoices: { findFirst: jest.fn(), updateMany: jest.fn() },
      };
      (mockPrismaService as any).$transaction = jest.fn((cb: Function) =>
        cb(withPaymentLock(mockTx)),
      );

      await expect(
        service.recordPayment('t1', 'user-1', {
          amount: '500.00',
          payment_method: 'cash',
        }),
      ).rejects.toThrow(/student_id is required/);
      expect(mockTx.payments.create).not.toHaveBeenCalled();
    });

    it('tenant-validates a DTO student_id for an invoice-less payment (404 for a foreign/missing id)', async () => {
      const mockTx = {
        payments: { create: jest.fn(), findFirst: jest.fn() },
        invoices: { findFirst: jest.fn(), updateMany: jest.fn() },
      };
      (mockPrismaService as any).$transaction = jest.fn((cb: Function) =>
        cb(withPaymentLock(mockTx)),
      );
      // assertStudentInTenant -> students.findFirst returns null = not in tenant.
      mockPrismaService.students.findFirst.mockResolvedValue(null);

      await expect(
        service.recordPayment('t1', 'user-1', {
          amount: '500.00',
          payment_method: 'cash',
          student_id: 'foreign-student',
        }),
      ).rejects.toThrow(/not found/);
      expect(mockPrismaService.students.findFirst).toHaveBeenCalledWith({
        where: { id: 'foreign-student', tenant_id: 't1', deleted_at: null },
        select: { id: true, organization_id: true },
      });
      expect(mockTx.payments.create).not.toHaveBeenCalled();
    });

    // R72-14: a CASH payment carries no transaction_reference, so the OLD dedup
    // (guarded by `if (ref)`) was skipped entirely and the create + invoice
    // increment ran on every submit -> a double-click double-credited the student.
    // The unconditional natural-key guard must now return the EXISTING payment and
    // NOT credit the invoice a second time.
    it('returns the existing payment (no create, no second increment) on a cash double-submit', async () => {
      const existingPayment = { id: 'pay-existing', amount: 500 };
      const mockTx = {
        payments: {
          create: jest.fn(),
          // 1st findFirst: natural-key dedup hit. 2nd: re-read of the existing row.
          findFirst: jest
            .fn()
            .mockResolvedValueOnce({ id: 'pay-existing' })
            .mockResolvedValueOnce(existingPayment),
        },
        invoices: {
          findFirst: jest.fn().mockResolvedValue({
            amount_paid: 0,
            total_amount: 1000,
            currency: 'KES',
            student_id: 'stu-1',
          }),
          updateMany: jest.fn(),
        },
      };
      (mockPrismaService as any).$transaction = jest.fn((cb: Function) =>
        cb(withPaymentLock(mockTx)),
      );

      const result = await service.recordPayment('t1', 'user-1', {
        amount: '500.00',
        payment_method: 'cash',
        invoice_id: 'inv-1',
        payment_date: '2026-04-01',
      });

      // Same payment returned idempotently; no fresh create.
      expect(result).toEqual(existingPayment);
      expect(mockTx.payments.create).not.toHaveBeenCalled();
      // CRITICAL: the invoice was NOT credited (no increment) on the replay.
      expect(mockTx.invoices.updateMany).not.toHaveBeenCalled();
      // The natural-key lookup is tenant-scoped and keyless (payment_reference null).
      const where = mockTx.payments.findFirst.mock.calls[0][0].where;
      expect(where).toMatchObject({
        tenant_id: 't1',
        student_id: 'stu-1',
        payment_method: 'cash',
        status: 'completed',
        payment_reference: null,
        invoice_id: 'inv-1',
      });
    });

    it('serializes concurrent keyless cash submissions on their natural key', async () => {
      const shared = {
        amountPaid: 0,
        payments: [] as Array<Record<string, unknown>>,
      };
      let lockHeld = false;
      const waiters: Array<() => void> = [];

      function makeTx() {
        let release: (() => void) | undefined;
        return {
          ...emptyObligationHeadroomTables(),
          $queryRaw: jest.fn().mockImplementation((query) =>
            query.strings.join(' ').includes('locked_invoice AS MATERIALIZED')
              ? [{ invoices: 1n }]
              : [
                  {
                    poisoned_invoice_relation: false,
                    poisoned_payment_relation: false,
                  },
                ],
          ),
          $executeRaw: jest.fn(
            () =>
              new Promise<number>((resolve) => {
                const acquire = () => {
                  lockHeld = true;
                  release = () => {
                    lockHeld = false;
                    waiters.shift()?.();
                  };
                  resolve(1);
                };
                if (lockHeld) waiters.push(acquire);
                else acquire();
              }),
          ),
          payments: {
            findFirst: jest.fn(
              async ({ where }: { where: Record<string, unknown> }) => {
                if (where.id) {
                  return shared.payments.find((row) => row.id === where.id);
                }
                const row = shared.payments[0];
                return row ? { id: row.id } : null;
              },
            ),
            create: jest.fn(
              async ({ data }: { data: Record<string, unknown> }) => {
                const row = {
                  ...data,
                  id: `pay-${shared.payments.length + 1}`,
                };
                shared.payments.push(row);
                return row;
              },
            ),
          },
          invoices: {
            findFirst: jest.fn(async () => ({
              id: 'inv-1',
              amount_paid: shared.amountPaid,
              total_amount: 100,
              student_id: 'stu-1',
              status: 'pending',
              currency: 'KES',
              students: { organization_id: 'school-1' },
            })),
            updateMany: jest.fn(
              async ({
                where,
                data,
              }: {
                where: { amount_paid?: { lte: number } };
                data: { amount_paid?: { increment: number } };
              }) => {
                if (
                  where.amount_paid?.lte !== undefined &&
                  shared.amountPaid > where.amount_paid.lte
                ) {
                  return { count: 0 };
                }
                if (data.amount_paid?.increment !== undefined) {
                  shared.amountPaid += Number(data.amount_paid.increment);
                }
                return { count: 1 };
              },
            ),
          },
          students: mockPrismaService.students,
          release: () => release?.(),
        };
      }

      (mockPrismaService as any).$transaction = jest.fn(
        async (callback: Function) => {
          const tx = makeTx();
          try {
            return await callback(tx);
          } finally {
            tx.release();
          }
        },
      );
      const request = {
        amount: '40.00',
        payment_method: 'cash',
        invoice_id: 'inv-1',
        payment_date: '2026-04-01',
      };

      const [first, second] = await Promise.all([
        service.recordPayment('t1', 'user-1', request),
        service.recordPayment('t1', 'user-1', request),
      ]);

      expect(shared.payments).toHaveLength(1);
      expect(shared.amountPaid).toBe(40);
      expect(second.id).toBe(first.id);
    });

    // R72-14: a genuinely NEW cash payment (no natural-key match) still creates
    // and credits — the guard must not block legitimate distinct payments.
    it('creates and credits a cash payment when no natural-key duplicate exists', async () => {
      const created = jest
        .fn()
        .mockResolvedValue({ id: 'pay-new', amount: 500 });
      const mockTx = {
        payments: {
          create: created,
          findFirst: jest.fn().mockResolvedValue(null), // no duplicate
        },
        invoices: {
          findFirst: jest
            .fn()
            .mockResolvedValueOnce({
              amount_paid: 0,
              total_amount: 1000,
              currency: 'KES',
              student_id: 'stu-1',
            })
            .mockResolvedValueOnce({
              amount_paid: 500,
              total_amount: 1000,
              students: { organization_id: 'school-1' },
            }),
          updateMany: jest.fn().mockResolvedValue({ count: 1 }),
        },
      };
      (mockPrismaService as any).$transaction = jest.fn((cb: Function) =>
        cb(withPaymentLock(mockTx)),
      );

      await service.recordPayment('t1', 'user-1', {
        amount: '500.00',
        payment_method: 'cash',
        invoice_id: 'inv-1',
        payment_date: '2026-04-01',
      });

      expect(created).toHaveBeenCalled();
      // The invoice IS credited exactly once for a legitimate new payment, via
      // the overpayment-guarded increment (lte: total - amount = 1000 - 500).
      expect(mockTx.invoices.updateMany).toHaveBeenNthCalledWith(1, {
        where: expect.objectContaining({
          id: 'inv-1',
          tenant_id: 't1',
          status: { notIn: ['cancelled', 'void', 'refunded'] },
          amount_paid: { lte: new Prisma.Decimal('500.00') },
        }),
        data: { amount_paid: { increment: new Prisma.Decimal('500.00') } },
      });
    });

    // LOW (TOCTOU): overpayment is enforced on the WRITE. If a concurrent
    // payment consumed the balance between the start-of-tx read and the
    // increment, the guarded `amount_paid: { lte: total - amount }` write
    // matches 0 rows -> the payment would overpay -> reject (rolls back create).
    it('rejects an overpayment when the guarded increment matches 0 rows', async () => {
      const mockTx = {
        payments: {
          create: jest.fn().mockResolvedValue({ id: 'pay-over', amount: 600 }),
          findFirst: jest.fn().mockResolvedValue(null),
        },
        invoices: {
          findFirst: jest.fn().mockResolvedValueOnce({
            id: 'inv-1',
            amount_paid: 500,
            total_amount: 1000,
            currency: 'KES',
            student_id: 'stu-1',
          }),
          // The race-safe write claims 0 rows: another payment already paid it.
          updateMany: jest.fn().mockResolvedValue({ count: 0 }),
        },
      };
      (mockPrismaService as any).$transaction = jest.fn((cb: Function) =>
        cb(withPaymentLock(mockTx)),
      );

      await expect(
        service.recordPayment('t1', 'user-1', {
          amount: '600.00', // 500 already paid + 600 > 1000 total -> overpay
          payment_method: 'cash',
          invoice_id: 'inv-1',
          payment_date: '2026-04-01',
        }),
      ).rejects.toThrow(/exceeds outstanding balance/);

      // The guarded increment was attempted with the lte bound; the status
      // recompute never ran (the throw rolled the tx back).
      expect(mockTx.invoices.updateMany).toHaveBeenCalledTimes(1);
      expect(mockTx.invoices.updateMany).toHaveBeenCalledWith({
        where: expect.objectContaining({
          id: 'inv-1',
          tenant_id: 't1',
          status: { notIn: ['cancelled', 'void', 'refunded'] },
          amount_paid: { lte: new Prisma.Decimal('400.00') },
        }),
        data: { amount_paid: { increment: new Prisma.Decimal('600.00') } },
      });
    });
  });

  describe('findAllPayments', () => {
    it('should return payments for a tenant', async () => {
      const payments = [{ id: 'pay-1' }];
      mockPrismaService.payments.findMany.mockResolvedValue(payments);
      mockPrismaService.payments.count.mockResolvedValue(1);

      const result = await service.findAllPayments('t1', {});

      expect(result).toEqual({
        data: payments,
        meta: {
          total: 1,
          limit: 100,
          hasMore: false,
          nextCursor: null,
          generation: 'd41d8cd98f00b204e9800998ecf8427e',
        },
      });
      // PII clamp: the payer student is projected via STUDENT_IDENTITY_SELECT,
      // never the full row (national_id / date_of_birth / guardian_*).
      expect(mockPrismaService.payments.findMany).toHaveBeenCalledWith({
        where: expect.objectContaining({ tenant_id: 't1', deleted_at: null }),
        take: 101,
        orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
        include: {
          students: { select: STUDENT_IDENTITY_SELECT },
          invoices: true,
        },
      });
    });

    it('never selects banned student PII columns in the payments list', async () => {
      mockPrismaService.payments.findMany.mockResolvedValue([]);

      await service.findAllPayments('t1', {});

      const args = mockPrismaService.payments.findMany.mock.calls[0][0];
      const studentSelect = args.include.students.select;
      expect(studentSelect.national_id).toBeUndefined();
      expect(studentSelect.date_of_birth).toBeUndefined();
      expect(
        Object.keys(studentSelect).some((k: string) =>
          k.startsWith('guardian_'),
        ),
      ).toBe(false);
    });

    it('should filter by studentId', async () => {
      mockPrismaService.payments.findMany.mockResolvedValue([]);

      await service.findAllPayments('t1', { studentId: 'stu-1' });

      expect(mockPrismaService.payments.findMany).toHaveBeenCalledWith({
        where: expect.objectContaining({
          tenant_id: 't1',
          deleted_at: null,
          student_id: 'stu-1',
        }),
        take: 101,
        orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
        include: expect.any(Object),
      });
    });
  });

  describe('getReceipt', () => {
    it('should find a payment by id and tenant', async () => {
      const receipt = { id: 'pay-1' };
      mockPrismaService.payments.findFirst.mockResolvedValue(receipt);

      const result = await service.getReceipt('t1', 'pay-1');

      expect(result).toEqual(receipt);
      expect(mockPrismaService.payments.findFirst).toHaveBeenCalledWith({
        where: expect.objectContaining({ id: 'pay-1', tenant_id: 't1' }),
        include: {
          // PII clamp: the receipt projects only the student's name, never
          // date_of_birth / national_id / guardian_* / address.
          students: {
            select: {
              id: true,
              first_name: true,
              last_name: true,
              profiles: { select: { full_name: true } },
            },
          },
          invoices: true,
        },
      });
    });

    it('staff (no parent scope) skips the child filter', async () => {
      const receipt = { id: 'pay-1', student_id: 'other-stu' };
      mockPrismaService.payments.findFirst.mockResolvedValue(receipt);

      const result = await service.getReceipt('t1', 'pay-1');

      expect(result).toEqual(receipt);
      expect(
        mockPrismaService.student_guardians.findMany,
      ).not.toHaveBeenCalled();
    });

    it('parent reading own child receipt is allowed', async () => {
      const receipt = { id: 'pay-1', student_id: 'my-child' };
      mockPrismaService.payments.findFirst.mockResolvedValue(receipt);
      mockPrismaService.student_guardians.findMany.mockResolvedValue([
        { student_id: 'my-child' },
      ]);

      const result = await service.getReceipt('t1', 'pay-1', 'parent-user');

      expect(result).toEqual(receipt);
      expect(mockPrismaService.student_guardians.findMany).toHaveBeenCalledWith(
        {
          where: {
            tenant_id: 't1',
            guardians: { user_id: 'parent-user', tenant_id: 't1' },
          },
          select: { id: true, student_id: true },
          orderBy: { id: 'asc' },
          take: 100,
        },
      );
    });

    it('parent reading ANOTHER family receipt returns null (IDOR closed)', async () => {
      const receipt = { id: 'pay-1', student_id: 'not-my-child' };
      mockPrismaService.payments.findFirst.mockResolvedValue(receipt);
      mockPrismaService.student_guardians.findMany.mockResolvedValue([
        { student_id: 'my-child' },
      ]);

      const result = await service.getReceipt('t1', 'pay-1', 'parent-user');

      expect(result).toBeNull();
    });

    it('parent scope: missing payment returns null without an existence oracle', async () => {
      mockPrismaService.payments.findFirst.mockResolvedValue(null);

      const result = await service.getReceipt('t1', 'pay-x', 'parent-user');

      expect(result).toBeNull();
      // Family authority is resolved before the exact-id relation preflight,
      // so a foreign/missing id follows the same no-oracle path.
      expect(mockPrismaService.student_guardians.findMany).toHaveBeenCalled();
    });

    it('parent scope: payment with null student_id returns null', async () => {
      mockPrismaService.payments.findFirst.mockResolvedValue({
        id: 'pay-1',
        student_id: null,
      });
      mockPrismaService.student_guardians.findMany.mockResolvedValue([
        { student_id: 'my-child' },
      ]);

      const result = await service.getReceipt('t1', 'pay-1', 'parent-user');

      expect(result).toBeNull();
    });
  });

  // ===========================================================================
  // STATS
  // ===========================================================================

  describe('getFeeStats', () => {
    it('returns the canonical fixed-2, real-invoice snapshot contract', async () => {
      mockPrismaService.$queryRaw.mockResolvedValue([
        {
          total_invoiced: new Prisma.Decimal('100000.00'),
          total_collected: new Prisma.Decimal('60000.00'),
          total_invoices: 10,
          paid_count: 5,
          pending_count: 3,
          overdue_count: 2,
        },
      ]);

      const result = await service.getFeeStats('t1');

      expect(result).toEqual({
        currency: 'KES',
        totalInvoiced: '100000.00',
        totalCollected: '60000.00',
        totalPending: '40000.00',
        totalInvoices: 10,
        paidCount: 5,
        pendingCount: 3,
        overdueCount: 2,
      });
      expect(mockPrismaService.$queryRaw).toHaveBeenCalledTimes(2);
      const sql = (
        mockPrismaService.$queryRaw.mock.calls.at(-1)![0] as {
          strings: string[];
        }
      ).strings.join('?');
      expect(sql).toContain('COUNT(*) FILTER');
      expect(sql).toContain('i.status IN');
      expect(sql).toContain('i.deleted_at IS NULL');
      expect(mockPrismaService.invoices.aggregate).not.toHaveBeenCalled();
      expect(mockPrismaService.invoices.groupBy).not.toHaveBeenCalled();
    });

    it('binds a foreign tenant currency into that same snapshot', async () => {
      mockPrismaService.tenants.findUnique.mockResolvedValue({
        timezone: 'Africa/Lagos',
        currency: 'NGN',
      });
      mockPrismaService.$queryRaw.mockResolvedValue([]);

      const result = await service.getFeeStats('t1');

      expect(result.currency).toBe('NGN');
      const query = mockPrismaService.$queryRaw.mock.calls[0][0] as {
        strings: string[];
        values: unknown[];
      };
      expect(query.values).toContain('NGN');
      expect(query.strings.join('?')).not.toContain('i.currency IS NULL');
    });

    it('subtracts exact Decimal values without leaking float tails', async () => {
      mockPrismaService.$queryRaw.mockResolvedValue([
        {
          total_invoiced: new Prisma.Decimal('0.30'),
          total_collected: new Prisma.Decimal('0.20'),
          total_invoices: 1,
          paid_count: 0,
          pending_count: 1,
          overdue_count: 0,
        },
      ]);

      const result = await service.getFeeStats('t1');

      expect(result.totalPending).toBe('0.10');
      expect(result.totalInvoiced).toBe('0.30');
    });

    it('returns canonical zero strings when the snapshot is empty', async () => {
      mockPrismaService.$queryRaw.mockResolvedValue([]);

      const result = await service.getFeeStats('t1');

      expect(result).toEqual({
        currency: 'NGN',
        totalInvoiced: '0.00',
        totalCollected: '0.00',
        totalPending: '0.00',
        totalInvoices: 0,
        paidCount: 0,
        pendingCount: 0,
        overdueCount: 0,
      });
    });

    it('binds organization scope into the same authoritative statement', async () => {
      mockPrismaService.$queryRaw.mockResolvedValue([]);
      await service.getFeeStats('t1', {
        tenantWide: false,
        organizationIds: ['00000000-0000-4000-8000-000000000002'],
      });
      const query = mockPrismaService.$queryRaw.mock.calls[0][0] as {
        strings: string[];
        values: unknown[];
      };
      expect(query.strings.join('?')).toContain('i.organization_id');
      expect(query.values).toContain('t1');
    });
  });
});
