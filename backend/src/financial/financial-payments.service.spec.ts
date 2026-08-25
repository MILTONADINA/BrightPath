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

function withPaymentLock<T extends object>(
  tx: T,
): T & { $executeRaw: jest.Mock } {
  if (!('$executeRaw' in tx)) {
    Object.assign(tx, { $executeRaw: jest.fn().mockResolvedValue(1) });
  }
  return tx as T & { $executeRaw: jest.Mock };
}

describe('FinancialPaymentsService', () => {
  let service: FinancialPaymentsService;

  const mockPrismaService = {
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

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        FinancialPaymentsService,
        { provide: PrismaService, useValue: mockPrismaService },
      ],
    }).compile();

    service = module.get<FinancialPaymentsService>(FinancialPaymentsService);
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
          amount: 120000,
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
      const invoice = { id: 'inv-1', amount_paid: 0, total_amount: 50000 };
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
            .mockResolvedValueOnce({ amount_paid: 50000, total_amount: 50000 }),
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
        where: {
          id: 'inv-1',
          tenant_id: 't1',
          status: { notIn: ['cancelled', 'void', 'refunded'] },
          amount_paid: { lte: new Prisma.Decimal('0.00') },
        },
        data: { amount_paid: { increment: new Prisma.Decimal('50000.00') } },
      });
      // The status is recomputed from the fresh post-increment read.
      expect(mockTx.invoices.updateMany).toHaveBeenNthCalledWith(2, {
        where: { id: 'inv-1', tenant_id: 't1' },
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
            .mockResolvedValueOnce({ amount_paid: 25, total_amount: 100 }),
          updateMany: jest.fn().mockResolvedValue({ count: 1 }),
        },
      };
      (mockPrismaService as any).$transaction = jest.fn((cb: Function) =>
        cb(withPaymentLock(mockTx)),
      );

      await service.recordPayment('t1', 'user-1', {
        invoice_id: 'inv-usd',
        amount: 25,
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
        amount: 25,
        payment_method: 'cash',
        payment_date: '2026-04-01',
      });

      expect(create.mock.calls[0][0].data.currency).toBe('GHS');
    });

    it('should set invoice status to partial when not fully paid', async () => {
      const paymentResult = { id: 'pay-3', amount: 10000 };
      const invoice = { id: 'inv-1', amount_paid: 0, total_amount: 50000 };
      const mockTx = {
        payments: {
          create: jest.fn().mockResolvedValue(paymentResult),
          findFirst: jest.fn().mockResolvedValue(null),
        },
        invoices: {
          findFirst: jest
            .fn()
            .mockResolvedValueOnce(invoice)
            .mockResolvedValueOnce({ amount_paid: 10000, total_amount: 50000 }),
          updateMany: jest.fn().mockResolvedValue({ count: 1 }),
        },
      };
      (mockPrismaService as any).$transaction = jest.fn((cb: Function) =>
        cb(withPaymentLock(mockTx)),
      );

      await service.recordPayment('t1', 'user-1', {
        student_id: 'stu-1',
        amount: 10000,
        payment_method: 'cash',
        payment_date: '2026-04-01',
        invoice_id: 'inv-1',
      });

      expect(mockTx.invoices.updateMany).toHaveBeenNthCalledWith(2, {
        where: { id: 'inv-1', tenant_id: 't1' },
        data: expect.objectContaining({ status: 'partial' }),
      });
    });

    // R10-09 regression: status must follow the POST-increment amount_paid, not
    // the stale start-of-tx snapshot. This models a concurrent payment that
    // committed between the start read and the re-read: the start read shows
    // amount_paid=60 (this payment alone over a 100 total), but the fresh read
    // shows 120 (both payments landed) -> status must be 'paid', not 'partial'.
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
            })
            // Post-increment re-read: the concurrent payment has now landed too,
            // so the true amount_paid is 120 -> fully paid.
            .mockResolvedValueOnce({ amount_paid: 120, total_amount: 100 }),
          updateMany: jest.fn().mockResolvedValue({ count: 1 }),
        },
      };
      (mockPrismaService as any).$transaction = jest.fn((cb: Function) =>
        cb(withPaymentLock(mockTx)),
      );

      await service.recordPayment('t1', 'user-1', {
        student_id: 'stu-1',
        amount: 60,
        payment_method: 'mpesa',
        payment_date: '2026-04-01',
        invoice_id: 'inv-1',
      });

      // Status derived from the fresh 120/100 -> 'paid'. A stale computation
      // from 60/100 would have wrongly stamped 'partial'.
      expect(mockTx.invoices.updateMany).toHaveBeenNthCalledWith(2, {
        where: { id: 'inv-1', tenant_id: 't1' },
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
          amount: 10000,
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
        where: {
          id: 'inv-1',
          tenant_id: 't1',
          status: { notIn: ['cancelled', 'void', 'refunded'] },
          amount_paid: { lte: new Prisma.Decimal('0.00') },
        },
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
          amount: 50,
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
          amount: 50,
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
      const validated = (await pipe.transform(
        {
          amount: '500.00',
          payment_method: 'cash',
          student_id: '11111111-2222-4333-8444-555555555555',
          payment_date: '2026-04-01',
          transaction_reference: 'TX-2',
        },
        meta,
      )) as Record<string, unknown>;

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
          amount: 500,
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
        amount: 500,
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
              student_id: 'invoice-student',
            })
            .mockResolvedValueOnce({ amount_paid: 500, total_amount: 1000 }),
          updateMany: jest.fn().mockResolvedValue({ count: 1 }),
        },
      };
      (mockPrismaService as any).$transaction = jest.fn((cb: Function) =>
        cb(withPaymentLock(mockTx)),
      );

      await service.recordPayment('t1', 'user-1', {
        amount: 500,
        payment_method: 'cash',
        invoice_id: 'inv-1',
        student_id: 'attacker-supplied-other-student',
      });

      // The persisted FK is the invoice's student, NOT the forged body value.
      expect(created.mock.calls[0][0].data.student_id).toBe('invoice-student');
      // The invoice read scopes by tenant_id and excludes soft-deleted rows.
      expect(mockTx.invoices.findFirst).toHaveBeenNthCalledWith(1, {
        where: { id: 'inv-1', tenant_id: 't1', deleted_at: null },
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
            amount: 1000,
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
          amount: 500,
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
          amount: 500,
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
            student_id: 'stu-1',
          }),
          updateMany: jest.fn(),
        },
      };
      (mockPrismaService as any).$transaction = jest.fn((cb: Function) =>
        cb(withPaymentLock(mockTx)),
      );

      const result = await service.recordPayment('t1', 'user-1', {
        amount: 500,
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
              student_id: 'stu-1',
            })
            .mockResolvedValueOnce({ amount_paid: 500, total_amount: 1000 }),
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
        where: {
          id: 'inv-1',
          tenant_id: 't1',
          status: { notIn: ['cancelled', 'void', 'refunded'] },
          amount_paid: { lte: new Prisma.Decimal('500.00') },
        },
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
        where: {
          id: 'inv-1',
          tenant_id: 't1',
          status: { notIn: ['cancelled', 'void', 'refunded'] },
          amount_paid: { lte: new Prisma.Decimal('400.00') },
        },
        data: { amount_paid: { increment: new Prisma.Decimal('600.00') } },
      });
    });
  });

  describe('findAllPayments', () => {
    it('should return payments for a tenant', async () => {
      const payments = [{ id: 'pay-1' }];
      mockPrismaService.payments.findMany.mockResolvedValue(payments);

      const result = await service.findAllPayments('t1', {});

      expect(result).toEqual(payments);
      // PII clamp: the payer student is projected via STUDENT_IDENTITY_SELECT,
      // never the full row (national_id / date_of_birth / guardian_*).
      expect(mockPrismaService.payments.findMany).toHaveBeenCalledWith({
        where: { tenant_id: 't1', deleted_at: null },
        take: 100,
        orderBy: { payment_date: 'desc' },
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
        where: { tenant_id: 't1', deleted_at: null, student_id: 'stu-1' },
        take: 100,
        orderBy: { payment_date: 'desc' },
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
        where: { id: 'pay-1', tenant_id: 't1' },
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
      // Short-circuits before the child lookup when no payment row exists.
      expect(
        mockPrismaService.student_guardians.findMany,
      ).not.toHaveBeenCalled();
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
    it('should return aggregated fee statistics using canonical statuses', async () => {
      mockPrismaService.invoices.aggregate
        .mockResolvedValueOnce({ _sum: { total_amount: 100000 } })
        .mockResolvedValueOnce({ _sum: { amount_paid: 60000 } });
      mockPrismaService.invoices.groupBy.mockResolvedValue([
        { status: 'paid', _count: { id: 5 } },
        { status: 'pending', _count: { id: 3 } },
        { status: 'overdue', _count: { id: 2 } },
      ]);

      const result = await service.getFeeStats('t1');

      expect(result).toEqual({
        // The unit these sums are IN: the bursar dashboard used to guess KES
        // for every school on the continent.
        currency: 'KES',
        totalInvoiced: 100000,
        totalCollected: 60000,
        totalPending: 40000,
        totalInvoices: 10,
        paidCount: 5,
        pendingCount: 3,
        overdueCount: 2,
      });
    });

    // Finding [6] regression: totalInvoiced/totalCollected must aggregate ONLY
    // real obligations — the canonical real-invoice set (outstanding + paid).
    // draft (not yet issued), refunded and cancelled are excluded so a refunded
    // invoice (keeps total_amount, amount_paid=0) or a draft can't inflate totals.
    it('should aggregate only real obligations (outstanding + paid), excluding draft/refunded/cancelled', async () => {
      mockPrismaService.invoices.aggregate.mockResolvedValue({
        _sum: { total_amount: 0 },
      });
      mockPrismaService.payments.aggregate.mockResolvedValue({
        _sum: { amount: 0 },
      });
      mockPrismaService.invoices.groupBy.mockResolvedValue([]);

      await service.getFeeStats('t1');

      const realStatuses = ['pending', 'partial', 'overdue', 'paid'];
      expect(mockPrismaService.invoices.aggregate).toHaveBeenCalledWith({
        where: {
          tenant_id: 't1',
          status: { in: realStatuses },
          deleted_at: null,
          OR: [
            { currency: { equals: 'KES', mode: 'insensitive' } },
            { currency: null },
          ],
        },
        _sum: { total_amount: true },
      });
      expect(mockPrismaService.invoices.aggregate).toHaveBeenCalledWith({
        where: {
          tenant_id: 't1',
          status: { in: realStatuses },
          deleted_at: null,
          OR: [
            { currency: { equals: 'KES', mode: 'insensitive' } },
            { currency: null },
          ],
        },
        _sum: { amount_paid: true },
      });
      // The filter must exclude the non-obligation statuses entirely.
      const passedStatuses =
        mockPrismaService.invoices.aggregate.mock.calls[0][0].where.status.in;
      expect(passedStatuses).not.toContain('refunded');
      expect(passedStatuses).not.toContain('draft');
      expect(passedStatuses).not.toContain('cancelled');
    });

    it('never mixes a foreign currency into the tenant scalar totals', async () => {
      mockPrismaService.tenants.findUnique.mockResolvedValue({
        timezone: 'Africa/Lagos',
        currency: 'NGN',
      });
      mockPrismaService.invoices.aggregate.mockResolvedValue({
        _sum: { total_amount: 0, amount_paid: 0 },
      });
      mockPrismaService.invoices.groupBy.mockResolvedValue([]);

      await service.getFeeStats('t1');

      for (const call of mockPrismaService.invoices.aggregate.mock.calls) {
        expect(call[0].where).toMatchObject({
          tenant_id: 't1',
          currency: { equals: 'NGN', mode: 'insensitive' },
        });
        expect(call[0].where).not.toHaveProperty('OR');
      }
      expect(mockPrismaService.invoices.groupBy).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            currency: { equals: 'NGN', mode: 'insensitive' },
          }),
        }),
      );
    });

    it('subtracts exact Decimal aggregates without leaking float tails', async () => {
      mockPrismaService.invoices.aggregate
        .mockResolvedValueOnce({
          _sum: { total_amount: new Prisma.Decimal('0.30') },
        })
        .mockResolvedValueOnce({
          _sum: { amount_paid: new Prisma.Decimal('0.20') },
        });
      mockPrismaService.invoices.groupBy.mockResolvedValue([]);

      const result = await service.getFeeStats('t1');

      expect(result.totalPending).toBe(0.1);
    });

    // R10-04 regression: pendingCount must sum BOTH 'pending' and 'partial'
    // (the outstanding-but-not-overdue states) — a single .find() would miss
    // one group, and the old legacy spellings made it structurally always 0.
    it('should sum pending and partial invoices into pendingCount', async () => {
      mockPrismaService.invoices.aggregate.mockResolvedValue({
        _sum: { total_amount: 100000 },
      });
      mockPrismaService.payments.aggregate.mockResolvedValue({
        _sum: { amount: 0 },
      });
      mockPrismaService.invoices.groupBy.mockResolvedValue([
        { status: 'pending', _count: { id: 4 } },
        { status: 'partial', _count: { id: 3 } },
        { status: 'paid', _count: { id: 2 } },
        { status: 'overdue', _count: { id: 1 } },
        { status: 'draft', _count: { id: 9 } },
      ]);

      const result = await service.getFeeStats('t1');

      // pending(4) + partial(3) = 7; draft is NOT outstanding so excluded.
      expect(result.pendingCount).toBe(7);
      expect(result.paidCount).toBe(2);
      expect(result.overdueCount).toBe(1);
      expect(result.totalInvoices).toBe(19);
    });

    // R10-04 regression: the now-impossible legacy spellings must contribute 0
    // (they can never be persisted under the invoices_status_check constraint).
    it('should not count legacy issued/partially_paid spellings as pending', async () => {
      mockPrismaService.invoices.aggregate.mockResolvedValue({
        _sum: { total_amount: 5000 },
      });
      mockPrismaService.payments.aggregate.mockResolvedValue({
        _sum: { amount: 0 },
      });
      mockPrismaService.invoices.groupBy.mockResolvedValue([
        { status: 'issued', _count: { id: 3 } },
        { status: 'partially_paid', _count: { id: 2 } },
      ]);

      const result = await service.getFeeStats('t1');

      expect(result.pendingCount).toBe(0);
    });

    it('should handle zero totals', async () => {
      mockPrismaService.invoices.aggregate.mockResolvedValue({
        _sum: { total_amount: null },
      });
      mockPrismaService.payments.aggregate.mockResolvedValue({
        _sum: { amount: null },
      });
      mockPrismaService.invoices.groupBy.mockResolvedValue([]);

      const result = await service.getFeeStats('t1');

      expect(result).toEqual({
        currency: 'NGN',
        totalInvoiced: 0,
        totalCollected: 0,
        totalPending: 0,
        totalInvoices: 0,
        paidCount: 0,
        pendingCount: 0,
        overdueCount: 0,
      });
    });

    it('should clamp totalPending to zero when collected exceeds invoiced', async () => {
      mockPrismaService.invoices.aggregate
        .mockResolvedValueOnce({ _sum: { total_amount: 50000 } })
        .mockResolvedValueOnce({ _sum: { amount_paid: 60000 } });
      mockPrismaService.invoices.groupBy.mockResolvedValue([]);

      const result = await service.getFeeStats('t1');

      expect(result.totalPending).toBe(0);
    });

    it('should count partial invoices toward pendingCount and tolerate null status', async () => {
      mockPrismaService.invoices.aggregate.mockResolvedValue({
        _sum: { total_amount: 1000 },
      });
      mockPrismaService.payments.aggregate.mockResolvedValue({
        _sum: { amount: 500 },
      });
      mockPrismaService.invoices.groupBy.mockResolvedValue([
        { status: null, _count: { id: 5 } },
        { status: 'paid', _count: { id: 10 } },
        { status: 'partial', _count: { id: 3 } },
      ]);

      const result = await service.getFeeStats('t1');

      expect(result.paidCount).toBe(10);
      expect(result.pendingCount).toBe(3);
      // null status is tolerated (not outstanding) and still counted in total.
      expect(result.totalInvoices).toBe(18);
    });
  });
});
