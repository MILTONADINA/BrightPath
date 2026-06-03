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
    it('should process an approved refund and audit log', async () => {
      const refund = {
        id: 'ref-1',
        status: 'approved',
        amount: 5000,
        payment_id: 'pay-1',
        payments: {},
      };
      mockTx.refunds.findFirst.mockResolvedValue(refund);
      mockTx.refunds.update.mockResolvedValue({
        ...refund,
        status: 'processed',
      });

      const result = await service.process('ref-1', tenantId, userId);

      expect(result.status).toBe('processed');
      expect(mockTx.refunds.update).toHaveBeenCalledWith({
        where: { id: 'ref-1' },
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
