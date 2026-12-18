import { ledgerHeadroomMocks } from './ledger-obligation.spec-helper';
import { Test, TestingModule } from '@nestjs/testing';
import {
  ForbiddenException,
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PaymentsWriteService } from './payments-write.service';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';

jest.mock('./finance-exact-relation-guard.helper', () => ({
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

describe('PaymentsWriteService', () => {
  let service: PaymentsWriteService;
  const auditLog = jest.fn();
  const userId = 'user-1';
  const tenantId = 'tenant-1';

  const mockPrisma = {
    ...ledgerHeadroomMocks({}),
    profiles: { findUnique: jest.fn() },
    // reconcile() stamps payment_date via resolveTenantLocalDate, which reads
    // organizations/tenants.timezone. Default to a real IANA tz.
    tenants: { findUnique: jest.fn() },
    // R17-01: create() asserts the client-supplied student_id belongs to the
    // caller's tenant before the write (assertStudentInTenant). Default to
    // "found"; individual tests return null to exercise the cross-tenant reject.
    students: { findFirst: jest.fn() },
    payments: {
      findFirst: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
    invoices: {
      findFirst: jest.fn(),
      update: jest.fn(),
      // creditInvoice now does an atomic {increment} via updateMany then a
      // status updateMany from the post-increment re-read (R10-09 sibling).
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
    idempotency_keys: {
      create: jest.fn().mockResolvedValue({}),
      deleteMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
    audit_logs: { create: jest.fn().mockResolvedValue({}) },
    $queryRaw: jest.fn().mockResolvedValue([{ pg_advisory_xact_lock: null }]),
    $transaction: jest.fn((callback: any) => callback(mockPrisma)),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        PaymentsWriteService,
        { provide: PrismaService, useValue: mockPrisma },
        {
          provide: AuditService,
          useValue: { log: auditLog, logAwait: auditLog },
        },
      ],
    }).compile();
    service = module.get<PaymentsWriteService>(PaymentsWriteService);
    jest.clearAllMocks();
    mockPrisma.$transaction.mockImplementation((cb: any) => cb(mockPrisma));
    mockPrisma.$queryRaw.mockResolvedValue([{ pg_advisory_xact_lock: null }]);
    // R17-01: the student-tenant membership check passes by default; the
    // cross-tenant-reject test overrides this to null.
    mockPrisma.students.findFirst.mockResolvedValue({ id: 'student-1' });
    // R9-08: reconcile claims the pending→completed transition with a
    // status-guarded updateMany; default to a winning claim (count: 1).
    mockPrisma.payments.updateMany.mockResolvedValue({ count: 1 });
    // creditInvoice's atomic {increment} updateMany — default to a claimed row.
    mockPrisma.invoices.updateMany.mockResolvedValue({ count: 1 });
    // Tenant timezone lookup for resolveTenantLocalDate (EAT, UTC+3); FR-009:
    // the configured currency is the only unit an unlinked payment may take.
    mockPrisma.tenants.findUnique.mockResolvedValue({
      timezone: 'Africa/Nairobi',
      currency: 'KES',
    });
  });

  // ===== create =====
  describe('create', () => {
    it('throws ForbiddenException when user has no tenant', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue({ tenant_id: null });
      await expect(service.create(userId, {} as any)).rejects.toThrow(
        ForbiddenException,
      );
    });

    it('rejects a payment_reference replay with different terms', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue({ tenant_id: tenantId });
      mockPrisma.payments.findFirst.mockResolvedValue({ id: 'existing' });
      await expect(
        service.create(userId, { payment_reference: 'REF-001' } as any),
      ).rejects.toThrow(ConflictException);
    });

    it('succeeds with unique reference and logs audit', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue({ tenant_id: tenantId });
      mockPrisma.payments.findFirst.mockResolvedValue(null);
      mockPrisma.payments.create.mockResolvedValue({
        id: 'p1',
        tenant_id: tenantId,
      });
      const result = await service.create(userId, {
        payment_reference: 'REF-002',
        amount: 5000,
      } as any);
      expect(result.tenant_id).toBe(tenantId);
      expect(mockPrisma.payments.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ tenant_id: tenantId }),
        }),
      );
      expect(mockPrisma.audit_logs.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          action: 'CREATE',
          resource_type: 'Payment',
        }),
      });
      // No invoice_id ⇒ no invoice credit.
      expect(mockPrisma.invoices.updateMany).not.toHaveBeenCalled();
    });

    it('emits one CREATE audit effect across an exact stable-reference replay', async () => {
      const paymentDate = new Date('2026-08-25T00:00:00.000Z');
      const stored = {
        id: 'payment-stable',
        tenant_id: tenantId,
        invoice_id: null,
        student_id: 'student-1',
        organization_id: null,
        amount: new Prisma.Decimal('50.00'),
        currency: 'KES',
        payment_method: 'cash',
        payment_reference: 'REF-STABLE',
        payment_date: paymentDate,
        status: 'completed',
        phone_number: '+254700000001',
        notes: 'Front office',
        deleted_at: null,
      };
      const request = {
        student_id: 'student-1',
        amount: '50.00',
        payment_method: 'cash',
        payment_reference: 'REF-STABLE',
        payment_date: paymentDate,
        status: 'completed',
        phone_number: '+254700000001',
        notes: 'Front office',
      } as Prisma.paymentsUncheckedCreateInput;
      mockPrisma.profiles.findUnique.mockResolvedValue({ tenant_id: tenantId });
      mockPrisma.students.findFirst.mockResolvedValue({
        id: 'student-1',
        organization_id: null,
      });
      mockPrisma.payments.findFirst
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce(stored)
        .mockResolvedValueOnce(stored);
      mockPrisma.payments.create.mockResolvedValue(stored);

      await expect(service.create(userId, { ...request })).resolves.toBe(
        stored,
      );
      await expect(service.create(userId, { ...request })).resolves.toBe(
        stored,
      );

      expect(mockPrisma.payments.create).toHaveBeenCalledTimes(1);
      expect(mockPrisma.audit_logs.create).toHaveBeenCalledTimes(1);
      expect(mockPrisma.audit_logs.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          action: 'CREATE',
          resource_id: 'payment-stable',
        }),
      });
    });

    it('serializes the tenant/reference duplicate decision before reading or inserting', async () => {
      const events: string[] = [];
      mockPrisma.profiles.findUnique.mockResolvedValue({ tenant_id: tenantId });
      mockPrisma.$queryRaw.mockImplementation(async () => {
        events.push('advisory-lock');
        return [{ pg_advisory_xact_lock: null }];
      });
      mockPrisma.payments.findFirst.mockImplementation(async () => {
        events.push('duplicate-read');
        return null;
      });
      mockPrisma.payments.create.mockImplementation(async ({ data }: any) => {
        events.push('insert');
        return { id: 'p-locked', ...data };
      });

      await service.create(userId, {
        student_id: 'student-1',
        payment_reference: 'REF-LOCKED',
        amount: 5000,
      } as any);

      expect(events).toEqual(['advisory-lock', 'duplicate-read', 'insert']);
      expect(mockPrisma.$queryRaw).toHaveBeenCalledTimes(1);
    });

    // ---- R120-27 (INV-TIME-001): payment_date must not be in the future ----
    describe('payment_date bound (R120-27)', () => {
      const okCreate = () => {
        mockPrisma.profiles.findUnique.mockResolvedValue({
          tenant_id: tenantId,
        });
        mockPrisma.payments.findFirst.mockResolvedValue(null);
        mockPrisma.payments.create.mockResolvedValue({
          id: 'p1',
          tenant_id: tenantId,
        });
      };

      afterEach(() => jest.useRealTimers());

      it('REGRESSION: rejects a payment dated after the tenant calendar day', async () => {
        // CreatePaymentDto.payment_date is only @IsNotEmpty() @IsDateString(),
        // so a mistyped year sailed through into the @db.Date analytics.
        jest
          .useFakeTimers()
          .setSystemTime(new Date('2026-08-15T09:00:00.000Z'));
        okCreate();

        await expect(
          service.create(userId, {
            amount: 120000,
            payment_date: '2027-08-15',
          } as any),
        ).rejects.toThrow(/payment_date 2027-08-15 is in the future/);
        expect(mockPrisma.payments.create).not.toHaveBeenCalled();
      });

      it('REGRESSION: accepts the TENANT local today even when UTC is still yesterday', async () => {
        // 22:00 UTC on 20 Sep is already 01:00 on 21 Sep in Nairobi (UTC+3). A
        // UTC-today bound would 400 the bursar's genuine same-day receipt —
        // exactly the false reject that dropped attendance marks (R113-37).
        // This case also proves the guard CAN see the date at all, so the
        // rejection above is not passing for want of a mechanism.
        jest
          .useFakeTimers()
          .setSystemTime(new Date('2026-09-20T22:00:00.000Z'));
        okCreate();

        await service.create(userId, {
          amount: 5000,
          payment_date: '2026-09-21',
        } as any);

        expect(mockPrisma.payments.create).toHaveBeenCalledWith(
          expect.objectContaining({
            data: expect.objectContaining({
              payment_date: new Date('2026-09-21T00:00:00.000Z'),
            }),
          }),
        );
      });

      it('compares the exact UTC day Prisma will persist for a zoned ISO input', async () => {
        jest
          .useFakeTimers()
          .setSystemTime(new Date('2026-08-22T09:00:00.000Z'));
        okCreate();

        await expect(
          service.create(userId, {
            amount: 5000,
            // Prisma stores this instant in a DATE column as 2026-08-23.
            payment_date: '2026-08-22T23:59:59-12:00',
          } as any),
        ).rejects.toThrow(/payment_date 2026-08-23 is in the future/);
        expect(mockPrisma.payments.create).not.toHaveBeenCalled();
      });

      it('rejects an offset-less datetime instead of using the server timezone', async () => {
        okCreate();

        await expect(
          service.create(userId, {
            amount: 5000,
            payment_date: '2026-08-22T23:59:59',
          } as any),
        ).rejects.toThrow(/timezone-qualified ISO date/);
        expect(mockPrisma.payments.create).not.toHaveBeenCalled();
      });

      it('rejects an impossible calendar prefix instead of rolling it forward', async () => {
        okCreate();

        await expect(
          service.create(userId, {
            amount: 5000,
            payment_date: '2026-02-31T00:00:00Z',
          } as any),
        ).rejects.toThrow(/valid calendar date/);
        expect(mockPrisma.payments.create).not.toHaveBeenCalled();
      });

      it('has NO lower bound — a back-dated historical receipt still records', async () => {
        jest
          .useFakeTimers()
          .setSystemTime(new Date('2026-08-15T09:00:00.000Z'));
        okCreate();

        await service.create(userId, {
          amount: 5000,
          payment_date: '2019-03-04',
        } as any);

        expect(mockPrisma.payments.create).toHaveBeenCalled();
      });

      it('bounds a Date instance the same way it bounds a string', async () => {
        jest
          .useFakeTimers()
          .setSystemTime(new Date('2026-08-15T09:00:00.000Z'));
        okCreate();

        await expect(
          service.create(userId, {
            amount: 1,
            payment_date: new Date('2026-08-17T00:00:00.000Z'),
          } as any),
        ).rejects.toThrow(BadRequestException);
        expect(mockPrisma.payments.create).not.toHaveBeenCalled();
      });
    });

    it('credits the invoice when a completed payment targets an invoice_id', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue({ tenant_id: tenantId });
      // Outstanding-balance precheck (deleted_at: null filter).
      mockPrisma.invoices.findFirst.mockResolvedValueOnce({
        id: 'inv-1',
        currency: 'KES',
        amount_paid: 0,
        students: { organization_id: 'school-1' },
        total_amount: 10000,
        deleted_at: null,
      });
      mockPrisma.payments.findFirst.mockResolvedValue(null);
      mockPrisma.payments.create.mockResolvedValue({
        id: 'p1',
        tenant_id: tenantId,
        amount: 4000,
        status: 'completed',
      });
      // creditInvoice's POST-increment re-read (0 + 4000 = 4000 of 10000 → partial).
      mockPrisma.invoices.findFirst.mockResolvedValueOnce({
        amount_paid: 4000,
        students: { organization_id: 'school-1' },
        total_amount: 10000,
      });
      mockPrisma.invoices.updateMany.mockResolvedValue({ count: 1 });

      await service.create(userId, {
        invoice_id: 'inv-1',
        amount: 4000,
        payment_method: 'cash',
        status: 'completed',
      } as any);

      // Atomic increment without a status. R122: the credit is a
      // Prisma.Decimal, never a JS float (INV-MONEY).
      expect(mockPrisma.invoices.updateMany).toHaveBeenCalledWith({
        where: {
          id: 'inv-1',
          tenant_id: tenantId,
          deleted_at: null,
          status: { notIn: ['cancelled', 'void', 'refunded'] },
        },
        data: { amount_paid: { increment: new Prisma.Decimal(4000) } },
      });
      // ...then status from the post-increment re-read (partial).
      expect(mockPrisma.invoices.updateMany).toHaveBeenCalledWith({
        where: { id: 'inv-1', tenant_id: tenantId, deleted_at: null },
        data: expect.objectContaining({ status: 'partial' }),
      });
      expect(mockPrisma.idempotency_keys.create).toHaveBeenCalledTimes(1);
      expect(mockPrisma.idempotency_keys.deleteMany).toHaveBeenCalledTimes(1);
    });

    it('refuses completed manual credit while a gateway attempt owns the invoice arbiter', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue({ tenant_id: tenantId });
      mockPrisma.idempotency_keys.create.mockRejectedValueOnce({
        code: 'P2002',
      });

      await expect(
        service.create(userId, {
          student_id: 'student-1',
          invoice_id: 'inv-live-gateway',
          amount: '100.00',
          payment_method: 'cash',
          status: 'completed',
        } as any),
      ).rejects.toThrow(/live gateway payment attempt/i);
      expect(mockPrisma.invoices.findFirst).not.toHaveBeenCalled();
      expect(mockPrisma.payments.create).not.toHaveBeenCalled();
      expect(mockPrisma.invoices.updateMany).not.toHaveBeenCalled();
    });

    it('rejects when the invoice becomes terminal before a completed payment can credit it', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue({ tenant_id: tenantId });
      mockPrisma.invoices.findFirst.mockResolvedValueOnce({
        id: 'inv-1',
        currency: 'KES',
        student_id: 'student-1',
        amount_paid: 0,
        students: { organization_id: 'school-1' },
        total_amount: 1000,
        status: 'pending',
      });
      mockPrisma.payments.create.mockResolvedValue({
        id: 'p1',
        amount: 500,
        status: 'completed',
      });
      // A concurrent cancellation wins after the payable pre-check. The
      // terminal-status CAS in creditInvoice therefore claims zero rows.
      mockPrisma.invoices.updateMany.mockResolvedValueOnce({ count: 0 });

      await expect(
        service.create(userId, {
          student_id: 'student-1',
          invoice_id: 'inv-1',
          amount: 500,
          payment_method: 'cash',
          status: 'completed',
        } as any),
      ).rejects.toThrow(/terminal|credit/i);
      expect(mockPrisma.audit_logs.create).not.toHaveBeenCalled();
    });

    it('inherits an NGN invoice currency instead of the payments KES default', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue({ tenant_id: tenantId });
      mockPrisma.invoices.findFirst.mockResolvedValueOnce({
        id: 'inv-ngn',
        student_id: 'student-1',
        amount_paid: 0,
        students: { organization_id: 'school-1' },
        total_amount: 5000,
        currency: 'NGN',
      });
      mockPrisma.payments.create.mockResolvedValue({
        id: 'p-ngn',
        amount: 1000,
        status: 'pending',
      });

      await service.create(userId, {
        student_id: 'student-1',
        invoice_id: 'inv-ngn',
        amount: 1000,
        currency: 'USD',
        payment_method: 'cash',
        status: 'pending',
      } as any);

      expect(mockPrisma.payments.create.mock.calls[0][0].data).toMatchObject({
        invoice_id: 'inv-ngn',
        tenant_id: tenantId,
        currency: 'NGN',
      });
    });

    it('uses tenant currency for an unlinked manual payment', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue({ tenant_id: tenantId });
      mockPrisma.tenants.findUnique.mockResolvedValue({ currency: 'GHS' });
      mockPrisma.payments.create.mockResolvedValue({
        id: 'p-ghs',
        status: 'pending',
      });

      await service.create(userId, {
        student_id: 'student-1',
        amount: 1000,
        payment_method: 'cash',
        status: 'pending',
      } as any);

      expect(mockPrisma.payments.create.mock.calls[0][0].data.currency).toBe(
        'GHS',
      );
    });

    // R44: the pre-check reads amount_paid BEFORE the increment, so two
    // concurrent payments both pass it and both credit (TOCTOU). The atomic
    // post-increment backstop re-reads and rolls the losing tx back if a
    // positive credit pushed paid past a positive total.
    it('rolls back on concurrent over-collection (post-increment paid exceeds total)', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue({ tenant_id: tenantId });
      // pre-check: outstanding 1000, our 800 passes.
      mockPrisma.invoices.findFirst.mockResolvedValueOnce({
        id: 'inv-1',
        currency: 'KES',
        amount_paid: 0,
        students: { organization_id: 'school-1' },
        total_amount: 1000,
        deleted_at: null,
      });
      mockPrisma.payments.findFirst.mockResolvedValue(null);
      mockPrisma.payments.create.mockResolvedValue({
        id: 'p1',
        tenant_id: tenantId,
        amount: 800,
        status: 'completed',
      });
      // creditInvoice post-increment status re-read + the backstop re-read both
      // see 1600 — a concurrent payment already settled the invoice past total.
      mockPrisma.invoices.findFirst.mockResolvedValue({
        amount_paid: 1600,
        students: { organization_id: 'school-1' },
        total_amount: 1000,
      });

      await expect(
        service.create(userId, {
          invoice_id: 'inv-1',
          amount: 800,
          payment_method: 'cash',
          status: 'completed',
        } as any),
      ).rejects.toThrow(/over-cred|over-collect/i);
    });

    it('does NOT credit the invoice for a non-completed payment', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue({ tenant_id: tenantId });
      mockPrisma.invoices.findFirst.mockResolvedValueOnce({
        id: 'inv-1',
        currency: 'KES',
        amount_paid: 0,
        students: { organization_id: 'school-1' },
        total_amount: 10000,
        deleted_at: null,
      });
      mockPrisma.payments.findFirst.mockResolvedValue(null);
      mockPrisma.payments.create.mockResolvedValue({
        id: 'p1',
        tenant_id: tenantId,
        amount: 4000,
        status: 'pending',
      });

      await service.create(userId, {
        invoice_id: 'inv-1',
        amount: 4000,
        payment_method: 'cash',
        status: 'pending',
      } as any);

      expect(mockPrisma.invoices.updateMany).not.toHaveBeenCalled();
    });

    it('rejects overpayment when amount exceeds outstanding balance', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue({ tenant_id: tenantId });
      mockPrisma.invoices.findFirst.mockResolvedValue({
        id: 'inv-1',
        currency: 'KES',
        amount_paid: 8000,
        students: { organization_id: 'school-1' },
        total_amount: 10000,
        deleted_at: null,
      });
      await expect(
        service.create(userId, { invoice_id: 'inv-1', amount: 5000 } as any),
      ).rejects.toThrow('exceeds outstanding balance');
    });

    it('rejects duplicate receipt_number', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue({ tenant_id: tenantId });
      mockPrisma.payments.findFirst.mockResolvedValueOnce({
        id: 'existing-receipt',
      });
      await expect(
        service.create(userId, {
          receipt_number: 'DUP-001',
          amount: 1000,
        } as any),
      ).rejects.toThrow('Duplicate receipt');
    });

    it('throws NotFoundException when invoice not found', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue({ tenant_id: tenantId });
      mockPrisma.invoices.findFirst.mockResolvedValue(null);
      await expect(
        service.create(userId, { invoice_id: 'bad-inv', amount: 1000 } as any),
      ).rejects.toThrow('Invoice not found');
    });

    it('handles null amount_paid/total_amount fallbacks (?? 0 arms): a zero payment is written in the caller tenant with the invoice currency', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue({ tenant_id: tenantId });
      mockPrisma.invoices.findFirst.mockResolvedValue({
        id: 'inv1',
        currency: 'KES',
        amount_paid: null,
        students: { organization_id: 'school-1' },
        total_amount: null,
        deleted_at: null,
      });
      mockPrisma.payments.findFirst.mockResolvedValue(null);
      mockPrisma.payments.create.mockResolvedValue({ id: 'p1' });
      const result = await service.create(userId, {
        invoice_id: 'inv1',
        amount: 0,
        payment_method: 'cash',
      } as any);
      expect(result).toBeDefined();
      // null invoice amounts read as zero: a zero payment passes the
      // overpayment guard and is written in the caller's tenant with the
      // invoice's recorded currency.
      expect(mockPrisma.payments.create).toHaveBeenCalledTimes(1);
      expect(mockPrisma.payments.create.mock.calls[0][0].data).toMatchObject({
        tenant_id: tenantId,
        invoice_id: 'inv1',
        amount: 0,
        currency: 'KES',
        payment_method: 'cash',
      });
    });

    it('throws on duplicate payment_reference after passing receipt check', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue({ tenant_id: tenantId });
      mockPrisma.invoices.findFirst.mockResolvedValue(null);
      mockPrisma.payments.findFirst
        .mockResolvedValueOnce(null) // receipt check
        .mockResolvedValueOnce({ id: 'dup' }); // payment_reference check
      await expect(
        service.create(userId, {
          payment_reference: 'REF1',
          receipt_number: 'R002',
          amount: 50,
          payment_method: 'cash',
        } as any),
      ).rejects.toThrow(BadRequestException);
    });

    // R17-01: the client-supplied student_id must be validated as belonging to
    // the caller's tenant BEFORE the write. A FINANCE/ADMIN in tenant A posting
    // tenant B's student_id (the Prisma DB role bypasses RLS) must 404, not
    // persist a row that later leaks B's PII through the payments→students join.
    it('rejects a cross-tenant student_id with NotFoundException (no write)', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue({ tenant_id: tenantId });
      mockPrisma.students.findFirst.mockResolvedValue(null);
      await expect(
        service.create(userId, {
          student_id: 'foreign-student',
          amount: 1000,
          payment_method: 'cash',
        } as any),
      ).rejects.toThrow(NotFoundException);
      expect(mockPrisma.students.findFirst).toHaveBeenCalledWith({
        where: expect.objectContaining({
          id: 'foreign-student',
          tenant_id: tenantId,
          deleted_at: null,
        }),
        select: { id: true, organization_id: true },
      });
      expect(mockPrisma.payments.create).not.toHaveBeenCalled();
    });

    // R17-01: when an invoice is linked, the payment's student_id must match the
    // invoice's student_id, or a mismatched pair pollutes the ledger.
    it('rejects when student_id does not match the linked invoice student', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue({ tenant_id: tenantId });
      mockPrisma.students.findFirst.mockResolvedValue({ id: 'student-A' });
      mockPrisma.invoices.findFirst.mockResolvedValue({
        id: 'inv-1',
        currency: 'KES',
        student_id: 'student-B',
        amount_paid: 0,
        students: { organization_id: 'school-1' },
        total_amount: 10000,
        deleted_at: null,
      });
      await expect(
        service.create(userId, {
          student_id: 'student-A',
          invoice_id: 'inv-1',
          amount: 1000,
          payment_method: 'cash',
        } as any),
      ).rejects.toThrow('does not match the invoice student');
      expect(mockPrisma.payments.create).not.toHaveBeenCalled();
    });
  });

  // ===== reconcile =====
  describe('reconcile', () => {
    it('throws ForbiddenException when user has no tenant', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue({ tenant_id: null });
      await expect(service.reconcile(userId, 'p1', 'REC')).rejects.toThrow(
        'User does not have a tenant assigned',
      );
    });

    it('rejects an empty receipt before reading or mutating a payment', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue({ tenant_id: tenantId });

      await expect(
        service.reconcile(userId, 'p1', '   '),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(mockPrisma.payments.findFirst).not.toHaveBeenCalled();
      expect(mockPrisma.payments.updateMany).not.toHaveBeenCalled();
    });

    it('throws NotFoundException for missing payment', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue({ tenant_id: tenantId });
      mockPrisma.payments.findFirst.mockResolvedValue(null);
      await expect(
        service.reconcile(userId, 'nonexistent', 'REC-001'),
      ).rejects.toThrow(NotFoundException);
    });

    it('returns idempotent response for already-completed payment', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue({ tenant_id: tenantId });
      mockPrisma.payments.findFirst.mockResolvedValue({
        id: 'p1',
        status: 'completed',
        invoices: {},
      });
      const result = await service.reconcile(userId, 'p1', 'REC-001');
      expect(result).toEqual({
        success: true,
        message: 'Payment already reconciled',
      });
      expect(mockPrisma.payments.update).not.toHaveBeenCalled();
    });

    it('rejects a completed payment replay carrying a different durable receipt', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue({ tenant_id: tenantId });
      mockPrisma.payments.findFirst.mockResolvedValue({
        id: 'p1',
        status: 'completed',
        receipt_number: 'ORIGINAL-RECEIPT',
        invoices: {},
      });

      await expect(
        service.reconcile(userId, 'p1', 'OTHER-RECEIPT'),
      ).rejects.toThrow('different receipt');
      expect(mockPrisma.payments.updateMany).not.toHaveBeenCalled();
    });

    it('rejects a fully refunded payment instead of reconciling its returned cash again', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue({ tenant_id: tenantId });
      mockPrisma.payments.findFirst.mockResolvedValue({
        id: 'p1',
        status: 'refunded',
        amount: 5000,
        invoices: { id: 'inv-1', amount_paid: 0, total_amount: 5000 },
      });

      await expect(
        service.reconcile(userId, 'p1', 'REC-REFUNDED'),
      ).rejects.toThrow(/refunded.*reconcil/i);
      expect(mockPrisma.payments.updateMany).not.toHaveBeenCalled();
      expect(mockPrisma.invoices.updateMany).not.toHaveBeenCalled();
      expect(mockPrisma.audit_logs.create).not.toHaveBeenCalled();
    });

    it('throws BadRequestException for payment without invoice', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue({ tenant_id: tenantId });
      mockPrisma.payments.findFirst.mockResolvedValue({
        id: 'p1',
        status: 'pending',
        invoices: null,
      });
      await expect(service.reconcile(userId, 'p1', 'REC-001')).rejects.toThrow(
        BadRequestException,
      );
    });

    it('rejects a duplicate durable receipt before claiming a pending payment', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue({ tenant_id: tenantId });
      mockPrisma.payments.findFirst
        .mockResolvedValueOnce({
          id: 'p1',
          status: 'pending',
          amount: 500,
          receipt_number: 'OLD-RECEIPT',
          payment_reference: 'provider-reference',
          payment_method: 'stripe',
          invoices: { id: 'inv-1' },
        })
        .mockResolvedValueOnce({ id: 'p2' });

      await expect(
        service.reconcile(userId, 'p1', 'NEW-RECEIPT'),
      ).rejects.toThrow('already assigned to another payment');
      expect(mockPrisma.payments.updateMany).not.toHaveBeenCalled();
      expect(mockPrisma.$queryRaw).toHaveBeenCalled();
    });

    it('returns an idempotent result when a lost claim was completed with the same legacy identity', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue({ tenant_id: tenantId });
      mockPrisma.payments.findFirst
        .mockResolvedValueOnce({
          id: 'p1',
          status: 'pending',
          amount: 500,
          payment_reference: 'provider-reference',
          invoices: { id: 'inv-1' },
        })
        .mockResolvedValueOnce({
          status: 'completed',
        });
      mockPrisma.payments.updateMany.mockResolvedValueOnce({ count: 0 });

      await expect(
        service.reconcile(userId, 'p1', 'NEW-RECEIPT'),
      ).resolves.toEqual({
        success: true,
        message: 'Payment already reconciled',
      });
      expect(mockPrisma.invoices.updateMany).not.toHaveBeenCalled();
      expect(mockPrisma.audit_logs.create).not.toHaveBeenCalled();
    });

    it('reports a lost claim when the payment changed to a different receipt', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue({ tenant_id: tenantId });
      mockPrisma.payments.findFirst
        .mockResolvedValueOnce({
          id: 'p1',
          status: 'pending',
          amount: 500,
          payment_reference: 'provider-reference',
          invoices: { id: 'inv-1' },
        })
        .mockResolvedValueOnce({
          status: 'pending',
          receipt_number: 'OTHER-RECEIPT',
          payment_reference: 'provider-reference',
        });
      mockPrisma.payments.updateMany.mockResolvedValueOnce({ count: 0 });

      await expect(
        service.reconcile(userId, 'p1', 'NEW-RECEIPT'),
      ).rejects.toThrow('changed while reconciling');
      expect(mockPrisma.invoices.updateMany).not.toHaveBeenCalled();
      expect(mockPrisma.audit_logs.create).not.toHaveBeenCalled();
    });

    it('sets invoice to partial when not fully paid', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue({ tenant_id: tenantId });
      mockPrisma.payments.findFirst.mockResolvedValue({
        id: 'p1',
        status: 'pending',
        amount: 5000,
        invoices: { id: 'inv-1', amount_paid: 0, total_amount: 10000 },
      });
      // creditInvoice re-reads the POST-increment total: 0 + 5000 = 5000/10000.
      mockPrisma.invoices.findFirst.mockResolvedValue({
        amount_paid: 5000,
        students: { organization_id: 'school-1' },
        total_amount: 10000,
      });
      mockPrisma.payments.update.mockResolvedValue({});
      const result = await service.reconcile(userId, 'p1', 'REC-001');
      expect(result).toEqual({ success: true });
      // R9-08: the pending→completed transition is claimed via a status-guarded
      // updateMany compare-and-set, not a plain update.
      expect(mockPrisma.payments.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ status: 'pending' }),
          data: expect.objectContaining({ status: 'completed' }),
        }),
      );
      // payment_date is @db.Date: stamp a Prisma-safe UTC-midnight Date whose
      // calendar component came from the tenant-local day.
      const claimData = mockPrisma.payments.updateMany.mock.calls[0][0].data;
      expect(claimData.payment_date).toBeInstanceOf(Date);
      expect(claimData.payment_date.toISOString()).toMatch(
        /^\d{4}-\d{2}-\d{2}T00:00:00\.000Z$/,
      );
      // Atomic increment, then status from the post-increment re-read (partial).
      expect(mockPrisma.invoices.updateMany).toHaveBeenCalledWith({
        where: {
          id: 'inv-1',
          tenant_id: tenantId,
          deleted_at: null,
          status: { notIn: ['cancelled', 'void', 'refunded'] },
        },
        data: { amount_paid: { increment: new Prisma.Decimal(5000) } },
      });
      expect(mockPrisma.invoices.updateMany).toHaveBeenCalledWith({
        where: { id: 'inv-1', tenant_id: tenantId, deleted_at: null },
        data: expect.objectContaining({ status: 'partial' }),
      });
    });

    it('R-M2: settles an M-Pesa payment whose webhook callback was refused (still pending, minted MPE receipt)', async () => {
      // State the mpesa-webhook leaves after a permanent 403: the row is
      // untouched (status pending, receipt_number = the MPE receipt minted at
      // initiation, reference = the CheckoutRequestID). A finance user's
      // reconcile settles it.
      // These four fields (status, payment_method, payment_reference, receipt_number) are the projection that
      // supabase/functions/mpesa-webhook/authenticity_test.ts pins as
      // REFUSED_CALLBACK_ROW_PROJECTION after the 403 ("R-M2" assertions in
      // the contradiction test); change one and the other must change.
      mockPrisma.profiles.findUnique.mockResolvedValue({ tenant_id: tenantId });
      mockPrisma.payments.findFirst.mockResolvedValueOnce({
        id: 'p1',
        status: 'pending',
        payment_method: 'mpesa',
        payment_reference: 'ws_CO_REFUSED_CALLBACK',
        receipt_number: 'MPE-MKX7Q9Z0-4F2A9C1B7D3E',
        amount: 10000,
        invoices: { id: 'inv-1', amount_paid: 0, total_amount: 10000 },
      });
      // No other payment already owns the receipt.
      mockPrisma.payments.findFirst.mockResolvedValue(null);
      mockPrisma.invoices.findFirst.mockResolvedValue({
        amount_paid: 10000,
        students: { organization_id: 'school-1' },
        total_amount: 10000,
      });
      const result = await service.reconcile(userId, 'p1', 'TGP7ABC123');
      expect(result).toEqual({ success: true });
      // The payment is read with its id AND the actor's tenant: dropping the
      // tenant predicate would let another tenant's finance user settle it.
      expect(mockPrisma.payments.findFirst.mock.calls[0][0].where).toEqual(
        expect.objectContaining({ id: 'p1', tenant_id: tenantId }),
      );
      // The receipt-collision check is tenant-scoped and excludes this row.
      expect(mockPrisma.payments.findFirst.mock.calls[1][0].where).toEqual(
        expect.objectContaining({
          tenant_id: tenantId,
          receipt_number: 'TGP7ABC123',
          id: { not: 'p1' },
        }),
      );
      // The asserted path settles through the claim, never a bare update.
      expect(mockPrisma.payments.update).not.toHaveBeenCalled();
      expect(mockPrisma.payments.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            id: 'p1',
            tenant_id: tenantId,
            status: 'pending',
          }),
          data: expect.objectContaining({ status: 'completed' }),
        }),
      );
      expect(mockPrisma.invoices.updateMany).toHaveBeenCalledWith({
        where: { id: 'inv-1', tenant_id: tenantId, deleted_at: null },
        data: expect.objectContaining({ status: 'paid' }),
      });
    });

    it('sets invoice to paid when fully paid and logs audit', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue({ tenant_id: tenantId });
      mockPrisma.payments.findFirst.mockResolvedValue({
        id: 'p1',
        status: 'pending',
        amount: 10000,
        invoices: { id: 'inv-1', amount_paid: 0, total_amount: 10000 },
      });
      // creditInvoice re-reads the POST-increment total: 0 + 10000 = 10000/10000.
      mockPrisma.invoices.findFirst.mockResolvedValue({
        amount_paid: 10000,
        students: { organization_id: 'school-1' },
        total_amount: 10000,
      });
      mockPrisma.payments.update.mockResolvedValue({});
      const result = await service.reconcile(userId, 'p1', 'REC-001');
      expect(result).toEqual({ success: true });
      expect(mockPrisma.invoices.updateMany).toHaveBeenCalledWith({
        where: {
          id: 'inv-1',
          tenant_id: tenantId,
          deleted_at: null,
          status: { notIn: ['cancelled', 'void', 'refunded'] },
        },
        data: { amount_paid: { increment: new Prisma.Decimal(10000) } },
      });
      expect(mockPrisma.invoices.updateMany).toHaveBeenCalledWith({
        where: { id: 'inv-1', tenant_id: tenantId, deleted_at: null },
        data: expect.objectContaining({ status: 'paid' }),
      });
      expect(mockPrisma.audit_logs.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          action: 'UPDATE',
          resource_type: 'Payment',
        }),
      });
    });

    it('rejects when a pending payment targets an invoice that became terminal', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue({ tenant_id: tenantId });
      mockPrisma.payments.findFirst.mockResolvedValue({
        id: 'p1',
        status: 'pending',
        amount: 500,
        invoices: {
          id: 'inv-1',
          status: 'cancelled',
          amount_paid: 0,
          total_amount: 1000,
        },
      });
      mockPrisma.invoices.updateMany.mockResolvedValueOnce({ count: 0 });

      await expect(
        service.reconcile(userId, 'p1', 'REC-terminal'),
      ).rejects.toThrow(/terminal|credit/i);
      expect(mockPrisma.audit_logs.create).not.toHaveBeenCalled();
    });

    it('R62: rejects a reconcile that would over-collect the invoice (symmetric with create)', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue({ tenant_id: tenantId });
      mockPrisma.payments.findFirst.mockResolvedValue({
        id: 'p1',
        status: 'pending',
        amount: 10000,
        invoices: { id: 'inv-1', amount_paid: 10000, total_amount: 10000 },
      });
      // Post-credit re-read (used by creditInvoice AND assertNoOverCollection):
      // a second payment already settled the invoice, so this credit pushes
      // amount_paid past total → the over-collection backstop must throw.
      mockPrisma.invoices.findFirst.mockResolvedValue({
        amount_paid: 20000,
        students: { organization_id: 'school-1' },
        total_amount: 10000,
      });
      mockPrisma.payments.update.mockResolvedValue({});
      await expect(
        service.reconcile(userId, 'p1', 'REC-001'),
      ).rejects.toBeInstanceOf(BadRequestException);
      // The phantom audit is never written (the tx rolls back before commit).
      expect(mockPrisma.audit_logs.create).not.toHaveBeenCalled();
    });

    it('does NOT double-credit when the compare-and-set claim is lost (R9-08)', async () => {
      // A concurrent reconcile already flipped the payment to completed, so the
      // status-guarded updateMany matches 0 rows. The credit MUST be skipped.
      mockPrisma.profiles.findUnique.mockResolvedValue({ tenant_id: tenantId });
      mockPrisma.payments.findFirst.mockResolvedValue({
        id: 'p1',
        status: 'pending',
        amount: 5000,
        invoices: { id: 'inv-1', amount_paid: 0, total_amount: 10000 },
      });
      mockPrisma.payments.updateMany.mockResolvedValue({ count: 0 });
      const result = await service.reconcile(userId, 'p1', 'REC-001');
      expect(result).toEqual({
        success: true,
        message: 'Payment already reconciled',
      });
      // No winning claim ⇒ invoice is never credited and no audit row is written.
      expect(mockPrisma.invoices.updateMany).not.toHaveBeenCalled();
      expect(mockPrisma.audit_logs.create).not.toHaveBeenCalled();
    });

    it('handles null invoice amount fallbacks (|| 0 arms)', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue({ tenant_id: tenantId });
      mockPrisma.payments.findFirst.mockResolvedValue({
        id: 'p1',
        status: 'pending',
        amount: null,
        invoices: { id: 'inv1', amount_paid: null, total_amount: null },
      });
      // creditInvoice re-reads the post-increment invoice; null amounts → 0,0 →
      // 'paid' (a $0-balance invoice settles as paid per invoiceStatusForPaid).
      mockPrisma.invoices.findFirst.mockResolvedValue({
        amount_paid: null,
        students: { organization_id: 'school-1' },
        total_amount: null,
      });
      mockPrisma.payments.update.mockResolvedValue({});
      const result = await service.reconcile(userId, 'p1', 'REC-001');
      expect(result).toEqual({ success: true });
      expect(mockPrisma.invoices.updateMany).toHaveBeenCalledWith({
        // R73: the reversal/zero branch carries a >=|amount| underflow guard
        // ({ gte: 0 } here — always true, behaviourally identical).
        where: {
          id: 'inv1',
          tenant_id: tenantId,
          deleted_at: null,
          amount_paid: { gte: new Prisma.Decimal(0) },
        },
        data: { amount_paid: { increment: new Prisma.Decimal(0) } },
      });
      expect(mockPrisma.invoices.updateMany).toHaveBeenCalledWith({
        where: { id: 'inv1', tenant_id: tenantId, deleted_at: null },
        data: expect.objectContaining({ status: 'paid' }),
      });
    });
  });
});
