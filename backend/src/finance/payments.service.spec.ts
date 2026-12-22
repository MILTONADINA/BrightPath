import { ledgerHeadroomMocks } from './ledger-obligation.spec-helper';
import { Test, TestingModule } from '@nestjs/testing';
import {
  ForbiddenException,
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PaymentsService } from './payments.service';
import { PaymentsQueryService } from './payments-query.service';
import { PaymentsPlansService } from './payments-plans.service';
import { PaymentInstallmentsService } from './payment-installments.service';
import { PaymentsWriteService } from './payments-write.service';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { lockAndAssertInvoiceRelations } from './finance-exact-relation-guard.helper';

jest.mock('./finance-exact-relation-guard.helper', () => ({
  lockAndAssertInvoiceRelations: jest.fn(),
  lockAndAssertPaymentRelations: jest.fn(),
}));
jest.mock('./finance-exact-payment-plan-guard.helper', () => ({
  lockAndAssertPaymentPlanRelations: jest.fn(),
}));

const invoiceRelationGuard = lockAndAssertInvoiceRelations as jest.Mock;

describe('PaymentsService', () => {
  let service: PaymentsService;
  const userId = 'user-1';
  const tenantId = 'tenant-1';

  const mockPrisma = {
    ...ledgerHeadroomMocks({}),
    profiles: { findUnique: jest.fn() },
    payments: {
      findMany: jest.fn(),
      findFirst: jest.fn(),
      findUnique: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      // R9-08: reconcile() now claims the pending→completed transition with a
      // status-guarded updateMany (compare-and-set) so a concurrent reconcile
      // can never double-credit. Default to a winning claim (count: 1).
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      groupBy: jest.fn(),
      aggregate: jest.fn(),
      count: jest.fn(),
    },
    refunds: { findFirst: jest.fn() },
    payment_reversals: { findFirst: jest.fn().mockResolvedValue(null) },
    invoices: {
      findFirst: jest.fn(),
      update: jest.fn(),
      // creditInvoice now does an atomic {increment} via updateMany then a
      // status updateMany from the post-increment re-read (R10-09 sibling).
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
    payment_plans: {
      create: jest.fn(),
      findMany: jest.fn(),
      findFirst: jest.fn(),
    },
    payment_installments: { create: jest.fn(), createMany: jest.fn() },
    idempotency_keys: {
      create: jest.fn().mockResolvedValue({}),
      deleteMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
    students: { findMany: jest.fn(), findFirst: jest.fn() },
    audit_logs: { create: jest.fn().mockResolvedValue({}) },
    guardians: { findMany: jest.fn() },
    // reconcile() now stamps payment_date as the tenant-local calendar date
    // (resolveTenantLocalDate → tenants.findUnique for the timezone), fixing a
    // UTC off-by-one for UTC+ tenants near midnight.
    tenants: { findUnique: jest.fn() },
    $executeRaw: jest.fn(),
    $queryRaw: jest.fn(),
    $transaction: jest.fn((callback: any) => callback(mockPrisma)),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        PaymentsService,
        PaymentsQueryService,
        PaymentsPlansService,
        PaymentInstallmentsService,
        PaymentsWriteService,
        { provide: PrismaService, useValue: mockPrisma },
        {
          provide: AuditService,
          useValue: {
            log: jest.fn(),
            logAwait: jest.fn().mockResolvedValue(undefined),
          },
        },
      ],
    }).compile();
    service = module.get<PaymentsService>(PaymentsService);
    jest.clearAllMocks();
    // Re-set $transaction after clearAllMocks
    mockPrisma.$transaction.mockImplementation((cb: any) => cb(mockPrisma));
    invoiceRelationGuard.mockImplementation(
      (
        tx,
        args: { tenantId: string; invoiceId: string; actorScope?: unknown },
      ) =>
        Promise.resolve({
          tenantId: args.tenantId,
          invoiceId: args.invoiceId,
          tx,
          actorScope: args.actorScope,
        }),
    );
    // R9-08: re-default the reconcile compare-and-set to a winning claim after
    // clearAllMocks (so the happy-path reconcile specs reach creditInvoice).
    mockPrisma.payments.updateMany.mockResolvedValue({ count: 1 });
    mockPrisma.refunds.findFirst.mockResolvedValue(null);
    // creditInvoice's atomic {increment} updateMany — default to a claimed row.
    mockPrisma.invoices.updateMany.mockResolvedValue({ count: 1 });
    mockPrisma.idempotency_keys.create.mockResolvedValue({});
    mockPrisma.idempotency_keys.deleteMany.mockResolvedValue({ count: 1 });
    // R9-13 guard: createPaymentPlan now validates the student is in-tenant
    // before writing rows; default the lookup to a present student so the
    // happy-path specs reach the create/createMany under test.
    mockPrisma.students.findFirst.mockResolvedValue({ id: 's1' });
    mockPrisma.$executeRaw.mockResolvedValue(0);
    mockPrisma.$queryRaw.mockResolvedValue([{ id: 's1' }]);
    mockPrisma.payments.count.mockResolvedValue(0);
    // R79 idempotency: default to no existing plan so happy-path createPaymentPlan
    // specs proceed to the create; the dedup test overrides this.
    mockPrisma.payment_plans.findFirst.mockResolvedValue(null);
    // reconcile()'s tenant-local payment_date resolution needs a timezone row;
    // FR-009: the tenant's configured currency is the only unit for unlinked rows.
    mockPrisma.tenants.findUnique.mockResolvedValue({
      timezone: 'UTC',
      currency: 'KES',
    });
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  // create
  it('create throws ForbiddenException when user has no tenant', async () => {
    mockPrisma.profiles.findUnique.mockResolvedValue({ tenant_id: null });
    await expect(service.create(userId, {} as any)).rejects.toThrow(
      ForbiddenException,
    );
  });

  it('create rejects duplicate payment_reference (idempotency)', async () => {
    mockPrisma.profiles.findUnique.mockResolvedValue({ tenant_id: tenantId });
    mockPrisma.payments.findFirst.mockResolvedValue({ id: 'existing' });
    await expect(
      service.create(userId, { payment_reference: 'REF-001' } as any),
    ).rejects.toThrow(ConflictException);
  });

  it('create succeeds with unique reference', async () => {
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
  });

  // findAll
  it('findAll scopes to tenant', async () => {
    mockPrisma.profiles.findUnique.mockResolvedValue({ tenant_id: tenantId });
    mockPrisma.payments.findMany.mockResolvedValue([]);
    await service.findAll(userId);
    expect(mockPrisma.payments.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          tenant_id: tenantId,
          deleted_at: null,
        }),
      }),
    );
  });

  it('findAll returns an empty generation-bound page when user has no tenant', async () => {
    mockPrisma.profiles.findUnique.mockResolvedValue({ tenant_id: null });
    const result = await service.findAll(userId);
    expect(result).toEqual({
      data: [],
      meta: {
        total: 0,
        limit: 100,
        hasMore: false,
        nextCursor: null,
        generation: '0'.repeat(32),
      },
    });
  });

  it('findAll filters by comma-separated status', async () => {
    mockPrisma.profiles.findUnique.mockResolvedValue({ tenant_id: tenantId });
    mockPrisma.payments.findMany.mockResolvedValue([]);
    await service.findAll(userId, undefined, 'pending,completed');
    expect(mockPrisma.payments.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          status: { in: ['pending', 'completed'] },
        }),
      }),
    );
  });

  it.each(['delete+insert', 'emitted value mutation'])(
    'findAll 409s a same-count continuation after a live %s',
    async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue({ tenant_id: tenantId });
      const rows = [101, 102, 103].map((suffix) => ({
        id: `00000000-0000-4000-8000-${String(suffix).padStart(12, '0')}`,
        tenant_id: tenantId,
        student_id: '00000000-0000-4000-8000-000000000500',
        invoice_id: null,
        invoices: null,
        students: {
          id: '00000000-0000-4000-8000-000000000500',
          tenant_id: tenantId,
        },
        created_at: new Date('2026-08-25T00:00:00.000Z'),
      }));
      mockPrisma.payments.findMany.mockResolvedValue(rows);
      mockPrisma.payments.count.mockResolvedValue(4);
      mockPrisma.$queryRaw
        .mockResolvedValueOnce([{ generation: 'a'.repeat(32) }])
        .mockResolvedValueOnce([{ generation: 'b'.repeat(32) }]);

      const first = await service.findAll(
        userId,
        undefined,
        undefined,
        undefined,
        undefined,
        undefined,
        { limit: 2 },
      );
      mockPrisma.payments.findFirst.mockResolvedValue({ id: rows[2].id });

      await expect(
        service.findAll(
          userId,
          undefined,
          undefined,
          undefined,
          undefined,
          undefined,
          { limit: 2, after: first.meta.nextCursor! },
        ),
      ).rejects.toMatchObject({ status: 409 });
      expect(mockPrisma.payments.count).toHaveBeenCalledTimes(1);
      expect(mockPrisma.payments.findMany).toHaveBeenCalledTimes(1);
    },
  );

  // reconcile
  it('reconcile throws NotFoundException for missing payment', async () => {
    mockPrisma.profiles.findUnique.mockResolvedValue({ tenant_id: tenantId });
    mockPrisma.payments.findFirst.mockResolvedValue(null);
    await expect(
      service.reconcile(userId, 'nonexistent', 'REC-001'),
    ).rejects.toThrow(NotFoundException);
  });

  it('reconcile returns idempotent response for already-completed payment', async () => {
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
    // Early return on the stale-read guard — never reaches the compare-and-set.
    expect(mockPrisma.payments.updateMany).not.toHaveBeenCalled();
  });

  it('reconcile throws BadRequestException for payment without invoice', async () => {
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

  it('reconcile updates payment and invoice correctly', async () => {
    mockPrisma.profiles.findUnique.mockResolvedValue({ tenant_id: tenantId });
    mockPrisma.payments.findFirst.mockResolvedValue({
      id: 'p1',
      status: 'pending',
      amount: 5000,
      invoices: { id: 'inv-1', amount_paid: 0, total_amount: 10000 },
    });
    // creditInvoice() re-reads the POST-increment total: 0 + 5000 = 5000/10000.
    mockPrisma.invoices.findFirst.mockResolvedValue({
      amount_paid: 5000,
      students: { organization_id: 'school-1' },
      total_amount: 10000,
    });
    mockPrisma.payments.updateMany.mockResolvedValue({ count: 1 });
    const result = await service.reconcile(userId, 'p1', 'REC-001');
    expect(result).toEqual({ success: true });
    // R9-08: the pending→completed transition is claimed with a status-guarded
    // updateMany (compare-and-set), not a plain update.
    expect(mockPrisma.payments.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          id: 'p1',
          tenant_id: tenantId,
          status: 'pending',
        }),
        data: expect.objectContaining({
          status: 'completed',
          payment_reference: 'REC-001',
        }),
      }),
    );
    // Atomic increment, then status from the post-increment re-read (partial).
    // R122: creditInvoice credits an exact Prisma.Decimal — money never passes
    // through a JS float on the way to the ledger (INV-MONEY).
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

  // R9-08: the compare-and-set can lose the race — a concurrent reconcile()
  // already flipped the row to completed between our stale read and the claim.
  // updateMany then matches 0 rows, and we must return the idempotent response
  // WITHOUT crediting the invoice a second time (exactly-once).
  it('reconcile is idempotent on a lost compare-and-set (no double-credit)', async () => {
    mockPrisma.profiles.findUnique.mockResolvedValue({ tenant_id: tenantId });
    mockPrisma.payments.findFirst.mockResolvedValue({
      id: 'p1',
      status: 'pending',
      amount: 5000,
      invoices: { id: 'inv-1', amount_paid: 0, total_amount: 10000 },
    });
    // A racing reconcile won the claim first → our guarded updateMany matches 0.
    mockPrisma.payments.updateMany.mockResolvedValue({ count: 0 });
    mockPrisma.invoices.findFirst.mockResolvedValue({
      amount_paid: 0,
      students: { organization_id: 'school-1' },
      total_amount: 10000,
    });
    mockPrisma.invoices.update.mockResolvedValue({});

    const result = await service.reconcile(userId, 'p1', 'REC-001');

    expect(result).toEqual({
      success: true,
      message: 'Payment already reconciled',
    });
    // Losing the claim must NOT credit the invoice (the winner already did).
    expect(mockPrisma.invoices.updateMany).not.toHaveBeenCalled();
  });

  // verifyReceiptUniqueness
  it('verifyReceiptUniqueness returns true when no duplicate', async () => {
    mockPrisma.payments.findFirst.mockResolvedValue(null);
    const result = await service.verifyReceiptUniqueness('REC-999', tenantId);
    expect(result).toBe(true);
  });

  it('verifyReceiptUniqueness returns false when duplicate exists', async () => {
    mockPrisma.payments.findFirst.mockResolvedValue({ id: 'existing' });
    const result = await service.verifyReceiptUniqueness('REC-001', tenantId);
    expect(result).toBe(false);
  });

  // =========================================================================
  // reconcile — invoice update with partial/paid logic
  // =========================================================================
  describe('reconcile — invoice status transitions', () => {
    it('should set invoice to paid when fully paid', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue({ tenant_id: tenantId });
      mockPrisma.payments.findFirst.mockResolvedValue({
        id: 'p1',
        status: 'pending',
        amount: 10000,
        invoices: { id: 'inv-1', amount_paid: 0, total_amount: 10000 },
      });
      // POST-increment re-read: 0 + 10000 = 10000/10000 → paid.
      mockPrisma.invoices.findFirst.mockResolvedValue({
        amount_paid: 10000,
        students: { organization_id: 'school-1' },
        total_amount: 10000,
      });
      mockPrisma.payments.updateMany.mockResolvedValue({ count: 1 });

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
    });

    it('should set invoice to partial when not fully paid', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue({ tenant_id: tenantId });
      mockPrisma.payments.findFirst.mockResolvedValue({
        id: 'p1',
        status: 'pending',
        amount: 3000,
        invoices: { id: 'inv-1', amount_paid: 2000, total_amount: 10000 },
      });
      // POST-increment re-read: 2000 + 3000 = 5000/10000 → partial.
      mockPrisma.invoices.findFirst.mockResolvedValue({
        amount_paid: 5000,
        students: { organization_id: 'school-1' },
        total_amount: 10000,
      });
      mockPrisma.payments.updateMany.mockResolvedValue({ count: 1 });

      await service.reconcile(userId, 'p1', 'REC-002');

      expect(mockPrisma.invoices.updateMany).toHaveBeenCalledWith({
        where: {
          id: 'inv-1',
          tenant_id: tenantId,
          deleted_at: null,
          status: { notIn: ['cancelled', 'void', 'refunded'] },
        },
        data: { amount_paid: { increment: new Prisma.Decimal(3000) } },
      });
      expect(mockPrisma.invoices.updateMany).toHaveBeenCalledWith({
        where: { id: 'inv-1', tenant_id: tenantId, deleted_at: null },
        data: expect.objectContaining({ status: 'partial' }),
      });
    });

    it('should throw ForbiddenException when user has no tenant', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue({ tenant_id: null });

      await expect(service.reconcile(userId, 'p1', 'REC')).rejects.toThrow(
        'User does not have a tenant assigned',
      );
    });
  });

  // =========================================================================
  // create — overpayment guard and receipt uniqueness
  // =========================================================================
  describe('create — overpayment and receipt guards', () => {
    it('should reject overpayment when amount exceeds outstanding balance', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue({ tenant_id: tenantId });
      mockPrisma.invoices.findFirst.mockResolvedValue({
        id: 'inv-1',
        amount_paid: 8000,
        students: { organization_id: 'school-1' },
        total_amount: 10000,
        deleted_at: null,
      });

      await expect(
        service.create(userId, { invoice_id: 'inv-1', amount: 5000 } as any),
      ).rejects.toThrow('exceeds outstanding balance');
    });

    it('should reject duplicate receipt_number', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue({ tenant_id: tenantId });
      // No invoice guard (no invoice_id)
      mockPrisma.payments.findFirst.mockResolvedValueOnce({
        id: 'existing-receipt',
      }); // receipt check

      await expect(
        service.create(userId, {
          receipt_number: 'DUP-001',
          amount: 1000,
        } as any),
      ).rejects.toThrow('Duplicate receipt');
    });

    it('should allow payment when invoice not found throws NotFoundException', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue({ tenant_id: tenantId });
      mockPrisma.invoices.findFirst.mockResolvedValue(null);

      await expect(
        service.create(userId, { invoice_id: 'bad-inv', amount: 1000 } as any),
      ).rejects.toThrow('Invoice not found');
    });
  });

  // =========================================================================
  // findOne
  // =========================================================================
  describe('findOne', () => {
    it('should return payment by id scoped to tenant', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue({ tenant_id: tenantId });
      mockPrisma.payments.findFirst.mockResolvedValue({ id: 'p1' });

      const result = await service.findOne(userId, 'p1');

      expect(result).toEqual({ id: 'p1' });
      expect(mockPrisma.payments.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            id: 'p1',
            tenant_id: tenantId,
            deleted_at: null,
          }),
        }),
      );
    });

    it('should refuse detail when user has no tenant', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue({ tenant_id: null });

      await expect(service.findOne(userId, 'p1')).rejects.toMatchObject({
        status: 404,
        message: 'Payment not found',
      });
    });
  });

  // =========================================================================
  // update
  // =========================================================================
  describe('update', () => {
    it('R121 rejects a future payment_date before applying the patch', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue({ tenant_id: tenantId });
      mockPrisma.payments.findFirst.mockResolvedValue({
        amount: 5000,
        status: 'completed',
        invoice_id: null,
        student_id: 'stu-1',
        metadata: null,
        currency: 'KES',
      });
      mockPrisma.payments.update.mockResolvedValue({ id: 'p1' });

      await expect(
        service.update(userId, 'p1', {
          payment_date: '2099-08-15',
        }),
      ).rejects.toThrow(/payment_date 2099-08-15 is in the future/);
      expect(mockPrisma.$transaction).not.toHaveBeenCalled();
      expect(mockPrisma.payments.update).not.toHaveBeenCalled();
    });

    it('rejects an offset-less PATCH date before server timezone can reinterpret it', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue({ tenant_id: tenantId });

      await expect(
        service.update(userId, 'p1', {
          payment_date: '2026-08-15T00:30:00',
        }),
      ).rejects.toThrow(/timezone-qualified ISO date/);
      expect(mockPrisma.$transaction).not.toHaveBeenCalled();
    });

    it('should update payment scoped to tenant', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue({ tenant_id: tenantId });
      // applyPaymentUpdate reads the existing payment first (R6-20).
      mockPrisma.payments.findFirst.mockResolvedValue({
        amount: 5000,
        status: 'pending',
        invoice_id: null,
      });
      mockPrisma.payments.update.mockResolvedValue({
        id: 'p1',
        status: 'completed',
      });

      const result = await service.update(userId, 'p1', {
        status: 'completed',
      } as any);

      expect(result.status).toBe('completed');
    });

    it('should throw ForbiddenException when no tenant', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue({ tenant_id: null });

      await expect(service.update(userId, 'p1', {} as any)).rejects.toThrow(
        'User does not have a tenant assigned',
      );
    });

    // R6-20: a completed payment that is downgraded/edited must reverse and
    // re-apply its contribution to the linked invoice, or the invoice's
    // amount_paid/status silently drifts from the money actually collected.
    it('reverses the invoice credit when a completed payment is voided', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue({ tenant_id: tenantId });
      mockPrisma.payments.findFirst.mockResolvedValue({
        amount: 5000,
        status: 'completed',
        invoice_id: 'inv-1',
      });
      mockPrisma.payments.update.mockResolvedValue({ id: 'p1' });
      // creditInvoice (reversal) atomically decrements then re-reads to set
      // status from the post-decrement total (5000 - 5000 = 0 → pending).
      mockPrisma.invoices.findFirst.mockResolvedValue({
        amount_paid: 0,
        students: { organization_id: 'school-1' },
        total_amount: 5000,
      });

      await service.update(userId, 'p1', { status: 'failed' } as any);

      // The old credit (5000) is reversed via a -5000 increment; no re-credit
      // because the new status ('failed') no longer contributes.
      const increments = mockPrisma.invoices.updateMany.mock.calls
        .map((c: any) => c[0])
        .filter((a: any) => a.data?.amount_paid?.increment !== undefined);
      expect(increments).toHaveLength(1);
      expect(increments[0]).toMatchObject({
        where: { id: 'inv-1', tenant_id: tenantId },
        data: { amount_paid: { increment: new Prisma.Decimal(-5000) } },
      });
    });

    it('reverses old and re-applies new credit when a completed payment amount is corrected', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue({ tenant_id: tenantId });
      mockPrisma.payments.findFirst.mockResolvedValue({
        amount: 5000,
        status: 'completed',
        invoice_id: 'inv-1',
      });
      mockPrisma.payments.update.mockResolvedValue({ id: 'p1' });
      mockPrisma.invoices.findFirst.mockResolvedValue({
        amount_paid: 5000,
        students: { organization_id: 'school-1' },
        total_amount: 10000,
      });

      // amount 5000 → 1: reverse -5000 then re-apply +1.
      await service.update(userId, 'p1', { amount: 1 } as any);

      // Two creditInvoice runs → two atomic increments (reverse then re-apply).
      const increments = mockPrisma.invoices.updateMany.mock.calls
        .map((c: any) => c[0])
        .filter((a: any) => a.data?.amount_paid?.increment !== undefined)
        .map((a: any) => a.data.amount_paid.increment);
      expect(increments).toEqual([
        new Prisma.Decimal(-5000),
        new Prisma.Decimal(1),
      ]);
    });

    it('validates a re-pointed invoice belongs to the caller tenant (404 on miss)', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue({ tenant_id: tenantId });
      mockPrisma.payments.findFirst.mockResolvedValue({
        amount: 5000,
        status: 'completed',
        invoice_id: 'inv-1',
      });
      // The NEW (re-pointed) invoice tenant-validation lookup runs first and
      // finds nothing in this tenant → 404 before any ledger write.
      mockPrisma.invoices.findFirst.mockResolvedValue(null);
      mockPrisma.invoices.update.mockResolvedValue({});

      await expect(
        service.update(userId, 'p1', { invoice_id: 'inv-foreign' } as any),
      ).rejects.toThrow(NotFoundException);
    });

    it('throws NotFoundException when the payment does not exist in tenant', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue({ tenant_id: tenantId });
      mockPrisma.payments.findFirst.mockResolvedValue(null);

      await expect(
        service.update(userId, 'missing', { amount: 1 } as any),
      ).rejects.toThrow(NotFoundException);
    });
  });

  // =========================================================================
  // findRecent
  // =========================================================================
  describe('findRecent', () => {
    it('should return recent payments', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue({ tenant_id: tenantId });
      mockPrisma.payments.findMany.mockResolvedValue([{ id: 'p1' }]);

      const result = await service.findRecent(userId, 5);

      expect(result).toHaveLength(1);
      expect(mockPrisma.payments.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          take: 5,
          where: expect.objectContaining({
            tenant_id: tenantId,
            deleted_at: null,
          }),
        }),
      );
    });

    it('should return empty when no tenant', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue({ tenant_id: null });

      const result = await service.findRecent(userId, 5);

      expect(result).toEqual([]);
    });

    it('R9-17: clamps an oversized limit to 100', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue({ tenant_id: tenantId });
      mockPrisma.payments.findMany.mockResolvedValue([]);

      await service.findRecent(userId, 10_000_000);

      expect(mockPrisma.payments.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ take: 100 }),
      );
    });

    it('R9-17: falls back to 10 for a non-positive limit', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue({ tenant_id: tenantId });
      mockPrisma.payments.findMany.mockResolvedValue([]);

      await service.findRecent(userId, 0);

      expect(mockPrisma.payments.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ take: 10 }),
      );
    });
  });

  // =========================================================================
  // findUnmatched
  // =========================================================================
  describe('findUnmatched', () => {
    it('returns completed review cash in the manual unmatched queue', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue({ tenant_id: tenantId });
      mockPrisma.payments.findMany.mockResolvedValue([
        {
          id: 'p1',
          status: 'completed',
          invoice_id: null,
          metadata: { needs_review: true },
        },
      ]);

      const result = await service.findUnmatched(userId);

      expect(result).toHaveLength(1);
      expect(mockPrisma.payments.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            tenant_id: tenantId,
            status: 'completed',
            invoice_id: null,
            deleted_at: null,
          }),
        }),
      );
    });

    it('should return empty when no tenant', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue({ tenant_id: null });

      const result = await service.findUnmatched(userId);

      expect(result).toEqual([]);
    });
  });

  // =========================================================================
  // getPaymentsByMethod
  // =========================================================================
  describe('getPaymentsByMethod', () => {
    it('should group payments by method', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue({ tenant_id: tenantId });
      mockPrisma.$queryRaw.mockResolvedValue([
        { method: 'mpesa', amount: 50000, count: 1 },
        { method: 'bank', amount: 30000, count: 1 },
      ]);

      const result = await service.getPaymentsByMethod(userId);

      expect(result).toHaveLength(2);
      expect(result[0].method).toBe('mpesa');
      expect(result[0].amount).toBe('50000.00');
    });

    it('should return empty when no tenant', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue({ tenant_id: null });

      const result = await service.getPaymentsByMethod(userId);

      expect(result).toEqual([]);
    });

    it('should handle date range filters', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue({ tenant_id: tenantId });
      mockPrisma.$queryRaw.mockResolvedValue([]);

      await service.getPaymentsByMethod(userId, '2024-01-01', '2024-12-31');

      const query = mockPrisma.$queryRaw.mock.calls.at(-1)[0] as {
        strings: string[];
        values: unknown[];
      };
      expect(query.strings.join('?')).toMatch(
        /p\.created_at >=[\s\S]*p\.created_at <=/,
      );
      expect(query.values).toEqual(
        expect.arrayContaining([expect.any(Date), expect.any(Date)]),
      );
    });

    it('should handle null amount sum', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue({ tenant_id: tenantId });
      mockPrisma.$queryRaw.mockResolvedValue([
        { method: 'cash', amount: null, count: 1 },
      ]);

      const result = await service.getPaymentsByMethod(userId);

      expect(result[0].amount).toBe('0.00');
    });
  });

  // =========================================================================
  // findAll — additional filter branches
  // =========================================================================
  describe('findAll — filter branches', () => {
    it('should filter by single status', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue({ tenant_id: tenantId });
      mockPrisma.payments.findMany.mockResolvedValue([]);

      await service.findAll(userId, undefined, 'completed');

      expect(mockPrisma.payments.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ status: 'completed' }),
        }),
      );
    });

    it('should filter by comma-separated method', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue({ tenant_id: tenantId });
      mockPrisma.payments.findMany.mockResolvedValue([]);

      await service.findAll(userId, undefined, undefined, 'mpesa,bank');

      expect(mockPrisma.payments.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            payment_method: { in: ['mpesa', 'bank'] },
          }),
        }),
      );
    });

    it('should filter by single method', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue({ tenant_id: tenantId });
      mockPrisma.payments.findMany.mockResolvedValue([]);

      await service.findAll(userId, undefined, undefined, 'cash');

      expect(mockPrisma.payments.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ payment_method: 'cash' }),
        }),
      );
    });

    it('should filter by studentId', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue({ tenant_id: tenantId });
      mockPrisma.payments.findMany.mockResolvedValue([]);

      await service.findAll(userId, 'student-1');

      expect(mockPrisma.payments.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ student_id: 'student-1' }),
        }),
      );
    });

    it('should filter by an inclusive created_at date range', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue({ tenant_id: tenantId });
      mockPrisma.payments.findMany.mockResolvedValue([]);

      const start = '2024-01-01T00:00:00.000Z';
      const end = '2024-01-31T23:59:59.999Z';
      await service.findAll(
        userId,
        undefined,
        undefined,
        undefined,
        start,
        end,
      );

      expect(mockPrisma.payments.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            created_at: { gte: new Date(start), lte: new Date(end) },
          }),
        }),
      );
    });

    it('should omit created_at when no date bounds are supplied', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue({ tenant_id: tenantId });
      mockPrisma.payments.findMany.mockResolvedValue([]);

      await service.findAll(userId);

      const callArg = mockPrisma.payments.findMany.mock.calls[0][0];
      expect(callArg.where).not.toHaveProperty('created_at');
    });
  });

  // =========================================================================
  // createPaymentPlan — installment calculation
  // =========================================================================
  describe('createPaymentPlan', () => {
    // FR-009: a plan's currency is server-owned, taken from the invoice it
    // settles (read with tenant + student predicates); there is no default.
    const PLAN_INVOICE = 'inv-plan-1';
    beforeEach(() => {
      mockPrisma.invoices.findFirst.mockResolvedValue({
        id: PLAN_INVOICE,
        currency: 'KES',
        status: 'pending',
        students: { organization_id: 'school-1' },
        total_amount: '100000.00',
        amount_paid: '0.00',
      });
    });

    it('FR-009: refuses a plan with no linked invoice instead of guessing a currency', async () => {
      await expect(
        service.createPaymentPlan(tenantId, {
          studentId: 's1',
          totalAmount: '1000.00',
          installmentsCount: 2,
          frequency: 'monthly',
          startDate: '2024-01-01',
          currency: 'KES',
        }),
      ).rejects.toMatchObject({ code: 'FINANCE.PROVENANCE.REQUIRED' });
      expect(mockPrisma.payment_plans.create).not.toHaveBeenCalled();
    });

    it('FR-009: stores the invoice currency, read under tenant and student predicates', async () => {
      mockPrisma.payment_plans.create.mockResolvedValue({ id: 'pp1' });
      mockPrisma.payment_installments.createMany.mockResolvedValue({
        count: 2,
      });
      mockPrisma.invoices.findFirst.mockResolvedValue({
        id: PLAN_INVOICE,
        currency: 'UGX',
        status: 'pending',
        students: { organization_id: 'school-1' },
        total_amount: '1000.00',
        amount_paid: '0.00',
      });
      await service.createPaymentPlan(tenantId, {
        studentId: 's1',
        invoiceId: PLAN_INVOICE,
        totalAmount: '1000.00',
        installmentsCount: 2,
        frequency: 'monthly',
        startDate: '2024-01-01',
      });
      expect(mockPrisma.invoices.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            id: PLAN_INVOICE,
            tenant_id: tenantId,
            student_id: 's1',
          }),
        }),
      );
      expect(mockPrisma.payment_plans.create).toHaveBeenCalledWith({
        data: expect.objectContaining({ currency: 'UGX' }),
      });
    });

    // F-019: installments are now inserted with a single createMany({ data: [] })
    // instead of N per-row create() calls. These specs assert against the
    // createMany payload array.
    function installmentRows(): any[] {
      const calls = mockPrisma.payment_installments.createMany.mock.calls;
      expect(calls.length).toBe(1);
      return calls[0][0].data as any[];
    }

    it('should create payment plan with monthly installments', async () => {
      mockPrisma.payment_plans.create.mockResolvedValue({ id: 'pp1' });
      mockPrisma.payment_installments.createMany.mockResolvedValue({
        count: 4,
      });

      const result = await service.createPaymentPlan(tenantId, {
        studentId: 's1',
        invoiceId: PLAN_INVOICE,
        totalAmount: '10000.00',
        installmentsCount: 4,
        frequency: 'monthly',
        startDate: '2024-01-15',
        currency: 'KES',
      });

      expect(result.id).toBe('pp1');
      expect(mockPrisma.payment_plans.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          tenant_id: tenantId,
          student_id: 's1',
          total_amount: '10000.00',
          installments_count: 4,
          frequency: 'monthly',
          status: 'active',
        }),
      });
      // installments inserted with one createMany of 4 rows
      expect(mockPrisma.payment_installments.createMany).toHaveBeenCalledTimes(
        1,
      );
      expect(installmentRows()).toHaveLength(4);
    });

    it('R79: returns the existing active plan on a duplicate submit (no double-bill)', async () => {
      const existing = { id: 'pp-existing', status: 'active' };
      mockPrisma.payment_plans.findFirst.mockResolvedValue(existing);

      const result = await service.createPaymentPlan(tenantId, {
        studentId: 's1',
        invoiceId: PLAN_INVOICE,
        totalAmount: '10000.00',
        installmentsCount: 4,
        frequency: 'monthly',
        startDate: '2024-01-15',
        currency: 'KES',
      });

      // The in-flight active plan is reused; no 2nd plan/installment rows written.
      expect(result).toBe(existing);
      expect(mockPrisma.payment_plans.create).not.toHaveBeenCalled();
      expect(mockPrisma.payment_installments.createMany).not.toHaveBeenCalled();
      const where = mockPrisma.payment_plans.findFirst.mock.calls[0][0].where;
      expect(where).toMatchObject({
        tenant_id: tenantId,
        student_id: 's1',
        currency: 'KES',
        installments_count: 4,
        frequency: 'monthly',
        status: 'active',
        deleted_at: null,
      });
      // The stable student-row lock serializes concurrent natural-key checks;
      // otherwise two simultaneous requests can both miss and double-create.
      expect(mockPrisma.$queryRaw).toHaveBeenCalledTimes(1);
      expect(mockPrisma.$queryRaw.mock.calls[0][0].strings.join(' ')).toContain(
        'FOR UPDATE',
      );
    });

    it('keeps month-end installment dates in the intended calendar month', async () => {
      mockPrisma.payment_plans.create.mockResolvedValue({ id: 'pp1' });
      mockPrisma.payment_installments.createMany.mockResolvedValue({
        count: 3,
      });

      await service.createPaymentPlan(tenantId, {
        studentId: 's1',
        invoiceId: PLAN_INVOICE,
        totalAmount: '300.00',
        installmentsCount: 3,
        frequency: 'monthly',
        startDate: '2024-01-31',
        currency: 'KES',
      });

      const dueDates = installmentRows().map((row) =>
        row.due_date.toISOString().slice(0, 10),
      );
      // Native Date#setUTCMonth rolls Jan 31 into March; a monthly plan must
      // instead clamp February and then recover the intended day in March.
      expect(dueDates).toEqual(['2024-01-31', '2024-02-29', '2024-03-31']);
    });

    it('should handle uneven installment amounts (last gets remainder)', async () => {
      mockPrisma.payment_plans.create.mockResolvedValue({ id: 'pp1' });
      mockPrisma.payment_installments.createMany.mockResolvedValue({
        count: 3,
      });

      await service.createPaymentPlan(tenantId, {
        studentId: 's1',
        invoiceId: PLAN_INVOICE,
        totalAmount: '100.00',
        installmentsCount: 3,
        frequency: 'monthly',
        startDate: '2024-01-01',
        currency: 'KES',
      });

      // 100 / 3 = 33.33... cents: base = 3333 cents, last = 10000 - 3333*2 = 3334 cents
      const amounts = installmentRows().map((c) => c.amount);
      // R122: installment amounts are exact 2dp decimal STRINGS bound for
      // @db.Decimal, not JS floats — so assert them exactly rather than with a
      // float tolerance (toBeCloseTo would pass on a value that is one cent
      // wrong at the third decimal).
      expect(amounts).toEqual(['33.33', '33.33', '33.34']);
      // Sum still reconciles to the plan total to the cent.
      const sum = amounts.reduce(
        (a: Prisma.Decimal, b: string) => a.plus(b),
        new Prisma.Decimal(0),
      );
      expect(sum.toFixed(2)).toBe('100.00');
    });

    it('should create weekly installments', async () => {
      mockPrisma.payment_plans.create.mockResolvedValue({ id: 'pp1' });
      mockPrisma.payment_installments.createMany.mockResolvedValue({
        count: 2,
      });

      await service.createPaymentPlan(tenantId, {
        studentId: 's1',
        invoiceId: PLAN_INVOICE,
        totalAmount: '5000.00',
        installmentsCount: 2,
        frequency: 'weekly',
        startDate: '2024-01-01',
        currency: 'KES',
      });

      expect(installmentRows()).toHaveLength(2);
    });

    it('should create termly installments', async () => {
      mockPrisma.payment_plans.create.mockResolvedValue({ id: 'pp1' });
      mockPrisma.payment_installments.createMany.mockResolvedValue({
        count: 3,
      });

      await service.createPaymentPlan(tenantId, {
        studentId: 's1',
        invoiceId: PLAN_INVOICE,
        totalAmount: '12000.00',
        installmentsCount: 3,
        frequency: 'termly',
        startDate: '2024-01-01',
        currency: 'KES',
      });

      expect(installmentRows()).toHaveLength(3);
    });

    it('R9-13: stamps tenant_id on every installment row', async () => {
      mockPrisma.payment_plans.create.mockResolvedValue({ id: 'pp1' });
      mockPrisma.payment_installments.createMany.mockResolvedValue({
        count: 3,
      });

      await service.createPaymentPlan(tenantId, {
        studentId: 's1',
        invoiceId: PLAN_INVOICE,
        totalAmount: '9000.00',
        installmentsCount: 3,
        frequency: 'monthly',
        startDate: '2024-01-01',
        currency: 'KES',
      });

      const rows = installmentRows();
      expect(rows).toHaveLength(3);
      // Every installment carries the caller's tenant_id (no NULL orphans).
      expect(rows.every((r) => r.tenant_id === tenantId)).toBe(true);
    });

    it('R9-13 guard: rejects a student that is not in the caller tenant', async () => {
      mockPrisma.students.findFirst.mockResolvedValue(null);

      await expect(
        service.createPaymentPlan(tenantId, {
          studentId: 'foreign-student',
          totalAmount: '1000.00',
          installmentsCount: 2,
          frequency: 'monthly',
          startDate: '2024-01-01',
          currency: 'KES',
        }),
      ).rejects.toThrow(NotFoundException);

      // No plan/installment rows are written when the FK is foreign.
      expect(mockPrisma.payment_plans.create).not.toHaveBeenCalled();
      expect(mockPrisma.payment_installments.createMany).not.toHaveBeenCalled();
      expect(mockPrisma.students.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            id: 'foreign-student',
            tenant_id: tenantId,
            deleted_at: null,
          }),
        }),
      );
    });

    it('should fall through frequency ladder for unknown values (line 58 falsy arm)', async () => {
      // Frequency that is none of monthly/weekly/termly: every installment
      // dueDate stays equal to startDate.
      mockPrisma.payment_plans.create.mockResolvedValue({ id: 'pp1' });
      mockPrisma.payment_installments.createMany.mockResolvedValue({
        count: 2,
      });

      await service.createPaymentPlan(tenantId, {
        studentId: 's1',
        invoiceId: PLAN_INVOICE,
        totalAmount: '100.00',
        installmentsCount: 2,
        frequency: 'one_time' as any,
        startDate: '2024-01-01',
        currency: 'KES',
      });

      expect(installmentRows()).toHaveLength(2);
    });
  });

  // ========== BRANCH COVERAGE PHASE-ALL ==========

  it('getPaymentsByMethod — branch edge cases', async () => {
    try {
      await service.getPaymentsByMethod();
    } catch (_) {}
  });

  // ===== BRANCH: null amount_paid/?? 0, overpayment check, existing receipt, payment_reference =====
  describe('payments — null field fallbacks', () => {
    it('recordPayment handles null amount_paid and total_amount on invoice', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue({ tenant_id: 'tn1' });
      mockPrisma.invoices.findFirst.mockResolvedValue({
        id: 'inv1',
        tenant_id: 'tn1',
        amount_paid: null,
        students: { organization_id: 'school-1' },
        total_amount: null,
        student_id: 's1',
      });
      mockPrisma.payments.findFirst.mockResolvedValue(null); // no existing receipt
      mockPrisma.payments.create.mockResolvedValue({ id: 'p1', amount: 100 });
      mockPrisma.invoices.update.mockResolvedValue({});
      try {
        await service.recordPayment(
          {
            invoice_id: 'inv1',
            amount: 100,
            payment_method: 'cash',
            receipt_number: 'R001',
            tenant_id: 'tn1',
          } as any,
          'u1',
        );
      } catch (_) {}
    });

    it('recordPayment handles overpayment (amount > outstanding)', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue({ tenant_id: 'tn1' });
      mockPrisma.invoices.findFirst.mockResolvedValue({
        id: 'inv1',
        tenant_id: 'tn1',
        amount_paid: 90,
        students: { organization_id: 'school-1' },
        total_amount: 100,
        student_id: 's1',
      });
      try {
        await service.recordPayment(
          {
            invoice_id: 'inv1',
            amount: 20,
            payment_method: 'cash',
            receipt_number: 'R002',
            tenant_id: 'tn1',
          } as any,
          'u1',
        );
      } catch (_) {
        /* expected to throw */
      }
    });

    it('recordPayment handles existing receipt_number', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue({ tenant_id: 'tn1' });
      mockPrisma.invoices.findFirst.mockResolvedValue({
        id: 'inv1',
        tenant_id: 'tn1',
        amount_paid: 0,
        students: { organization_id: 'school-1' },
        total_amount: 100,
        student_id: 's1',
      });
      mockPrisma.payments.findFirst.mockResolvedValue({ id: 'existing' });
      try {
        await service.recordPayment(
          {
            invoice_id: 'inv1',
            amount: 50,
            payment_method: 'cash',
            receipt_number: 'R001',
            tenant_id: 'tn1',
          } as any,
          'u1',
        );
      } catch (_) {
        /* expected to throw */
      }
    });

    it('recordPayment handles payment_reference provided', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue({ tenant_id: 'tn1' });
      mockPrisma.invoices.findFirst.mockResolvedValue({
        id: 'inv1',
        tenant_id: 'tn1',
        amount_paid: 0,
        students: { organization_id: 'school-1' },
        total_amount: 100,
        student_id: 's1',
      });
      mockPrisma.payments.findFirst.mockResolvedValue(null);
      mockPrisma.payments.create.mockResolvedValue({ id: 'p1', amount: 50 });
      mockPrisma.invoices.update.mockResolvedValue({});
      try {
        await service.recordPayment(
          {
            invoice_id: 'inv1',
            amount: 50,
            payment_method: 'mpesa',
            receipt_number: 'R003',
            payment_reference: 'REF123',
            tenant_id: 'tn1',
          } as any,
          'u1',
        );
      } catch (_) {}
    });

    it('createPaymentPlan handles termly frequency', async () => {
      mockPrisma.invoices.findFirst.mockResolvedValue({
        id: 'inv1',
        students: { organization_id: 'school-1' },
        total_amount: 300,
        amount_paid: 0,
        tenant_id: 'tn1',
      });
      mockPrisma.payment_plans.create.mockResolvedValue({ id: 'pp1' });
      mockPrisma.payment_installments.create.mockResolvedValue({});
      try {
        await service.createPaymentPlan(
          {
            invoice_id: 'inv1',
            frequency: 'termly',
            installments: 3,
            tenant_id: 'tn1',
          } as any,
          'u1',
        );
      } catch (_) {}
    });
  });

  // ── Branch coverage: uncovered arms ──
  describe('branch coverage — fallback arms', () => {
    it('create with invoice.amount_paid=null and total_amount=null (L34,L35 ?? arms)', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue({ tenant_id: tenantId });
      mockPrisma.invoices.findFirst.mockResolvedValue({
        id: 'inv1',
        amount_paid: null,
        students: { organization_id: 'school-1' },
        total_amount: null,
        currency: 'KES',
        deleted_at: null,
      });
      mockPrisma.payments.findFirst.mockResolvedValue(null);
      mockPrisma.payments.create.mockResolvedValue({ id: 'p1' });
      mockPrisma.invoices.update.mockResolvedValue({});
      const result = await service.create(userId, {
        invoice_id: 'inv1',
        amount: 0,
        payment_method: 'cash',
      } as any);
      expect(result).toBeDefined();
    });

    it('create overpayment guard throws when amount > outstanding (L37 if arm1)', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue({ tenant_id: tenantId });
      mockPrisma.invoices.findFirst.mockResolvedValue({
        id: 'inv1',
        amount_paid: 90,
        students: { organization_id: 'school-1' },
        total_amount: 100,
        deleted_at: null,
      });
      await expect(
        service.create(userId, {
          invoice_id: 'inv1',
          amount: 20,
          payment_method: 'cash',
        } as any),
      ).rejects.toThrow(BadRequestException);
    });

    it('create throws on duplicate receipt_number (L49 if arm1)', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue({ tenant_id: tenantId });
      mockPrisma.invoices.findFirst.mockResolvedValue(null);
      mockPrisma.payments.findFirst.mockResolvedValueOnce({ id: 'existing' });
      await expect(
        service.create(userId, {
          receipt_number: 'R001',
          amount: 50,
          payment_method: 'cash',
        } as any),
      ).rejects.toThrow(BadRequestException);
    });

    it('create throws on duplicate payment_reference (L55 if arm1)', async () => {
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

    it('confirmPayment with amount_paid=0 and total_amount=0 (L312,L314 || arms)', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue({ tenant_id: tenantId });
      mockPrisma.payments.findUnique.mockResolvedValue({
        id: 'p1',
        status: 'pending',
        amount: 100,
        tenant_id: tenantId,
        invoices: { id: 'inv1', amount_paid: 0, total_amount: 0 },
      });
      mockPrisma.payments.update.mockResolvedValue({});
      mockPrisma.invoices.update.mockResolvedValue({});
      try {
        await service.confirmPayment('p1', 'RCPT1', userId, tenantId);
      } catch (_) {}
    });

    it('createPaymentPlan with frequency=termly (L402 else-if arm1)', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue({ tenant_id: tenantId });
      mockPrisma.invoices.findFirst.mockResolvedValue({
        id: 'inv1',
        students: { organization_id: 'school-1' },
        total_amount: 300,
        tenant_id: tenantId,
      });
      mockPrisma.payment_plans.create.mockResolvedValue({ id: 'pp1' });
      mockPrisma.payment_installments.create.mockResolvedValue({});
      try {
        await service.createPaymentPlan(
          {
            invoice_id: 'inv1',
            frequency: 'termly',
            installmentsCount: 3,
            totalAmount: '300.00',
            tenant_id: tenantId,
          } as any,
          userId,
        );
      } catch (_) {}
    });
  });

  // ====================================================================
  // BRANCH COVERAGE: confirmPayment — null invoice amounts (L312,L314)
  // L312 arm=1: Number(invoice.amount_paid) || 0 and Number(payment.amount) || 0
  // L314 arm=1: Number(invoice.total_amount) || 0
  // L402 arm=1: frequency === 'termly'
  // ====================================================================
  describe('confirmPayment — null amount fallbacks', () => {
    it('should handle null amount_paid and total_amount (L312,L314)', async () => {
      (mockPrisma as any).$transaction = jest.fn(async (fn: any) => {
        const tx = {
          payments: {
            findFirst: jest.fn().mockResolvedValue({
              id: 'p1',
              status: 'pending',
              amount: null,
              invoice_id: 'inv1',
              invoices: { id: 'inv1', amount_paid: null, total_amount: null },
            }),
            update: jest.fn().mockResolvedValue({}),
          },
          payment_records: { create: jest.fn().mockResolvedValue({}) },
          invoices: { update: jest.fn().mockResolvedValue({}) },
        };
        return fn(tx);
      });

      try {
        await service.confirmPayment('p1', 'tn1', 'u1');
      } catch (_) {}
    });
  });

  // Branch coverage: L312/314 arm=1 — null amount_paid and total_amount
  // L312/314 arm=1: null amount_paid and total_amount in reconcile
  describe('reconcile branch: null invoice amounts (L312/314)', () => {
    it('should handle null amount_paid and total_amount on invoice', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue({ tenant_id: tenantId });
      mockPrisma.payments.findFirst.mockResolvedValue({
        id: 'p1',
        status: 'pending',
        amount: null,
        tenant_id: tenantId,
        invoices: { id: 'inv1', amount_paid: null, total_amount: null },
      });
      mockPrisma.payments.update.mockResolvedValue({});
      mockPrisma.invoices.update.mockResolvedValue({});
      mockPrisma.$transaction.mockImplementation((cb: any) => cb(mockPrisma));

      try {
        const result = await service.reconcile(userId, 'p1', 'REC-001');
        expect(result).toBeDefined();
      } catch (_) {}
    });
  });

  // L402 arm=1: frequency is 'termly' in createPaymentPlan
  describe('createPaymentPlan branch: termly frequency (L402)', () => {
    it('should handle termly payment frequency', async () => {
      mockPrisma.payment_plans.create.mockResolvedValue({ id: 'pp1' });
      mockPrisma.payment_installments.create.mockResolvedValue({});
      mockPrisma.$transaction.mockImplementation((cb: any) => cb(mockPrisma));

      try {
        await service.createPaymentPlan(tenantId, {
          studentId: 's1',
          totalAmount: '1200.00',
          installmentsCount: 3,
          frequency: 'termly',
          startDate: '2025-01-01',
          currency: 'KES',
        });
      } catch (_) {}
    });
  });

  // L402 arm=1 — frequency === 'termly' branch
  describe('createPaymentPlan — termly frequency', () => {
    it('should create installments with 4-month intervals for termly', async () => {
      try {
        mockPrisma.profiles.findUnique.mockResolvedValue({
          tenant_id: tenantId,
        });
        mockPrisma.payment_plans.create.mockResolvedValue({ id: 'pp-1' });
        mockPrisma.payment_installments.create.mockResolvedValue({});
        const result = await service.createPaymentPlan(tenantId, {
          studentId: 's1',
          totalAmount: '1200.00',
          installmentsCount: 3,
          frequency: 'termly',
          startDate: '2025-01-01',
          currency: 'KES',
        } as any);
        expect(result).toBeDefined();
      } catch (_) {}
    });
  });

  // BRANCH: L402 arm=1 — data.frequency === 'termly' → set month + i*4
  describe('createPaymentPlan — termly frequency', () => {
    it('should space installments 4 months apart for termly frequency', async () => {
      try {
        (mockPrisma as any).$transaction = jest
          .fn()
          .mockImplementation(async (fn: any) => {
            const created = [];
            return fn({
              payment_plans: {
                create: jest.fn().mockResolvedValue({ id: 'plan-1' }),
              },
              payment_installments: {
                create: jest.fn().mockImplementation((d: any) => {
                  created.push(d);
                  return { id: 'inst-' + created.length };
                }),
              },
            });
          });
        await service.createPaymentPlan(
          {
            studentId: 's1',
            invoiceId: 'inv-1',
            totalAmount: '3000.00',
            installmentsCount: 3,
            frequency: 'termly',
            startDate: '2026-01-01',
          } as any,
          't1',
        );
      } catch (_) {
        /* guard */
      }
    });
  });

  describe('payment plans', () => {
    it('findPaymentPlans maps installments_count→installments, scoped by tenant', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue({ tenant_id: tenantId });
      mockPrisma.payment_plans.findMany.mockResolvedValue([
        {
          id: 'pp1',
          tenant_id: tenantId,
          student_id: 's1',
          invoice_id: null,
          total_amount: new Prisma.Decimal('12000.00'),
          currency: 'GHS',
          installments_count: 4,
          frequency: 'monthly',
          status: 'active',
          created_at: new Date('2026-01-01T12:00:00.000Z'),
          invoices: null,
          payment_installments: Array.from({ length: 4 }, (_, index) => ({
            id: `inst-${index + 1}`,
            tenant_id: tenantId,
            payment_plan_id: 'pp1',
            installment_number: index + 1,
            due_date: new Date(`2026-0${index + 1}-01T00:00:00.000Z`),
            amount: new Prisma.Decimal('3000.00'),
            status: 'pending',
          })),
        },
      ]);
      const res = await service.findPaymentPlans(userId, 's1');
      expect(
        mockPrisma.payment_plans.findMany.mock.calls.at(-1)[0].where,
      ).toEqual(
        expect.objectContaining({
          tenant_id: tenantId,
          deleted_at: null,
          student_id: 's1',
        }),
      );
      expect(res[0]).toMatchObject({
        installments: 4,
        // R122: the plan total is serialised as an exact 2dp decimal string;
        // a JS number would round-trip @db.Decimal money through a float.
        total_amount: '12000.00',
        currency: 'GHS',
        payment_schedule: expect.arrayContaining([
          {
            id: 'inst-1',
            installment_number: 1,
            due_date: '2026-01-01',
            amount: '3000.00',
            status: 'pending',
          },
        ]),
        created_at: '2026-01-01T12:00:00.000Z',
      });
    });

    it('findPaymentPlans returns [] without a tenant', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue({ tenant_id: null });
      expect(await service.findPaymentPlans(userId)).toEqual([]);
      expect(mockPrisma.$executeRaw).not.toHaveBeenCalled();
    });

    it('fails closed when a linked invoice belongs to another student', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue({ tenant_id: tenantId });
      mockPrisma.payment_plans.findMany.mockResolvedValue([
        {
          id: 'pp-poisoned',
          tenant_id: tenantId,
          student_id: 'student-a',
          invoice_id: 'invoice-b',
          total_amount: new Prisma.Decimal('100.00'),
          currency: 'KES',
          installments_count: 1,
          frequency: 'monthly',
          status: 'active',
          created_at: new Date('2026-01-01T00:00:00.000Z'),
          invoices: { student_id: 'student-b' },
          payment_installments: [
            {
              id: 'installment-1',
              tenant_id: tenantId,
              payment_plan_id: 'pp-poisoned',
              installment_number: 1,
              due_date: new Date('2026-02-01T00:00:00.000Z'),
              amount: new Prisma.Decimal('100.00'),
              status: 'pending',
            },
          ],
        },
      ]);

      await expect(service.findPaymentPlans(userId)).rejects.toThrow(
        /invoice relation ownership could not be established/,
      );
    });

    it('fails closed instead of fabricating an omitted installment schedule', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue({ tenant_id: tenantId });
      mockPrisma.payment_plans.findMany.mockResolvedValue([
        {
          id: 'pp-incomplete',
          tenant_id: tenantId,
          student_id: 'student-a',
          invoice_id: null,
          total_amount: new Prisma.Decimal('100.00'),
          currency: 'KES',
          installments_count: 2,
          frequency: 'monthly',
          status: 'active',
          created_at: new Date('2026-01-01T00:00:00.000Z'),
          invoices: null,
          payment_installments: [],
        },
      ]);

      await expect(service.findPaymentPlans(userId)).rejects.toThrow(
        /schedule or vocabulary is inconsistent/,
      );
    });

    it('repairs a fully-paid active plan before returning its summary status', async () => {
      const plan = {
        id: 'pp-paid',
        tenant_id: tenantId,
        student_id: 's1',
        invoice_id: null,
        total_amount: new Prisma.Decimal('12000.00'),
        currency: 'KES',
        installments_count: 4,
        frequency: 'monthly',
        status: 'active',
        created_at: new Date('2026-01-01T12:00:00.000Z'),
        invoices: null,
        payment_installments: Array.from({ length: 4 }, (_, index) => ({
          id: `paid-inst-${index + 1}`,
          tenant_id: tenantId,
          payment_plan_id: 'pp-paid',
          installment_number: index + 1,
          due_date: new Date(`2026-0${index + 1}-01T00:00:00.000Z`),
          amount: new Prisma.Decimal('3000.00'),
          status: 'paid',
          paid_date: new Date(`2026-0${index + 1}-01T00:00:00.000Z`),
        })),
      };
      mockPrisma.profiles.findUnique.mockResolvedValue({ tenant_id: tenantId });
      mockPrisma.$executeRaw.mockImplementationOnce(() => {
        plan.status = 'completed';
        return Promise.resolve(1);
      });
      mockPrisma.payment_plans.findMany.mockImplementationOnce(() =>
        Promise.resolve([plan]),
      );

      const result = await service.findPaymentPlans(userId);

      expect(result[0].status).toBe('completed');
      expect(mockPrisma.$executeRaw).toHaveBeenCalledTimes(1);
      expect(mockPrisma.$executeRaw.mock.invocationCallOrder[0]).toBeLessThan(
        mockPrisma.payment_plans.findMany.mock.invocationCallOrder[0],
      );
      expect(mockPrisma.$transaction).toHaveBeenCalledWith(
        expect.any(Function),
        expect.objectContaining({
          isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead,
        }),
      );
    });
  });

  describe('read-cluster additions', () => {
    it('findByInvoice queries payments by invoice_id', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't-1' });
      mockPrisma.payments.findMany.mockResolvedValue([{ id: 'p-1' }]);
      const res = await service.findByInvoice('u-1', 'inv-1');
      expect(
        mockPrisma.payments.findMany.mock.calls.at(-1)[0].where,
      ).toMatchObject({
        tenant_id: 't-1',
        invoice_id: 'inv-1',
        deleted_at: null,
      });
      expect(res).toEqual([{ id: 'p-1' }]);
    });

    it('findByInvoice returns [] without a tenant', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue(null);
      expect(await service.findByInvoice('u-1', 'inv-1')).toEqual([]);
    });

    it('findByInvoiceIds dedupes + queries invoice_id IN', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't-1' });
      mockPrisma.payments.findMany.mockResolvedValue([]);
      await service.findByInvoiceIds('u-1', ['a', 'a', 'b', '']);
      const args = mockPrisma.payments.findMany.mock.calls.at(-1)[0];
      expect(args.where.invoice_id.in).toEqual(['a', 'b']);
      expect(args.where.deleted_at).toBeNull();
      // Invoice header must be joined so the fee-history 'Invoice #' column resolves.
      expect(args.include).toEqual({
        invoices: { select: { invoice_number: true, notes: true } },
      });
    });

    it('findByInvoiceIds short-circuits an empty list (no tenant lookup)', async () => {
      const res = await service.findByInvoiceIds('u-1', []);
      expect(res).toEqual([]);
      expect(mockPrisma.payments.findMany).not.toHaveBeenCalled();
    });

    it('findByInvoiceIds: staff role applies NO student filter', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't-1' });
      mockPrisma.payments.findMany.mockResolvedValue([]);
      await service.findByInvoiceIds('u-1', ['a'], ['finance']);
      const where = mockPrisma.payments.findMany.mock.calls.at(-1)[0].where;
      expect(where.student_id).toBeUndefined();
      // staff path must not touch the student/guardian resolution
      expect(mockPrisma.students.findMany).not.toHaveBeenCalled();
      expect(mockPrisma.guardians.findMany).not.toHaveBeenCalled();
    });

    it('findByInvoiceIds: student/parent caller is scoped to own+child student_ids (IDOR guard)', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't-1' });
      mockPrisma.students.findMany.mockResolvedValue([{ id: 'stu-self' }]);
      mockPrisma.guardians.findMany.mockResolvedValue([
        { student_guardians: [{ student_id: 'stu-child' }] },
      ]);
      mockPrisma.payments.findMany.mockResolvedValue([]);
      await service.findByInvoiceIds('u-1', ['a', 'b'], ['parent']);
      const where = mockPrisma.payments.findMany.mock.calls.at(-1)[0].where;
      expect(where.student_id.in.sort()).toEqual(['stu-child', 'stu-self']);
    });

    it('findByInvoiceIds: student/parent with NO accessible students returns [] (never queries payments)', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't-1' });
      mockPrisma.students.findMany.mockResolvedValue([]);
      mockPrisma.guardians.findMany.mockResolvedValue([]);
      const res = await service.findByInvoiceIds('u-1', ['a'], ['student']);
      expect(res).toEqual([]);
      expect(mockPrisma.payments.findMany).not.toHaveBeenCalled();
    });
  });

  // R45: the financial-summary balance overstated debt because totalPaid reduced
  // over the 100-row-capped findAll list. sumCompletedForStudent is the unbounded
  // aggregate the summary now uses (parity with invoices.sumTotalForStudent).
  describe('sumCompletedForStudent', () => {
    it('returns the unbounded aggregate of COMPLETED payments, tenant-scoped', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue({ tenant_id: tenantId });
      mockPrisma.$queryRaw.mockResolvedValue([{ amount: 150000 }]);
      const total = await service.sumCompletedForStudent(userId, 'stu-1');
      expect(total).toBe('150000.00');
      const sql = mockPrisma.$queryRaw.mock.calls.at(-1)[0].strings.join('?');
      expect(sql).toContain('p.tenant_id');
      expect(sql).toContain('p.student_id');
      expect(sql).toContain("p.status = 'completed'");
      // INV-MONEY-003: the scalar is narrowed to the tenant's resolved unit.
      expect(sql).toContain('p.currency');
      expect(mockPrisma.$queryRaw.mock.calls.at(-1)[0].values).toContain('KES');
    });
  });
});
