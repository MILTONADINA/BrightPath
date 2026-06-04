import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException, BadRequestException } from '@nestjs/common';
import { RefundsWorkflowService } from './refunds-workflow.service';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';

describe('RefundsWorkflowService', () => {
  let service: RefundsWorkflowService;

  const tenantId = 'tenant-1';
  const userId = 'user-1';
  const approverId = 'approver-1';

  // Transaction mock helper — the callback receives the same mock prisma
  const mockTx = {
    refunds: {
      findFirst: jest.fn(),
      update: jest.fn(),
      updateMany: jest.fn(),
    },
    invoices: {
      findFirst: jest.fn(),
      update: jest.fn(),
    },
  };

  const mockPrisma = {
    $transaction: jest.fn((cb: (tx: typeof mockTx) => Promise<unknown>) =>
      cb(mockTx),
    ),
    refunds: {
      findFirst: jest.fn(),
      update: jest.fn(),
    },
  };

  const mockAuditService = {
    log: jest.fn(),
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
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  // ====================================================================
  // approve
  // ====================================================================

  describe('approve', () => {
    it('should approve a pending refund and audit log', async () => {
      mockPrisma.refunds.findFirst.mockResolvedValue({
        id: 'ref-1',
        status: 'pending',
      });
      mockPrisma.refunds.update.mockResolvedValue({
        id: 'ref-1',
        status: 'approved',
      });

      const result = await service.approve('ref-1', tenantId, approverId);

      expect(result.status).toBe('approved');
      expect(mockPrisma.refunds.update).toHaveBeenCalledWith({
        where: { id: 'ref-1' },
        data: expect.objectContaining({
          status: 'approved',
          approved_by: approverId,
        }),
      });
      expect(mockAuditService.log).toHaveBeenCalledWith(
        expect.objectContaining({
          tenantId,
          userId: approverId,
          action: 'UPDATE',
          resourceType: 'Refund',
          resourceId: 'ref-1',
        }),
      );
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
      mockPrisma.refunds.findFirst.mockResolvedValue({
        id: 'ref-1',
        status: 'pending',
        reason: 'Original reason',
      });
      mockPrisma.refunds.update.mockResolvedValue({
        id: 'ref-1',
        status: 'rejected',
      });

      const result = await service.reject(
        'ref-1',
        tenantId,
        approverId,
        'Insufficient documentation',
      );

      expect(result.status).toBe('rejected');
      expect(mockPrisma.refunds.update).toHaveBeenCalledWith({
        where: { id: 'ref-1' },
        data: expect.objectContaining({
          status: 'rejected',
          approved_by: approverId,
          reason: 'Original reason | Rejection: Insufficient documentation',
        }),
      });
      expect(mockAuditService.log).toHaveBeenCalledWith(
        expect.objectContaining({
          changes: expect.objectContaining({
            action: 'reject',
            rejectionReason: 'Insufficient documentation',
          }),
        }),
      );
    });

    it('should keep original reason when no rejection reason given', async () => {
      mockPrisma.refunds.findFirst.mockResolvedValue({
        id: 'ref-1',
        status: 'pending',
        reason: 'Original reason',
      });
      mockPrisma.refunds.update.mockResolvedValue({
        id: 'ref-1',
        status: 'rejected',
      });

      await service.reject('ref-1', tenantId, approverId);

      expect(mockPrisma.refunds.update).toHaveBeenCalledWith({
        where: { id: 'ref-1' },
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
        where: { id: 'ref-1', tenant_id: tenantId, status: 'approved' },
        data: expect.objectContaining({
          status: 'processed',
          processed_date: expect.any(Date),
        }),
      });
      expect(mockAuditService.log).toHaveBeenCalledWith(
        expect.objectContaining({
          changes: expect.objectContaining({ action: 'process', amount: 5000 }),
        }),
      );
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
      expect(mockTx.invoices.update).not.toHaveBeenCalled();
    });

    it('reverses the linked invoice paid amount and recomputes status', async () => {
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
      mockTx.invoices.findFirst.mockResolvedValue({
        id: 'inv-1',
        amount_paid: 1000,
        total_amount: 1000,
        status: 'paid',
      });
      mockTx.invoices.update.mockResolvedValue({});

      await service.process('ref-1', tenantId, userId);

      // 1000 paid - 300 refunded = 700 of 1000 -> partial
      expect(mockTx.invoices.update).toHaveBeenCalledWith({
        where: { id: 'inv-1' },
        data: { amount_paid: 700, status: 'partial' },
      });
    });

    it('marks the invoice pending when fully refunded (paid drops to 0)', async () => {
      mockTx.refunds.findFirst.mockResolvedValue({
        id: 'ref-2',
        status: 'approved',
        amount: 1000,
        payment_id: 'pay-2',
        payments: { invoice_id: 'inv-2' },
      });
      mockTx.refunds.update.mockResolvedValue({ status: 'processed' });
      mockTx.invoices.findFirst.mockResolvedValue({
        id: 'inv-2',
        amount_paid: 1000,
        total_amount: 1000,
        status: 'paid',
      });
      mockTx.invoices.update.mockResolvedValue({});

      await service.process('ref-2', tenantId, userId);

      expect(mockTx.invoices.update).toHaveBeenCalledWith({
        where: { id: 'inv-2' },
        data: { amount_paid: 0, status: 'pending' },
      });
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
      expect(mockTx.invoices.update).not.toHaveBeenCalled();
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
      });

      await expect(service.process('ref-1', tenantId, userId)).rejects.toThrow(
        BadRequestException,
      );
    });
  });
});
