import { Test, TestingModule } from '@nestjs/testing';
import {
  NotFoundException,
  BadRequestException,
  ConflictException,
} from '@nestjs/common';
import { RefundsWorkflowService } from './refunds-workflow.service';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';

// FR-027 stale-approval headroom is proved in refund-approval-separation.fr-027.spec.ts.
jest.mock('./refund-approval-headroom.helper', () => ({
  assertRefundApprovalCurrent: jest.fn().mockResolvedValue(undefined),
}));
jest.mock('./finance-exact-relation-guard.helper', () => ({
  lockFinanceTenantWriter: jest.fn().mockResolvedValue(undefined),
  lockAndAssertInvoiceRelations: jest.fn().mockResolvedValue(undefined),
  lockAndAssertPaymentRelations: jest.fn().mockResolvedValue(undefined),
}));

describe('RefundsWorkflowService', () => {
  let service: RefundsWorkflowService;

  const tenantId = 'tenant-1';
  const userId = 'user-1';
  const approverId = 'approver-1';

  // Transaction mock helper — the callback receives the same mock prisma
  const mockTx = {
    $queryRaw: jest.fn(),
    audit_logs: { create: jest.fn().mockResolvedValue({ id: 'audit-1' }) },
    refunds: {
      aggregate: jest.fn(),
      findFirst: jest.fn(),
      update: jest.fn(),
      updateMany: jest.fn(),
    },
    invoices: {
      findFirst: jest.fn(),
      update: jest.fn(),
      updateMany: jest.fn(),
    },
    // R79: process() now also flips the PAYMENT to 'refunded' (so the gateway
    // refund endpoint cannot disburse the same money a second time).
    payments: {
      findFirst: jest.fn(),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
    credit_notes: {
      create: jest.fn(),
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
        RefundsWorkflowService,
        { provide: PrismaService, useValue: mockPrisma },
        { provide: AuditService, useValue: mockAuditService },
      ],
    }).compile();

    service = module.get<RefundsWorkflowService>(RefundsWorkflowService);
    jest.clearAllMocks();
    mockTx.$queryRaw.mockImplementation(
      async (query: { text?: string; sql?: string }) => {
        const text = query.text ?? query.sql ?? '';
        if (text.includes('FROM public.payment_allocations')) return [];
        if (text.includes('AS poisoned')) return [{ poisoned: false }];
        return [{ id: 'ref-1', payment_id: 'pay-1' }];
      },
    );
    mockTx.payments.findFirst.mockImplementation(async () => {
      const loadedRefund =
        await mockTx.refunds.findFirst.mock.results[0]?.value;
      return {
        id: loadedRefund?.payment_id ?? 'pay-1',
        amount: loadedRefund?.payments?.amount ?? 10000,
        status: loadedRefund?.payments?.status ?? 'completed',
        invoice_id: loadedRefund?.payments?.invoice_id ?? null,
        payment_method: loadedRefund?.payments?.payment_method ?? 'cash',
        metadata: loadedRefund?.payments?.metadata ?? null,
      };
    });
    mockTx.refunds.aggregate.mockImplementation(async () => {
      const loadedRefund =
        await mockTx.refunds.findFirst.mock.results[0]?.value;
      return { _sum: { amount: loadedRefund?.amount ?? 0 } };
    });
    mockTx.credit_notes.create.mockResolvedValue({ id: 'credit-note-1' });
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  // ====================================================================
  // approve
  // ====================================================================

  describe('approve', () => {
    it('treats a refund outside the authorizing school scope as not found', async () => {
      mockPrisma.refunds.findFirst.mockResolvedValue(null);
      const actorScope = {
        tenantWide: false,
        organizationIds: ['school-a'],
      };

      await expect(
        service.approve('school-b-refund', tenantId, approverId, actorScope),
      ).rejects.toThrow(NotFoundException);
      expect(mockPrisma.refunds.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            id: 'school-b-refund',
            tenant_id: tenantId,
            payments: expect.objectContaining({ is: expect.any(Object) }),
          }),
        }),
      );
      expect(mockPrisma.refunds.updateMany).not.toHaveBeenCalled();
    });

    it('should approve a pending refund (compare-and-set) and audit log', async () => {
      mockPrisma.refunds.findFirst
        .mockResolvedValueOnce({
          id: 'ref-1',
          status: 'pending',
          student_id: 'student-1',
          payments: { student_id: 'student-1' },
        }) // load
        .mockResolvedValueOnce({ id: 'ref-1', status: 'approved' }); // re-read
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

    it('rolls the approval back when its audit row cannot be written', async () => {
      mockPrisma.refunds.findFirst
        .mockResolvedValueOnce({
          id: 'ref-1',
          status: 'pending',
          student_id: 'student-1',
          payments: { student_id: 'student-1' },
        })
        .mockResolvedValueOnce({ id: 'ref-1', status: 'approved' });
      mockPrisma.refunds.updateMany.mockResolvedValue({ count: 1 });
      mockTx.audit_logs.create.mockRejectedValueOnce(new Error('audit down'));

      await expect(
        service.approve('ref-1', tenantId, approverId),
      ).rejects.toThrow('audit down');
      expect(mockAuditService.log).not.toHaveBeenCalled();
    });

    it('rolls the rejection back when its audit row cannot be written', async () => {
      mockPrisma.refunds.findFirst
        .mockResolvedValueOnce({
          id: 'ref-1',
          status: 'pending',
          reason: 'r',
          student_id: 'student-1',
          payments: { student_id: 'student-1' },
        })
        .mockResolvedValueOnce({ id: 'ref-1', status: 'rejected' });
      mockPrisma.refunds.updateMany.mockResolvedValue({ count: 1 });
      mockTx.audit_logs.create.mockRejectedValueOnce(new Error('audit down'));

      await expect(
        service.reject('ref-1', tenantId, approverId, 'no'),
      ).rejects.toThrow('audit down');
      expect(mockAuditService.log).not.toHaveBeenCalled();
    });

    it('throws 409 when a concurrent request already decided the refund', async () => {
      mockPrisma.refunds.findFirst.mockResolvedValue({
        id: 'ref-1',
        status: 'pending',
        student_id: 'student-1',
        payments: { student_id: 'student-1' },
      });
      mockPrisma.refunds.updateMany.mockResolvedValue({ count: 0 });

      await expect(
        service.approve('ref-1', tenantId, approverId),
      ).rejects.toThrow(ConflictException);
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
    it('should reject a pending refund (compare-and-set)', async () => {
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

    it('throws 409 when a concurrent request already decided the refund', async () => {
      mockPrisma.refunds.findFirst.mockResolvedValue({
        id: 'ref-1',
        status: 'pending',
        reason: 'Original reason',
        student_id: 'student-1',
        payments: { student_id: 'student-1' },
      });
      mockPrisma.refunds.updateMany.mockResolvedValue({ count: 0 });

      await expect(
        service.reject('ref-1', tenantId, approverId),
      ).rejects.toThrow(ConflictException);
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
    it('rejects a legacy provider-backed row before any ledger mutation', async () => {
      mockTx.refunds.findFirst.mockResolvedValue({
        id: 'ref-stripe',
        status: 'approved',
        amount: '40.00',
        payment_id: 'pay-stripe',
        refund_method: 'stripe',
        payments: { status: 'completed' },
      });

      await expect(
        service.process('ref-stripe', tenantId, userId),
      ).rejects.toThrow(/cannot be marked processed/i);
      expect(mockTx.payments.findFirst).not.toHaveBeenCalled();
      expect(mockTx.refunds.updateMany).not.toHaveBeenCalled();
      expect(mockTx.invoices.updateMany).not.toHaveBeenCalled();
    });

    beforeEach(() => {
      // Default: the atomic approved→processed claim succeeds (1 row).
      mockTx.refunds.updateMany.mockResolvedValue({ count: 1 });
    });

    it('should process an approved refund and audit log', async () => {
      const refund = {
        id: 'ref-1',
        status: 'approved',
        amount: 5000,
        payment_id: 'pay-1',
        payments: {},
      };
      // First read = the approved refund (+payments); re-read after the claim
      // returns the now-processed row that is returned to the caller.
      mockTx.refunds.findFirst
        .mockResolvedValueOnce(refund)
        .mockResolvedValueOnce({ ...refund, status: 'processed' });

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

    it('throws and does not reverse the invoice when a concurrent request already processed it', async () => {
      const refund = {
        id: 'ref-9',
        status: 'approved',
        amount: 300,
        payment_id: 'pay-9',
        payments: { invoice_id: 'inv-9' },
      };
      mockTx.refunds.findFirst.mockResolvedValue(refund);
      // The concurrent winner already flipped approved→processed; our claim
      // matches 0 rows, so we must bail BEFORE touching the invoice.
      mockTx.refunds.updateMany.mockResolvedValue({ count: 0 });

      await expect(service.process('ref-9', tenantId, userId)).rejects.toThrow(
        BadRequestException,
      );
      expect(mockTx.invoices.findFirst).not.toHaveBeenCalled();
      expect(mockTx.invoices.updateMany).not.toHaveBeenCalled();
    });

    it('reverses the linked invoice paid amount with an atomic decrement and recomputes status from the post-decrement total', async () => {
      const refund = {
        id: 'ref-1',
        status: 'approved',
        amount: 300,
        payment_id: 'pay-1',
        payments: { invoice_id: 'inv-1' },
      };
      mockTx.refunds.findFirst.mockResolvedValue(refund);
      mockTx.refunds.update.mockResolvedValue({
        ...refund,
        status: 'processed',
      });
      // Atomic decrement claims the row (paid 1000 >= 300).
      mockTx.invoices.updateMany.mockResolvedValue({ count: 1 });
      // setInvoiceStatusFromCurrentPaid re-reads the POST-decrement total: 700/1000.
      mockTx.invoices.findFirst.mockResolvedValue({
        amount_paid: 700,
        total_amount: 1000,
      });

      await service.process('ref-1', tenantId, userId);

      expect(mockTx.invoices.updateMany).toHaveBeenNthCalledWith(1, {
        where: {
          id: 'inv-1',
          tenant_id: tenantId,
          amount_paid: { gte: '300.00' },
        },
        data: { amount_paid: { decrement: '300.00' } },
      });
      // 700 of 1000 -> partial, derived from the re-read (not the pre-read).
      expect(mockTx.invoices.updateMany).toHaveBeenNthCalledWith(2, {
        where: { id: 'inv-1', tenant_id: tenantId, deleted_at: null },
        data: expect.objectContaining({ status: 'partial' }),
      });
    });

    it('marks the invoice pending when fully refunded (post-decrement paid is 0)', async () => {
      mockTx.refunds.findFirst.mockResolvedValue({
        id: 'ref-2',
        status: 'approved',
        amount: 1000,
        payment_id: 'pay-2',
        payments: { invoice_id: 'inv-2' },
      });
      mockTx.refunds.update.mockResolvedValue({ status: 'processed' });
      mockTx.invoices.updateMany.mockResolvedValue({ count: 1 });
      mockTx.invoices.findFirst.mockResolvedValue({
        amount_paid: 0,
        total_amount: 1000,
      });

      await service.process('ref-2', tenantId, userId);

      expect(mockTx.invoices.updateMany).toHaveBeenNthCalledWith(2, {
        where: { id: 'inv-2', tenant_id: tenantId, deleted_at: null },
        data: expect.objectContaining({ status: 'pending' }),
      });
    });

    it('R10-09: a concurrent credit landing during the refund keeps the status correct (paid), not a stale pending/partial', async () => {
      // The refund reverses 300, but a concurrent payment credited 1300 to the
      // same 1000 invoice between the start-of-tx read and the decrement. The
      // OLD absolute write computed status from the pre-read snapshot and would
      // have stamped a stale value; the fix re-reads AFTER the atomic decrement
      // (post-decrement total 1000 of 1000) → paid.
      mockTx.refunds.findFirst.mockResolvedValue({
        id: 'ref-5',
        status: 'approved',
        amount: 300,
        payment_id: 'pay-5',
        payments: { invoice_id: 'inv-5' },
      });
      mockTx.refunds.update.mockResolvedValue({ status: 'processed' });
      mockTx.invoices.updateMany.mockResolvedValue({ count: 1 });
      // POST-decrement re-read sees the TRUE serialized total: 1300 - 300 = 1000.
      mockTx.invoices.findFirst.mockResolvedValue({
        amount_paid: 1000,
        total_amount: 1000,
      });

      await service.process('ref-5', tenantId, userId);

      expect(mockTx.invoices.updateMany).toHaveBeenNthCalledWith(2, {
        where: { id: 'inv-5', tenant_id: tenantId, deleted_at: null },
        data: expect.objectContaining({ status: 'paid' }),
      });
      // Never a stale partial/pending.
      expect(mockTx.invoices.updateMany).not.toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ status: 'partial' }),
        }),
      );
      expect(mockTx.invoices.updateMany).not.toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ status: 'pending' }),
        }),
      );
    });

    // R79: an attempted-but-failed reversal now BLOCKS the refund. Committing it
    // as 'processed' is exactly how cash left the school while the invoice still
    // read "paid" — the tx rolls back so the operator sees the inconsistency.
    it('R79: REFUSES to process when the linked invoice decrement claims no row', async () => {
      mockTx.refunds.findFirst.mockResolvedValue({
        id: 'ref-4',
        status: 'approved',
        amount: 1000,
        payment_id: 'pay-4',
        payments: { invoice_id: 'inv-4' },
      });
      mockTx.refunds.update.mockResolvedValue({ status: 'processed' });
      // amount_paid < refundAmount → the `gte` guard matches 0 rows.
      mockTx.invoices.updateMany.mockResolvedValue({ count: 0 });

      await expect(service.process('ref-4', tenantId, userId)).rejects.toThrow(
        /could not be reversed/i,
      );

      // Decrement attempted once; status recompute (findFirst) never runs, and
      // the payment is NOT flipped because the whole tx is rejected.
      expect(mockTx.invoices.updateMany).toHaveBeenCalledTimes(1);
      expect(mockTx.invoices.findFirst).not.toHaveBeenCalled();
    });

    it('keeps a PARTIAL payment completed and records its cumulative manual refund', async () => {
      mockTx.refunds.findFirst.mockResolvedValue({
        id: 'ref-7',
        status: 'approved',
        amount: 250,
        payment_id: 'pay-7',
        payments: {
          amount: 1000,
          status: 'completed',
          invoice_id: 'inv-7',
          metadata: { provider: 'cash' },
        },
      });
      mockTx.invoices.updateMany.mockResolvedValue({ count: 1 });
      mockTx.invoices.findFirst.mockResolvedValue({
        amount_paid: 750,
        total_amount: 1000,
      });

      await service.process('ref-7', tenantId, userId);

      expect(mockTx.payments.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            id: 'pay-7',
            tenant_id: tenantId,
            status: 'completed',
          }),
          data: expect.objectContaining({
            status: 'completed',
            metadata: expect.objectContaining({
              provider: 'cash',
              manual_refunded_amount: '250.00',
            }),
          }),
        }),
      );
      expect(mockTx.$queryRaw).toHaveBeenCalledTimes(4);
      const rawSql = (call: unknown[]) => {
        const query = call[0] as {
          sql?: string;
          join?: (separator: string) => string;
        };
        return query.sql ?? query.join?.(' ') ?? '';
      };
      expect(rawSql(mockTx.$queryRaw.mock.calls[0])).toContain('FROM refunds');
      expect(rawSql(mockTx.$queryRaw.mock.calls[1])).toContain('SELECT EXISTS');
      expect(rawSql(mockTx.$queryRaw.mock.calls[2])).toContain('FROM payments');
      expect(rawSql(mockTx.$queryRaw.mock.calls[3])).toContain(
        'FROM public.payment_allocations',
      );
      expect(mockTx.refunds.aggregate).toHaveBeenCalledWith({
        _sum: { amount: true },
        where: {
          tenant_id: tenantId,
          payment_id: 'pay-7',
          status: 'processed',
          deleted_at: null,
        },
      });
    });

    it('terminalizes the payment only when cumulative processed refunds equal the capture', async () => {
      mockTx.refunds.findFirst.mockResolvedValue({
        id: 'ref-full',
        status: 'approved',
        amount: 400,
        payment_id: 'pay-full',
        payments: {
          amount: 1000,
          status: 'completed',
          invoice_id: 'inv-full',
          payment_method: 'stripe',
          metadata: {
            manual_refund_version: 'v1',
            manual_refund_representation: 'direct_v1',
            manual_refunded_amount: '200.00',
            manual_refund_allocations: [
              { invoice_id: 'inv-full', amount: '200.00' },
            ],
            stripe_financial_version: 'v1',
            refunded_amount: '400.00',
            stripe_disputed_amount: '0.00',
          },
        },
      });
      mockTx.refunds.aggregate.mockResolvedValue({
        _sum: { amount: 600 },
      });
      mockTx.invoices.updateMany.mockResolvedValue({ count: 1 });
      mockTx.invoices.findFirst.mockResolvedValue({
        amount_paid: 0,
        total_amount: 1000,
      });

      await service.process('ref-full', tenantId, userId);

      expect(mockTx.payments.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            status: 'refunded',
            metadata: expect.objectContaining({
              refunded_amount: '400.00',
              manual_refunded_amount: '600.00',
            }),
          }),
        }),
      );
    });

    it('creates an active credit note atomically for a credit_note refund', async () => {
      mockTx.refunds.findFirst.mockResolvedValue({
        id: 'ref-credit',
        status: 'approved',
        amount: 125.5,
        payment_id: 'pay-credit',
        student_id: 'student-1',
        currency: 'KES',
        refund_method: 'credit_note',
        reason: 'Retain funds as family credit',
        payments: {
          amount: 500,
          status: 'completed',
          invoice_id: null,
          metadata: null,
          student_id: 'student-1',
        },
      });

      await service.process('ref-credit', tenantId, userId);

      expect(mockTx.credit_notes.create).toHaveBeenCalledTimes(1);
      expect(mockTx.credit_notes.create).toHaveBeenCalledWith({
        data: {
          tenant_id: tenantId,
          student_id: 'student-1',
          refund_id: 'ref-credit',
          amount: '125.50',
          remaining_balance: '125.50',
          currency: 'KES',
          reason: 'Retain funds as family credit',
          status: 'active',
          created_by: userId,
        },
      });
    });

    it('rolls back before ledger reversal when credit-note creation fails', async () => {
      mockTx.refunds.findFirst.mockResolvedValue({
        id: 'ref-credit-fail',
        status: 'approved',
        amount: 50,
        payment_id: 'pay-credit',
        student_id: 'student-1',
        currency: 'USD',
        refund_method: 'credit_note',
        reason: 'Return as credit',
        payments: {
          amount: 500,
          status: 'completed',
          invoice_id: 'inv-1',
          metadata: null,
          student_id: 'student-1',
        },
      });
      mockTx.credit_notes.create.mockRejectedValue(new Error('write failed'));

      await expect(
        service.process('ref-credit-fail', tenantId, userId),
      ).rejects.toThrow('write failed');
      expect(mockTx.invoices.updateMany).not.toHaveBeenCalled();
      expect(mockTx.payments.updateMany).not.toHaveBeenCalled();
    });

    it('R79: reverses across the RECORDED multi-invoice split, not just invoice #1', async () => {
      mockTx.refunds.findFirst.mockResolvedValue({
        id: 'ref-8',
        status: 'approved',
        amount: 5000,
        payment_id: 'pay-8',
        payments: {
          invoice_id: 'inv-A',
          metadata: {
            invoice_allocations: [
              { invoice_id: 'inv-A', amount: 3000 },
              { invoice_id: 'inv-B', amount: 2000 },
            ],
          },
        },
      });
      mockTx.invoices.updateMany.mockResolvedValue({ count: 1 });
      mockTx.invoices.findFirst.mockResolvedValue({
        amount_paid: 0,
        total_amount: 3000,
      });

      await service.process('ref-8', tenantId, userId);

      // BOTH invoices reversed, each by its own allocated share. (Filter to the
      // DECREMENT calls — setInvoiceStatusFromCurrentPaid also uses updateMany
      // to write the recomputed status.)
      const targets = mockTx.invoices.updateMany.mock.calls
        .filter((c) => c[0]?.data?.amount_paid?.decrement !== undefined)
        .map((c) => [c[0].where.id, c[0].data.amount_paid.decrement]);
      expect(targets).toEqual(
        expect.arrayContaining([
          ['inv-A', '3000.00'],
          ['inv-B', '2000.00'],
        ]),
      );
    });

    it('persists exact per-invoice refund allocation state for later partials', async () => {
      mockTx.refunds.findFirst.mockResolvedValue({
        id: 'ref-split-partial',
        status: 'approved',
        amount: 0.5,
        payment_id: 'pay-split-partial',
        payments: {
          amount: 1,
          status: 'completed',
          invoice_id: 'inv-A',
          metadata: {
            invoice_allocations: [
              { invoice_id: 'inv-A', amount: 0.01 },
              { invoice_id: 'inv-B', amount: 0.99 },
            ],
          },
        },
      });
      mockTx.invoices.updateMany.mockResolvedValue({ count: 1 });
      mockTx.invoices.findFirst.mockResolvedValue({
        amount_paid: 0,
        total_amount: 1,
      });

      await service.process('ref-split-partial', tenantId, userId);

      expect(mockTx.payments.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            metadata: expect.objectContaining({
              manual_refund_allocations: [
                { invoice_id: 'inv-A', amount: '0.01' },
                { invoice_id: 'inv-B', amount: '0.49' },
              ],
            }),
          }),
        }),
      );
    });

    it('does not touch any invoice when the payment is not linked to one', async () => {
      mockTx.refunds.findFirst.mockResolvedValue({
        id: 'ref-3',
        status: 'approved',
        amount: 500,
        payment_id: 'pay-3',
        payments: {},
      });
      mockTx.refunds.update.mockResolvedValue({ status: 'processed' });

      await service.process('ref-3', tenantId, userId);

      expect(mockTx.invoices.findFirst).not.toHaveBeenCalled();
      expect(mockTx.invoices.updateMany).not.toHaveBeenCalled();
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
});
