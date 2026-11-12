import { Test, TestingModule } from '@nestjs/testing';
import {
  NotFoundException,
  BadRequestException,
  ConflictException,
} from '@nestjs/common';
import { RefundsService } from './refunds.service';
import { RefundsQueryService } from './refunds-query.service';
import { RefundsWorkflowService } from './refunds-workflow.service';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { lockAndAssertPaymentRelations } from './finance-exact-relation-guard.helper';

// Exact-lock SQL behavior has its own non-vacuous guard specs. This broad
// service suite keeps the boundary explicit so its workflow fixtures exercise
// refund decisions instead of having to duplicate the entire finance graph.
// FR-027 stale-approval headroom is proved in refund-approval-separation.fr-027.spec.ts.
jest.mock('./refund-approval-headroom.helper', () => ({
  assertRefundApprovalCurrent: jest.fn().mockResolvedValue(undefined),
}));
jest.mock('./finance-exact-relation-guard.helper', () => ({
  lockAndAssertPaymentRelations: jest.fn().mockResolvedValue(undefined),
  lockFinanceTenantWriter: jest.fn().mockResolvedValue(undefined),
}));

const mockLockAndAssertPaymentRelations = jest.mocked(
  lockAndAssertPaymentRelations,
);

describe('RefundsService', () => {
  let service: RefundsService;

  const tenantId = 'tenant-1';
  const userId = 'user-1';
  const approverId = 'approver-1';

  // Transaction mock helper — the callback receives the same mock prisma
  const mockTx = {
    // FOR UPDATE row-lock on the payment (returns the locked row by default).
    $queryRaw: jest.fn().mockResolvedValue([{ id: 'pay-1' }]),
    // process() updates cumulative manual-refund state on the source payment.
    payments: {
      findFirst: jest.fn(),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
    invoices: {
      findFirst: jest.fn(),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
    payment_reversals: {
      aggregate: jest.fn().mockResolvedValue({ _sum: { amount: null } }),
    },
    audit_logs: { create: jest.fn().mockResolvedValue({ id: 'audit-1' }) },
    refunds: {
      findMany: jest.fn(),
      count: jest.fn().mockResolvedValue(0),
      aggregate: jest.fn(),
      findFirst: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      updateMany: jest.fn(),
    },
  };

  const mockPrisma = {
    $transaction: jest.fn((cb: (tx: typeof mockTx) => Promise<unknown>) =>
      cb(mockTx),
    ),
    refunds: mockTx.refunds,
  };

  const mockAuditService = {
    log: jest.fn(),
    logAwait: jest.fn().mockResolvedValue(undefined),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        RefundsService,
        RefundsQueryService,
        RefundsWorkflowService,
        { provide: PrismaService, useValue: mockPrisma },
        { provide: AuditService, useValue: mockAuditService },
      ],
    }).compile();

    service = module.get<RefundsService>(RefundsService);
    jest.clearAllMocks();
    mockLockAndAssertPaymentRelations.mockResolvedValue(undefined);
    mockTx.$queryRaw.mockImplementation((query, ...boundValues) => {
      const strings = Array.isArray(query) ? query : query.strings;
      const values = Array.isArray(query) ? boundValues : query.values;
      const sql = strings.join(' ');
      if (sql.includes('SELECT r.id, r.payment_id FROM refunds r')) {
        return Promise.resolve([
          { id: String(values[0]), payment_id: 'pay-1' },
        ]);
      }
      if (sql.includes('SELECT id FROM payments')) {
        return Promise.resolve([{ id: String(values[0]) }]);
      }
      if (sql.includes('AS poisoned')) {
        return Promise.resolve([{ poisoned: false }]);
      }
      if (sql.includes('AS generation')) {
        return Promise.resolve([{ generation: '0'.repeat(32) }]);
      }
      return Promise.resolve([]);
    });
    mockTx.refunds.findFirst.mockResolvedValue(null);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  // ====================================================================
  // create
  // ====================================================================

  describe('create', () => {
    it('does not resolve or create a refund for a payment outside the role-row school scope', async () => {
      mockTx.payments.findFirst.mockResolvedValue(null);
      const actorScope = {
        tenantWide: false,
        organizationIds: ['school-a'],
      };

      await expect(
        service.create(
          tenantId,
          userId,
          {
            payment_id: 'school-b-payment',
            amount: 100,
            reason: 'Unauthorized school target',
          },
          actorScope,
        ),
      ).rejects.toThrow(NotFoundException);

      expect(mockTx.payments.findFirst).toHaveBeenCalledWith({
        where: expect.objectContaining({
          id: 'school-b-payment',
          tenant_id: tenantId,
          AND: expect.any(Array),
        }),
      });
      expect(mockTx.refunds.create).not.toHaveBeenCalled();
    });

    it('should create a refund when amount is within remaining limit', async () => {
      const payment = {
        id: 'pay-1',
        amount: 10000,
        currency: 'KES',
        payment_method: 'cash',
        student_id: 'stu-1',
        status: 'completed',
      };
      mockTx.payments.findFirst.mockResolvedValue(payment);
      mockTx.refunds.aggregate.mockResolvedValue({ _sum: { amount: null } }); // no existing refunds
      mockTx.refunds.create.mockResolvedValue({
        id: 'ref-1',
        amount: 5000,
        status: 'pending',
      });

      const result = await service.create(tenantId, userId, {
        payment_id: 'pay-1',
        amount: 5000,
        reason: 'Student withdrew from the program',
      });

      expect(result.id).toBe('ref-1');
      expect(result.status).toBe('pending');
      expect(mockTx.refunds.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          tenant_id: tenantId,
          payment_id: 'pay-1',
          student_id: 'stu-1',
          amount: 5000,
          currency: 'KES',
          status: 'pending',
          requested_by: userId,
        }),
      });
    });

    // Regression lock (double-submit double-refund): refunds has no @@unique on
    // (payment_id, amount), so a double-clicked partial refund (e.g. 400 on a
    // 1000 payment) would create TWO pending refunds that each later disburse
    // real cash. Two identical submits inside the 45s dedup window must yield
    // ONE refund row — the 2nd short-circuits to the existing non-terminal row.
    it('dedups a double-clicked identical partial refund to ONE row', async () => {
      const payment = {
        id: 'pay-1',
        amount: 1000,
        currency: 'KES',
        payment_method: 'cash',
        student_id: 'stu-1',
        status: 'completed',
      };
      mockTx.payments.findFirst.mockResolvedValue(payment);
      mockTx.refunds.aggregate.mockResolvedValue({ _sum: { amount: null } });
      const created = {
        id: 'ref-1',
        amount: 400,
        status: 'pending',
        refund_method: 'cash',
        reason: 'Partial refund double-click',
      };
      // First submit: no recent duplicate -> creates. Second submit: the just-
      // created still-pending refund is found and returned without a 2nd create.
      mockTx.refunds.findFirst
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce(created);
      mockTx.refunds.create.mockResolvedValue(created);

      const dto = {
        payment_id: 'pay-1',
        amount: 400,
        reason: 'Partial refund double-click',
      };
      const first = await service.create(tenantId, userId, dto);
      const second = await service.create(tenantId, userId, dto);

      expect(first.id).toBe('ref-1');
      expect(second.id).toBe('ref-1');
      // Only ONE refund row is ever written.
      expect(mockTx.refunds.create).toHaveBeenCalledTimes(1);
      // The dedup lookup is scoped to the same payment + amount, non-terminal,
      // undeleted, and within the recency window.
      expect(mockTx.refunds.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            tenant_id: tenantId,
            payment_id: 'pay-1',
            amount: 400,
            status: { in: ['pending', 'approved'] },
            deleted_at: null,
            created_at: expect.objectContaining({ gte: expect.any(Date) }),
          }),
        }),
      );
    });

    it('rejects an equal-amount replay when method or reason differs', async () => {
      mockTx.payments.findFirst.mockResolvedValue({
        id: 'pay-1',
        amount: 1000,
        currency: 'KES',
        payment_method: 'cash',
        student_id: 'stu-1',
        status: 'completed',
      });
      mockTx.refunds.aggregate.mockResolvedValue({ _sum: { amount: null } });
      mockTx.refunds.findFirst.mockResolvedValue({
        id: 'ref-existing',
        amount: 400,
        status: 'pending',
        refund_method: 'cash',
        reason: 'Original exact reason',
      });

      await expect(
        service.create(tenantId, userId, {
          payment_id: 'pay-1',
          amount: 400,
          refund_method: 'bank_transfer',
          reason: 'Changed exact reason',
        }),
      ).rejects.toThrow(ConflictException);
      expect(mockTx.refunds.create).not.toHaveBeenCalled();
    });

    it('should throw NotFoundException when payment not found', async () => {
      mockTx.payments.findFirst.mockResolvedValue(null);

      await expect(
        service.create(tenantId, userId, {
          payment_id: 'nonexistent',
          amount: 100,
          reason: 'Test reason for refund',
        }),
      ).rejects.toThrow(NotFoundException);
    });

    it('should throw BadRequestException when amount exceeds remaining refundable', async () => {
      const payment = {
        id: 'pay-1',
        amount: 10000,
        currency: 'KES',
        payment_method: 'cash',
        student_id: 'stu-1',
        status: 'completed',
      };
      mockTx.payments.findFirst.mockResolvedValue(payment);
      // Existing refunds totaling 8000
      mockTx.refunds.aggregate.mockResolvedValue({ _sum: { amount: 8000 } });

      await expect(
        service.create(tenantId, userId, {
          payment_id: 'pay-1',
          amount: 3000,
          reason: 'Exceeds remaining amount test',
        }),
      ).rejects.toThrow(BadRequestException);
    });

    it('should allow refund exactly equal to remaining amount', async () => {
      const payment = {
        id: 'pay-1',
        amount: 10000,
        currency: 'KES',
        payment_method: 'cash',
        student_id: 'stu-1',
        status: 'completed',
      };
      mockTx.payments.findFirst.mockResolvedValue(payment);
      mockTx.refunds.aggregate.mockResolvedValue({ _sum: { amount: 7000 } });
      mockTx.refunds.create.mockResolvedValue({ id: 'ref-2', amount: 3000 });

      const result = await service.create(tenantId, userId, {
        payment_id: 'pay-1',
        amount: 3000,
        reason: 'Exact remaining amount refund',
      });

      expect(result.amount).toBe(3000);
    });

    it('includes prior Stripe refund metadata in manual refundable headroom', async () => {
      mockTx.payments.findFirst.mockResolvedValue({
        id: 'pay-1',
        amount: 1000,
        currency: 'USD',
        payment_method: 'stripe',
        student_id: 'stu-1',
        status: 'completed',
        metadata: { refunded_amount: 300 },
      });
      mockTx.refunds.aggregate.mockResolvedValue({ _sum: { amount: 200 } });

      await expect(
        service.create(tenantId, userId, {
          payment_id: 'pay-1',
          amount: 501,
          reason: 'Would exceed combined Stripe and manual refunds',
          refund_method: 'cash',
        }),
      ).rejects.toThrow(/remaining refundable amount \(500\.00\)/);
      expect(mockTx.refunds.create).not.toHaveBeenCalled();
    });

    it('subtracts an active Stripe dispute from request-time manual headroom', async () => {
      mockTx.payments.findFirst.mockResolvedValue({
        id: 'pay-1',
        amount: '1000.00',
        currency: 'USD',
        payment_method: 'stripe',
        student_id: 'stu-1',
        status: 'completed',
        metadata: {
          refunded_amount: '100.00',
          stripe_disputed_amount: '300.00',
        },
      });
      mockTx.refunds.aggregate.mockResolvedValue({
        _sum: { amount: '200.00' },
      });

      await expect(
        service.create(tenantId, userId, {
          payment_id: 'pay-1',
          amount: '400.01',
          reason: 'Cannot spend active dispute headroom',
          refund_method: 'cash',
        }),
      ).rejects.toThrow(/remaining refundable amount \(400\.00\)/);
      expect(mockTx.refunds.create).not.toHaveBeenCalled();
    });

    it('refuses to route a Stripe capture through the manual refund workflow', async () => {
      mockTx.payments.findFirst.mockResolvedValue({
        id: 'pay-stripe',
        amount: '100.00',
        currency: 'USD',
        payment_method: 'stripe',
        student_id: 'stu-1',
        status: 'completed',
      });

      await expect(
        service.create(tenantId, userId, {
          payment_id: 'pay-stripe',
          amount: '40.00',
          reason: 'Return provider funds to the payer',
        }),
      ).rejects.toThrow(/provider-specific refund endpoint/i);
      expect(mockTx.refunds.aggregate).not.toHaveBeenCalled();
      expect(mockTx.refunds.create).not.toHaveBeenCalled();
    });

    it('should use payment method as refund_method when not specified in DTO', async () => {
      const payment = {
        id: 'pay-1',
        amount: 5000,
        currency: 'KES',
        payment_method: 'bank_transfer',
        student_id: 'stu-1',
        status: 'completed',
      };
      mockTx.payments.findFirst.mockResolvedValue(payment);
      mockTx.refunds.aggregate.mockResolvedValue({ _sum: { amount: null } });
      mockTx.refunds.create.mockResolvedValue({ id: 'ref-3' });

      await service.create(tenantId, userId, {
        payment_id: 'pay-1',
        amount: 1000,
        reason: 'No refund method specified',
      });

      expect(mockTx.refunds.create).toHaveBeenCalledWith({
        data: expect.objectContaining({ refund_method: 'bank_transfer' }),
      });
    });

    it('should use DTO refund_method when specified', async () => {
      const payment = {
        id: 'pay-1',
        amount: 5000,
        currency: 'KES',
        payment_method: 'cash',
        student_id: 'stu-1',
        status: 'completed',
      };
      mockTx.payments.findFirst.mockResolvedValue(payment);
      mockTx.refunds.aggregate.mockResolvedValue({ _sum: { amount: null } });
      mockTx.refunds.create.mockResolvedValue({ id: 'ref-4' });

      await service.create(tenantId, userId, {
        payment_id: 'pay-1',
        amount: 1000,
        reason: 'Cash refund requested by parent',
        refund_method: 'cash',
      });

      expect(mockTx.refunds.create).toHaveBeenCalledWith({
        data: expect.objectContaining({ refund_method: 'cash' }),
      });
    });

    // Regression lock (over-refund undercount): totalRefunded MUST be summed
    // DB-side over the FULL refund set via aggregate — never a capped findMany
    // page reduced in JS. A payment with >100 partial refunds would otherwise
    // undercount the running total and let a fresh refund slip past the guard,
    // over-refunding beyond the payment amount.
    it('sums the FULL refund set DB-side (no take-cap) so >cap refunds cannot over-refund', async () => {
      const payment = {
        id: 'pay-1',
        amount: 10000,
        currency: 'KES',
        payment_method: 'cash',
        student_id: 'stu-1',
        status: 'completed',
      };
      mockTx.payments.findFirst.mockResolvedValue(payment);
      // Payment already fully refunded across many partial refunds — the DB
      // aggregate returns the true SUM(amount) over ALL of them, uncapped.
      mockTx.refunds.aggregate.mockResolvedValue({ _sum: { amount: 10000 } });

      await expect(
        service.create(tenantId, userId, {
          payment_id: 'pay-1',
          amount: 1,
          reason: 'Over-refund attempt past the row cap',
        }),
      ).rejects.toThrow(BadRequestException);

      // The guard is fed by an uncapped aggregate over the full set, not a
      // findMany page — no take cap can bias the reported total downward.
      expect(mockTx.refunds.aggregate).toHaveBeenCalledWith({
        _sum: { amount: true },
        where: {
          payment_id: 'pay-1',
          tenant_id: tenantId,
          status: { notIn: ['rejected'] },
          deleted_at: null,
        },
      });
      expect(mockTx.refunds.findMany).not.toHaveBeenCalled();
      expect(mockTx.refunds.create).not.toHaveBeenCalled();
    });

    // Regression lock (refund on non-received payment): a pending/failed payment
    // still carries amount + invoice_id (Stripe writes status:'pending' rows),
    // but its cash never landed. Refunding one lets process() decrement
    // invoices.amount_paid — funded by OTHER completed payments — and disburse
    // real money. create() MUST reject unless the payment is completed/paid.
    it.each(['pending', 'failed', 'refunded', null])(
      'rejects a refund on a payment with status %s (no cash received)',
      async (status) => {
        mockTx.payments.findFirst.mockResolvedValue({
          id: 'pay-1',
          amount: 10000,
          currency: 'KES',
          payment_method: 'cash',
          student_id: 'stu-1',
          status,
        });

        await expect(
          service.create(tenantId, userId, {
            payment_id: 'pay-1',
            amount: 5000,
            reason: 'Refund on a non-received payment',
          }),
        ).rejects.toThrow(BadRequestException);

        // Never touches the ledger/refund tables for a non-received payment.
        expect(mockTx.refunds.aggregate).not.toHaveBeenCalled();
        expect(mockTx.refunds.create).not.toHaveBeenCalled();
      },
    );

    it.each(['completed', 'paid'])(
      'allows a refund on a %s payment (cash received)',
      async (status) => {
        mockTx.payments.findFirst.mockResolvedValue({
          id: 'pay-1',
          amount: 10000,
          currency: 'KES',
          payment_method: 'cash',
          student_id: 'stu-1',
          status,
        });
        mockTx.refunds.aggregate.mockResolvedValue({ _sum: { amount: null } });
        mockTx.refunds.create.mockResolvedValue({ id: 'ref-ok', amount: 5000 });

        const result = await service.create(tenantId, userId, {
          payment_id: 'pay-1',
          amount: 5000,
          reason: 'Refund on a received payment',
        });

        expect(result.id).toBe('ref-ok');
        expect(mockTx.refunds.create).toHaveBeenCalled();
      },
    );

    // The exact guard owns the physical lock and full relation proof. A missing,
    // deleted, out-of-scope, or poisoned payment must abort before refund state
    // is read or written.
    it('aborts with NotFoundException and reads/writes nothing when the exact payment guard finds no row', async () => {
      mockLockAndAssertPaymentRelations.mockRejectedValueOnce(
        new NotFoundException('Payment not found'),
      );

      await expect(
        service.create(tenantId, userId, {
          payment_id: 'pay-of-another-tenant',
          amount: 100,
          reason: 'Payment id belongs to a different tenant',
        }),
      ).rejects.toThrow(NotFoundException);

      // Distinguishes the lock-miss path from the findFirst-null path: the
      // re-read never happens at all.
      expect(mockTx.payments.findFirst).not.toHaveBeenCalled();
      expect(mockTx.refunds.aggregate).not.toHaveBeenCalled();
      expect(mockTx.refunds.findFirst).not.toHaveBeenCalled();
      expect(mockTx.refunds.create).not.toHaveBeenCalled();
    });

    // The broad workflow must invoke the canonical guard on its transaction
    // client. SQL structure and zero-row behavior are pinned in the guard spec.
    it('proves the exact source payment in the refund transaction', async () => {
      mockTx.payments.findFirst.mockResolvedValue({
        id: 'pay-1',
        amount: '10000.00',
        currency: 'KES',
        payment_method: 'cash',
        student_id: 'stu-1',
        status: 'completed',
        metadata: null,
      });
      mockTx.refunds.aggregate.mockResolvedValue({ _sum: { amount: null } });
      mockTx.refunds.findFirst.mockResolvedValueOnce(null);
      mockTx.refunds.create.mockResolvedValueOnce({ id: 'ref-lock' });

      await service.create(tenantId, userId, {
        payment_id: 'pay-1',
        amount: 100,
        reason: 'Locks the source payment before summing refunds',
      });

      expect(mockLockAndAssertPaymentRelations).toHaveBeenCalledWith(mockTx, {
        tenantId,
        paymentId: 'pay-1',
        context: 'Manual refund payment',
      });
    });

    // payments.amount is @db.Decimal(15,2) and refunds._sum.amount is
    // @db.Decimal(10,2) — Prisma hands BOTH back as STRINGS. The headroom must
    // be computed numerically from those strings; a regression that dropped the
    // Number() coercion would concatenate ('1000.00' + '200.00') and report
    // nonsense headroom, letting an over-refund through. Boundary is pinned on
    // both sides of 800.
    it('computes remaining headroom numerically from Decimal STRING values (rejects 1 cent over)', async () => {
      mockTx.payments.findFirst.mockResolvedValue({
        id: 'pay-1',
        amount: '1000.00',
        currency: 'KES',
        payment_method: 'cash',
        student_id: 'stu-1',
        status: 'completed',
        metadata: null,
      });
      mockTx.refunds.aggregate.mockResolvedValue({
        _sum: { amount: '200.00' },
      });

      await expect(
        service.create(tenantId, userId, {
          payment_id: 'pay-1',
          amount: 800.01,
          reason: 'One cent past the remaining refundable amount',
        }),
      ).rejects.toThrow(/remaining refundable amount \(800\.00\)/);
      expect(mockTx.refunds.create).not.toHaveBeenCalled();
    });

    it('accepts exactly the remaining headroom computed from Decimal STRING values', async () => {
      mockTx.payments.findFirst.mockResolvedValue({
        id: 'pay-1',
        amount: '1000.00',
        currency: 'KES',
        payment_method: 'cash',
        student_id: 'stu-1',
        status: 'completed',
        metadata: null,
      });
      mockTx.refunds.aggregate.mockResolvedValue({
        _sum: { amount: '200.00' },
      });
      mockTx.refunds.findFirst.mockResolvedValueOnce(null);
      mockTx.refunds.create.mockResolvedValueOnce({
        id: 'ref-exact',
        amount: 800,
      });

      const result = await service.create(tenantId, userId, {
        payment_id: 'pay-1',
        amount: 800,
        reason: 'Exactly the remaining refundable amount',
      });

      expect(result.id).toBe('ref-exact');
      expect(mockTx.refunds.create).toHaveBeenCalledWith({
        data: expect.objectContaining({ amount: 800 }),
      });
    });

    // payments.currency is nullable (String? @default("KES")) but
    // refunds.currency is NOT NULL — legacy payment rows with a NULL currency
    // must still mint a refund with a concrete currency, or the insert fails
    // and the refund can never be raised at all.
    it('falls back to KES when the source payment has no currency', async () => {
      mockTx.payments.findFirst.mockResolvedValue({
        id: 'pay-1',
        amount: '500.00',
        currency: null,
        payment_method: 'cash',
        student_id: 'stu-1',
        status: 'completed',
        metadata: null,
      });
      mockTx.refunds.aggregate.mockResolvedValue({ _sum: { amount: null } });
      mockTx.refunds.findFirst.mockResolvedValueOnce(null);
      mockTx.refunds.create.mockImplementationOnce(
        ({ data }: { data: Record<string, unknown> }) => ({
          id: 'ref-kes',
          ...data,
        }),
      );

      const result = await service.create(tenantId, userId, {
        payment_id: 'pay-1',
        amount: 250,
        reason: 'Legacy payment row predates the currency column',
      });

      expect(result.currency).toBe('KES');
      expect(mockTx.refunds.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          currency: 'KES',
          // refund_method still mirrors the payment method on the same path.
          refund_method: 'cash',
        }),
      });
    });
  });

  describe('createFull', () => {
    it('derives the remaining headroom under the payment lock', async () => {
      mockTx.payments.findFirst.mockResolvedValue({
        id: 'pay-1',
        amount: '1000.00',
        currency: 'KES',
        payment_method: 'cash',
        student_id: 'stu-1',
        status: 'completed',
      });
      mockTx.refunds.aggregate.mockResolvedValue({
        _sum: { amount: '600.00' },
      });
      mockTx.refunds.create.mockResolvedValue({
        id: 'ref-full',
        amount: '400.00',
        status: 'pending',
      });

      const result = await service.createFull(tenantId, userId, {
        payment_id: 'pay-1',
        reason: 'Student withdrew from the program',
      });

      expect(result).toMatchObject({ id: 'ref-full', amount: '400.00' });
      expect(mockTx.refunds.create).toHaveBeenCalledWith({
        data: expect.objectContaining({ amount: '400.00' }),
      });
    });

    it('fails closed when all captured headroom is already reversed', async () => {
      mockTx.payments.findFirst.mockResolvedValue({
        id: 'pay-1',
        amount: '1000.00',
        currency: 'KES',
        payment_method: 'cash',
        student_id: 'stu-1',
        status: 'completed',
      });
      mockTx.refunds.aggregate.mockResolvedValue({
        _sum: { amount: '1000.00' },
      });

      await expect(
        service.createFull(tenantId, userId, {
          payment_id: 'pay-1',
          reason: 'Student withdrew from the program',
        }),
      ).rejects.toThrow(/no remaining refundable amount/i);
      expect(mockTx.refunds.create).not.toHaveBeenCalled();
    });
  });

  // ====================================================================
  // findAll
  // ====================================================================

  describe('findAll', () => {
    it('should return refunds scoped to tenant excluding soft-deleted', async () => {
      mockTx.refunds.findMany.mockResolvedValue([
        {
          id: 'ref-1',
          student_id: 'student-1',
          payments: { student_id: 'student-1' },
        },
      ]);
      mockTx.refunds.count.mockResolvedValue(1);

      const result = await service.findAll(tenantId);

      expect(result.data).toHaveLength(1);
      expect(mockTx.refunds.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            tenant_id: tenantId,
            deleted_at: null,
          }),
        }),
      );
    });

    it('should filter by single status', async () => {
      mockTx.refunds.findMany.mockResolvedValue([]);

      await service.findAll(tenantId, { status: 'pending' });

      expect(mockTx.refunds.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ status: 'pending' }),
        }),
      );
    });

    it('should filter by comma-separated statuses', async () => {
      mockTx.refunds.findMany.mockResolvedValue([]);

      await service.findAll(tenantId, { status: 'pending,approved' });

      expect(mockTx.refunds.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            status: { in: ['pending', 'approved'] },
          }),
        }),
      );
    });

    it('should cap the cursor page size at 100 without an offset', async () => {
      mockTx.refunds.findMany.mockResolvedValue([]);

      await service.findAll(tenantId, { take: 200 });

      expect(mockTx.refunds.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ take: 101 }),
      );
      expect(mockTx.refunds.findMany.mock.calls.at(-1)?.[0]).not.toHaveProperty(
        'skip',
      );
    });

    it('should default to a bounded 25-row cursor page', async () => {
      mockTx.refunds.findMany.mockResolvedValue([]);

      await service.findAll(tenantId);

      expect(mockTx.refunds.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ take: 26 }),
      );
      expect(mockTx.refunds.findMany.mock.calls.at(-1)?.[0]).not.toHaveProperty(
        'skip',
      );
    });
  });

  // ====================================================================
  // findOne
  // ====================================================================

  describe('findOne', () => {
    it('should return a single refund with relations', async () => {
      const refund = {
        id: 'ref-1',
        tenant_id: tenantId,
        student_id: 'student-1',
        payments: { student_id: 'student-1' },
        students: {},
      };
      mockTx.refunds.findFirst.mockResolvedValue(refund);

      const result = await service.findOne('ref-1', tenantId);

      expect(result.id).toBe('ref-1');
      expect(mockTx.refunds.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            id: 'ref-1',
            tenant_id: tenantId,
            deleted_at: null,
            AND: expect.arrayContaining([
              expect.objectContaining({ payments: expect.any(Object) }),
              expect.objectContaining({ students: expect.any(Object) }),
            ]),
          }),
          include: expect.objectContaining({
            payments: expect.any(Object),
            students: expect.any(Object),
          }),
        }),
      );
    });

    it('should throw NotFoundException when refund not found', async () => {
      mockPrisma.refunds.findFirst.mockResolvedValue(null);

      await expect(service.findOne('nonexistent', tenantId)).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  // ====================================================================
  // approve
  // ====================================================================

  describe('approve', () => {
    it('should approve a pending refund and audit log', async () => {
      // R88: atomic compare-and-set — findFirst (existence) then a re-read.
      mockPrisma.refunds.findFirst
        .mockResolvedValueOnce({
          id: 'ref-1',
          status: 'pending',
          student_id: 'student-1',
          payments: { student_id: 'student-1' },
        })
        .mockResolvedValueOnce({ id: 'ref-1', status: 'approved' });
      mockPrisma.refunds.updateMany.mockResolvedValue({ count: 1 });

      const result = await service.approve('ref-1', tenantId, approverId);

      expect(result.status).toBe('approved');
      expect(mockPrisma.refunds.updateMany).toHaveBeenCalledWith({
        where: expect.objectContaining({
          id: 'ref-1',
          tenant_id: tenantId,
          status: 'pending',
        }),
        data: expect.objectContaining({
          status: 'approved',
          approved_by: approverId,
        }),
      });
      expect(mockTx.audit_logs.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          tenant_id: tenantId,
          user_id: approverId,
          action: 'UPDATE',
          resource_type: 'Refund',
          resource_id: 'ref-1',
          changes: { action: 'approve', previousStatus: 'pending' },
          status: 'success',
        }),
      });
      expect(mockAuditService.log).not.toHaveBeenCalled();
    });

    it('should throw NotFoundException when refund not found', async () => {
      mockPrisma.refunds.findFirst.mockResolvedValue(null);

      await expect(
        service.approve('nonexistent', tenantId, approverId),
      ).rejects.toThrow(NotFoundException);
    });

    it('should throw BadRequestException when refund is not pending', async () => {
      mockPrisma.refunds.findFirst.mockResolvedValue({
        id: 'ref-1',
        status: 'approved',
        student_id: 'student-1',
        payments: { student_id: 'student-1' },
      });

      await expect(
        service.approve('ref-1', tenantId, approverId),
      ).rejects.toThrow(BadRequestException);
    });
  });

  // ====================================================================
  // reject
  // ====================================================================

  describe('reject', () => {
    it('should reject a pending refund', async () => {
      mockPrisma.refunds.findFirst
        .mockResolvedValueOnce({
          id: 'ref-1',
          status: 'pending',
          reason: 'Original reason',
          student_id: 'student-1',
          payments: { student_id: 'student-1' },
        })
        .mockResolvedValueOnce({ id: 'ref-1', status: 'rejected' });
      mockPrisma.refunds.updateMany.mockResolvedValue({ count: 1 });

      const result = await service.reject(
        'ref-1',
        tenantId,
        approverId,
        'Insufficient documentation',
      );

      expect(result.status).toBe('rejected');
      expect(mockPrisma.refunds.updateMany).toHaveBeenCalledWith({
        where: expect.objectContaining({
          id: 'ref-1',
          tenant_id: tenantId,
          status: 'pending',
        }),
        data: expect.objectContaining({
          status: 'rejected',
          approved_by: approverId,
          reason: 'Original reason | Rejection: Insufficient documentation',
        }),
      });
      expect(mockTx.audit_logs.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          tenant_id: tenantId,
          user_id: approverId,
          resource_type: 'Refund',
          resource_id: 'ref-1',
          changes: expect.objectContaining({
            action: 'reject',
          }),
        }),
      });
      expect(mockAuditService.log).not.toHaveBeenCalled();
    });

    it('should keep original reason when no rejection reason given', async () => {
      mockPrisma.refunds.findFirst
        .mockResolvedValueOnce({
          id: 'ref-1',
          status: 'pending',
          reason: 'Original reason',
          student_id: 'student-1',
          payments: { student_id: 'student-1' },
        })
        .mockResolvedValueOnce({ id: 'ref-1', status: 'rejected' });
      mockPrisma.refunds.updateMany.mockResolvedValue({ count: 1 });

      await service.reject('ref-1', tenantId, approverId);

      expect(mockPrisma.refunds.updateMany).toHaveBeenCalledWith({
        where: expect.objectContaining({
          id: 'ref-1',
          tenant_id: tenantId,
          status: 'pending',
        }),
        data: expect.objectContaining({ reason: 'Original reason' }),
      });
    });

    it('should throw NotFoundException when refund not found', async () => {
      mockPrisma.refunds.findFirst.mockResolvedValue(null);

      await expect(
        service.reject('nonexistent', tenantId, approverId),
      ).rejects.toThrow(NotFoundException);
    });

    it('should throw BadRequestException when refund is not pending', async () => {
      mockPrisma.refunds.findFirst.mockResolvedValue({
        id: 'ref-1',
        status: 'processed',
        student_id: 'student-1',
        payments: { student_id: 'student-1' },
      });

      await expect(
        service.reject('ref-1', tenantId, approverId),
      ).rejects.toThrow(BadRequestException);
    });
  });

  // ====================================================================
  // process
  // ====================================================================

  describe('process', () => {
    it('should process an approved refund and audit log', async () => {
      const refund = {
        id: 'ref-1',
        status: 'approved',
        amount: 5000,
        payment_id: 'pay-1',
        student_id: 'student-1',
        payments: { student_id: 'student-1' },
      };
      mockTx.refunds.findFirst
        .mockResolvedValueOnce(refund)
        .mockResolvedValueOnce({ ...refund, status: 'processed' });
      mockTx.refunds.updateMany.mockResolvedValue({ count: 1 });
      mockTx.refunds.aggregate.mockResolvedValue({ _sum: { amount: 5000 } });
      mockTx.payments.findFirst.mockResolvedValue({
        id: 'pay-1',
        amount: 5000,
        status: 'completed',
        invoice_id: null,
        metadata: null,
      });

      const result = await service.process('ref-1', tenantId, userId);

      expect(result.status).toBe('processed');
      expect(mockTx.refunds.updateMany).toHaveBeenCalledWith({
        where: expect.objectContaining({
          id: 'ref-1',
          tenant_id: tenantId,
          status: 'approved',
          deleted_at: null,
        }),
        data: expect.objectContaining({
          status: 'processed',
          processed_date: expect.any(Date),
        }),
      });
      expect(mockTx.audit_logs.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          action: 'UPDATE',
          resource_type: 'Refund',
          changes: expect.objectContaining({
            action: 'process',
            amount: '5000.00',
          }),
        }),
      });
    });

    it('should throw NotFoundException when refund not found', async () => {
      mockTx.refunds.findFirst.mockResolvedValue(null);

      await expect(
        service.process('nonexistent', tenantId, userId),
      ).rejects.toThrow(NotFoundException);
    });

    it('should throw BadRequestException when refund is not approved', async () => {
      mockTx.refunds.findFirst.mockResolvedValue({
        id: 'ref-1',
        status: 'pending',
        student_id: 'student-1',
        payments: { student_id: 'student-1' },
      });

      await expect(service.process('ref-1', tenantId, userId)).rejects.toThrow(
        BadRequestException,
      );
    });
  });

  // ====================================================================
  // softDelete
  // ====================================================================

  describe('softDelete', () => {
    it('should soft-delete a refund and audit log', async () => {
      mockTx.refunds.findFirst
        .mockResolvedValueOnce({ id: 'ref-1', status: 'pending' })
        .mockResolvedValueOnce({ id: 'ref-1', deleted_at: new Date() });

      const result = await service.softDelete('ref-1', tenantId, userId);

      expect(result.deleted_at).toBeDefined();
      expect(mockTx.refunds.updateMany).toHaveBeenCalledWith({
        where: expect.objectContaining({
          id: 'ref-1',
          tenant_id: tenantId,
          deleted_at: null,
        }),
        data: expect.objectContaining({
          deleted_at: expect.any(Date),
          updated_at: expect.any(Date),
        }),
      });
      expect(mockTx.audit_logs.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          tenant_id: tenantId,
          user_id: userId,
          action: 'DELETE',
          resource_type: 'Refund',
          resource_id: 'ref-1',
          changes: { action: 'soft_delete' },
          status: 'success',
        }),
      });
      expect(mockAuditService.log).not.toHaveBeenCalled();
    });

    it('rolls the soft delete back when its audit row cannot be written', async () => {
      mockTx.refunds.findFirst.mockResolvedValueOnce({
        id: 'ref-1',
        status: 'pending',
      });
      mockTx.audit_logs.create.mockRejectedValueOnce(new Error('audit down'));

      await expect(
        service.softDelete('ref-1', tenantId, userId),
      ).rejects.toThrow('audit down');
      expect(mockAuditService.log).not.toHaveBeenCalled();
    });

    it('should throw NotFoundException when refund not found', async () => {
      mockTx.refunds.findFirst.mockResolvedValue(null);

      await expect(
        service.softDelete('nonexistent', tenantId, userId),
      ).rejects.toThrow(NotFoundException);
    });

    it('rejects deleting a processed refund (double-refund guard)', async () => {
      // Soft-deleting a processed refund would drop it from create()'s
      // refundable-headroom sum and re-open room to over-refund the payment.
      mockTx.refunds.findFirst.mockResolvedValue({
        id: 'ref-1',
        status: 'processed',
      });

      await expect(
        service.softDelete('ref-1', tenantId, userId),
      ).rejects.toThrow('Cannot delete a processed refund');
      expect(mockTx.refunds.update).not.toHaveBeenCalled();
    });
  });
});
