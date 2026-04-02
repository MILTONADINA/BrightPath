import { Test, TestingModule } from '@nestjs/testing';
import { ForbiddenException, BadRequestException, NotFoundException } from '@nestjs/common';
import { PaymentsService } from './payments.service';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';

describe('PaymentsService', () => {
  let service: PaymentsService;
  const userId = 'user-1';
  const tenantId = 'tenant-1';

  const mockPrisma = {
    profiles: { findUnique: jest.fn() },
    payments: {
      findMany: jest.fn(),
      findFirst: jest.fn(),
      findUnique: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      groupBy: jest.fn(),
    },
    invoices: {
      findFirst: jest.fn(),
      update: jest.fn(),
    },
    payment_plans: { create: jest.fn() },
    payment_installments: { create: jest.fn() },
    $transaction: jest.fn((callback: any) => callback(mockPrisma)),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [PaymentsService, { provide: PrismaService, useValue: mockPrisma }, { provide: AuditService, useValue: { log: jest.fn() } }],
    }).compile();
    service = module.get<PaymentsService>(PaymentsService);
    jest.clearAllMocks();
    // Re-set $transaction after clearAllMocks
    mockPrisma.$transaction.mockImplementation((cb: any) => cb(mockPrisma));
  });

  it('should be defined', () => { expect(service).toBeDefined(); });

  // create
  it('create throws ForbiddenException when user has no tenant', async () => {
    mockPrisma.profiles.findUnique.mockResolvedValue({ tenant_id: null });
    await expect(service.create(userId, {} as any)).rejects.toThrow(ForbiddenException);
  });

  it('create rejects duplicate payment_reference (idempotency)', async () => {
    mockPrisma.profiles.findUnique.mockResolvedValue({ tenant_id: tenantId });
    mockPrisma.payments.findFirst.mockResolvedValue({ id: 'existing' });
    await expect(service.create(userId, { payment_reference: 'REF-001' } as any)).rejects.toThrow(BadRequestException);
  });

  it('create succeeds with unique reference', async () => {
    mockPrisma.profiles.findUnique.mockResolvedValue({ tenant_id: tenantId });
    mockPrisma.payments.findFirst.mockResolvedValue(null);
    mockPrisma.payments.create.mockResolvedValue({ id: 'p1', tenant_id: tenantId });
    const result = await service.create(userId, { payment_reference: 'REF-002', amount: 5000 } as any);
    expect(result.tenant_id).toBe(tenantId);
    expect(mockPrisma.payments.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ tenant_id: tenantId }),
      })
    );
  });

  // findAll
  it('findAll scopes to tenant', async () => {
    mockPrisma.profiles.findUnique.mockResolvedValue({ tenant_id: tenantId });
    mockPrisma.payments.findMany.mockResolvedValue([]);
    await service.findAll(userId);
    expect(mockPrisma.payments.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: expect.objectContaining({ tenant_id: tenantId }) })
    );
  });

  it('findAll returns empty array when user has no tenant', async () => {
    mockPrisma.profiles.findUnique.mockResolvedValue({ tenant_id: null });
    const result = await service.findAll(userId);
    expect(result).toEqual([]);
  });

  it('findAll filters by comma-separated status', async () => {
    mockPrisma.profiles.findUnique.mockResolvedValue({ tenant_id: tenantId });
    mockPrisma.payments.findMany.mockResolvedValue([]);
    await service.findAll(userId, undefined, 'pending,completed');
    expect(mockPrisma.payments.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ status: { in: ['pending', 'completed'] } }),
      })
    );
  });

  // reconcile
  it('reconcile throws NotFoundException for missing payment', async () => {
    mockPrisma.profiles.findUnique.mockResolvedValue({ tenant_id: tenantId });
    mockPrisma.payments.findFirst.mockResolvedValue(null);
    await expect(service.reconcile(userId, 'nonexistent', 'REC-001')).rejects.toThrow(NotFoundException);
  });

  it('reconcile returns idempotent response for already-completed payment', async () => {
    mockPrisma.profiles.findUnique.mockResolvedValue({ tenant_id: tenantId });
    mockPrisma.payments.findFirst.mockResolvedValue({ id: 'p1', status: 'completed', invoices: {} });
    const result = await service.reconcile(userId, 'p1', 'REC-001');
    expect(result).toEqual({ success: true, message: 'Payment already reconciled' });
    expect(mockPrisma.payments.update).not.toHaveBeenCalled();
  });

  it('reconcile throws BadRequestException for payment without invoice', async () => {
    mockPrisma.profiles.findUnique.mockResolvedValue({ tenant_id: tenantId });
    mockPrisma.payments.findFirst.mockResolvedValue({ id: 'p1', status: 'pending', invoices: null });
    await expect(service.reconcile(userId, 'p1', 'REC-001')).rejects.toThrow(BadRequestException);
  });

  it('reconcile updates payment and invoice correctly', async () => {
    mockPrisma.profiles.findUnique.mockResolvedValue({ tenant_id: tenantId });
    mockPrisma.payments.findFirst.mockResolvedValue({
      id: 'p1',
      status: 'pending',
      amount: 5000,
      invoices: { id: 'inv-1', amount_paid: 0, total_amount: 10000 },
    });
    mockPrisma.payments.update.mockResolvedValue({});
    mockPrisma.invoices.update.mockResolvedValue({});
    const result = await service.reconcile(userId, 'p1', 'REC-001');
    expect(result).toEqual({ success: true });
    expect(mockPrisma.payments.update).toHaveBeenCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ status: 'completed' }) })
    );
    expect(mockPrisma.invoices.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ amount_paid: 5000, status: 'partial' }),
      })
    );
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
});
