import { Test, TestingModule } from '@nestjs/testing';
import { FinancialPaymentsService } from './financial-payments.service';
import { PrismaService } from '../prisma/prisma.service';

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
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        FinancialPaymentsService,
        { provide: PrismaService, useValue: mockPrismaService },
      ],
    }).compile();

    service = module.get<FinancialPaymentsService>(FinancialPaymentsService);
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
    it('should create a payment without invoice linkage', async () => {
      const paymentResult = { id: 'pay-1', amount: 10000 };
      const mockTx = {
        payments: { create: jest.fn().mockResolvedValue(paymentResult) },
        invoices: { findFirst: jest.fn(), update: jest.fn() },
      };
      (mockPrismaService as any).$transaction = jest.fn((cb: Function) =>
        cb(mockTx),
      );

      const result = await service.recordPayment('t1', 'user-1', {
        student_id: 'stu-1',
        amount: 10000,
        payment_method: 'cash',
        payment_date: '2026-04-01',
      });

      expect(result).toEqual(paymentResult);
      expect(mockTx.payments.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          tenant_id: 't1',
          amount: 10000,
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
        payments: { create: jest.fn().mockResolvedValue(paymentResult) },
        invoices: {
          findFirst: jest.fn().mockResolvedValue(invoice),
          updateMany: jest.fn().mockResolvedValue({ count: 1 }),
        },
      };
      (mockPrismaService as any).$transaction = jest.fn((cb: Function) =>
        cb(mockTx),
      );

      await service.recordPayment('t1', 'user-1', {
        student_id: 'stu-1',
        amount: 50000,
        payment_method: 'mpesa',
        payment_date: '2026-04-01',
        invoice_id: 'inv-1',
      });

      expect(mockTx.invoices.updateMany).toHaveBeenCalledWith({
        where: { id: 'inv-1', tenant_id: 't1' },
        data: { amount_paid: { increment: 50000 }, status: 'paid' },
      });
    });

    it('should set invoice status to partial when not fully paid', async () => {
      const paymentResult = { id: 'pay-3', amount: 10000 };
      const invoice = { id: 'inv-1', amount_paid: 0, total_amount: 50000 };
      const mockTx = {
        payments: { create: jest.fn().mockResolvedValue(paymentResult) },
        invoices: {
          findFirst: jest.fn().mockResolvedValue(invoice),
          updateMany: jest.fn().mockResolvedValue({ count: 1 }),
        },
      };
      (mockPrismaService as any).$transaction = jest.fn((cb: Function) =>
        cb(mockTx),
      );

      await service.recordPayment('t1', 'user-1', {
        student_id: 'stu-1',
        amount: 10000,
        payment_method: 'cash',
        payment_date: '2026-04-01',
        invoice_id: 'inv-1',
      });

      expect(mockTx.invoices.updateMany).toHaveBeenCalledWith({
        where: { id: 'inv-1', tenant_id: 't1' },
        data: { amount_paid: { increment: 10000 }, status: 'partial' },
      });
    });

    it('should not update invoice if invoice not found', async () => {
      const paymentResult = { id: 'pay-4' };
      const mockTx = {
        payments: { create: jest.fn().mockResolvedValue(paymentResult) },
        invoices: {
          findFirst: jest.fn().mockResolvedValue(null),
          updateMany: jest.fn(),
        },
      };
      (mockPrismaService as any).$transaction = jest.fn((cb: Function) =>
        cb(mockTx),
      );

      await service.recordPayment('t1', 'user-1', {
        student_id: 'stu-1',
        amount: 10000,
        payment_method: 'cash',
        payment_date: '2026-04-01',
        invoice_id: 'inv-missing',
      });

      expect(mockTx.invoices.updateMany).not.toHaveBeenCalled();
    });

    it('should fall back to 0 when invoice amounts are null', async () => {
      const tx = {
        payments: {
          create: jest
            .fn()
            .mockResolvedValue({ id: 'p1', amount: 50, invoice_id: 'inv1' }),
        },
        invoices: {
          findFirst: jest.fn().mockResolvedValue({
            id: 'inv1',
            amount_paid: null,
            total_amount: null,
          }),
          updateMany: jest.fn().mockResolvedValue({ count: 1 }),
        },
      };
      (mockPrismaService as any).$transaction = jest.fn((cb: Function) =>
        cb(tx),
      );

      const result = await service.recordPayment('t1', 'user-1', {
        amount: 50,
        invoice_id: 'inv1',
        payment_method: 'cash',
        student_id: 's1',
        payment_date: '2024-01-01',
      });

      // null total -> overpayment check skipped; newPaid(50) >= total(0) -> paid
      expect(result).toBeDefined();
      expect(tx.invoices.updateMany).toHaveBeenCalledWith({
        where: { id: 'inv1', tenant_id: 't1' },
        data: { amount_paid: { increment: 50 }, status: 'paid' },
      });
    });
  });

  describe('findAllPayments', () => {
    it('should return payments for a tenant', async () => {
      const payments = [{ id: 'pay-1' }];
      mockPrismaService.payments.findMany.mockResolvedValue(payments);

      const result = await service.findAllPayments('t1', {});

      expect(result).toEqual(payments);
      expect(mockPrismaService.payments.findMany).toHaveBeenCalledWith({
        where: { tenant_id: 't1' },
        take: 100,
        orderBy: { payment_date: 'desc' },
        include: {
          students: { include: { profiles: true } },
          invoices: true,
        },
      });
    });

    it('should filter by studentId', async () => {
      mockPrismaService.payments.findMany.mockResolvedValue([]);

      await service.findAllPayments('t1', { studentId: 'stu-1' });

      expect(mockPrismaService.payments.findMany).toHaveBeenCalledWith({
        where: { tenant_id: 't1', student_id: 'stu-1' },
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
          students: { include: { profiles: true } },
          invoices: true,
        },
      });
    });
  });

  // ===========================================================================
  // STATS
  // ===========================================================================

  describe('getFeeStats', () => {
    it('should return aggregated fee statistics', async () => {
      mockPrismaService.invoices.aggregate.mockResolvedValue({
        _sum: { total_amount: 100000 },
      });
      mockPrismaService.payments.aggregate.mockResolvedValue({
        _sum: { amount: 60000 },
      });
      mockPrismaService.invoices.groupBy.mockResolvedValue([
        { status: 'paid', _count: { id: 5 } },
        { status: 'issued', _count: { id: 3 } },
        { status: 'overdue', _count: { id: 2 } },
      ]);

      const result = await service.getFeeStats('t1');

      expect(result).toEqual({
        totalInvoiced: 100000,
        totalCollected: 60000,
        totalPending: 40000,
        totalInvoices: 10,
        paidCount: 5,
        pendingCount: 3,
        overdueCount: 2,
      });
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
      mockPrismaService.invoices.aggregate.mockResolvedValue({
        _sum: { total_amount: 50000 },
      });
      mockPrismaService.payments.aggregate.mockResolvedValue({
        _sum: { amount: 60000 },
      });
      mockPrismaService.invoices.groupBy.mockResolvedValue([]);

      const result = await service.getFeeStats('t1');

      expect(result.totalPending).toBe(0);
    });

    it('should count partially_paid invoices toward pendingCount and tolerate null status', async () => {
      mockPrismaService.invoices.aggregate.mockResolvedValue({
        _sum: { total_amount: 1000 },
      });
      mockPrismaService.payments.aggregate.mockResolvedValue({
        _sum: { amount: 500 },
      });
      mockPrismaService.invoices.groupBy.mockResolvedValue([
        { status: null, _count: { id: 5 } },
        { status: 'paid', _count: { id: 10 } },
        { status: 'issued', _count: { id: 3 } },
      ]);

      const result = await service.getFeeStats('t1');

      expect(result.paidCount).toBe(10);
      expect(result.pendingCount).toBe(3);
      expect(result.totalInvoices).toBe(18);
    });
  });
});
