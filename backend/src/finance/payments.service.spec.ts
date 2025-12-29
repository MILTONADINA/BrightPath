import { Test, TestingModule } from '@nestjs/testing';
import { PaymentsService } from './payments.service';
import { PrismaService } from '../prisma/prisma.service';

describe('PaymentsService', () => {
  let service: PaymentsService;

  const mockPrismaService = {
    payment: {
      findMany: jest.fn(),
      findUnique: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
    },
    invoice: {
      update: jest.fn(),
    },
    $transaction: jest.fn((callback) => callback(mockPrismaService)),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        PaymentsService,
        {
          provide: PrismaService,
          useValue: mockPrismaService,
        },
      ],
    }).compile();

    service = module.get<PaymentsService>(PaymentsService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('recordPayment', () => {
    it('should record a payment and update invoice', async () => {
      const paymentDto = {
        invoiceId: 'inv-123',
        amount: 5000,
        paymentMethod: 'mpesa',
        transactionRef: 'TXN-001',
      };

      const createdPayment = { id: '1', ...paymentDto, status: 'completed' };

      mockPrismaService.payment.create.mockResolvedValue(createdPayment);
      mockPrismaService.invoice.update.mockResolvedValue({
        id: 'inv-123',
        status: 'paid',
      });

      const result = await service.recordPayment(paymentDto);

      expect(result).toBeDefined();
      expect(result.status).toBe('completed');
    });
  });

  describe('findByInvoice', () => {
    it('should return all payments for an invoice', async () => {
      const mockPayments = [
        { id: '1', amount: 3000, paymentMethod: 'mpesa' },
        { id: '2', amount: 2000, paymentMethod: 'bank_transfer' },
      ];

      mockPrismaService.payment.findMany.mockResolvedValue(mockPayments);

      const result = await service.findByInvoice('inv-123');

      expect(result).toHaveLength(2);
      expect(result[0].amount + result[1].amount).toBe(5000);
    });
  });

  describe('processRefund', () => {
    it('should process a refund', async () => {
      const refundedPayment = {
        id: '1',
        status: 'refunded',
        refundedAt: new Date(),
      };

      mockPrismaService.payment.update.mockResolvedValue(refundedPayment);

      const result = await service.processRefund('1', 'Customer requested');

      expect(result.status).toBe('refunded');
    });
  });

  describe('getPaymentsByMethod', () => {
    it('should return payments grouped by method', async () => {
      const mockPayments = [
        { paymentMethod: 'mpesa', amount: 5000 },
        { paymentMethod: 'mpesa', amount: 3000 },
        { paymentMethod: 'bank_transfer', amount: 10000 },
      ];

      mockPrismaService.payment.findMany.mockResolvedValue(mockPayments);

      const result = await service.getPaymentsByMethod('tenant-123');

      expect(result).toBeDefined();
    });
  });

  describe('validateMpesaCallback', () => {
    it('should validate M-Pesa callback and update payment', async () => {
      const callback = {
        TransactionType: 'Pay Bill',
        TransID: 'OKP12345',
        TransAmount: 5000,
        ResultCode: '0',
      };

      mockPrismaService.payment.update.mockResolvedValue({
        id: '1',
        status: 'completed',
      });

      const result = await service.validateMpesaCallback(callback);

      expect(result.success).toBe(true);
    });

    it('should handle failed M-Pesa transaction', async () => {
      const callback = {
        TransactionType: 'Pay Bill',
        TransID: 'OKP12345',
        TransAmount: 5000,
        ResultCode: '1032', // Failed
      };

      mockPrismaService.payment.update.mockResolvedValue({
        id: '1',
        status: 'failed',
      });

      const result = await service.validateMpesaCallback(callback);

      expect(result.success).toBe(false);
    });
  });
});
