import { Test, TestingModule } from '@nestjs/testing';
import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { FinancePlatformWritesService } from './finance-platform-writes.service';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';

const U = 'user-1';
const T = 'tenant-1';

describe('FinancePlatformWritesService', () => {
  let service: FinancePlatformWritesService;
  let prisma: any;

  beforeEach(async () => {
    prisma = {
      profiles: { findUnique: jest.fn().mockResolvedValue({ tenant_id: T }) },
      fee_profiles: { create: jest.fn().mockResolvedValue({ id: 'fp-1' }) },
      subscription_plans: {
        findUnique: jest
          .fn()
          .mockResolvedValue({ id: 'p-1', tenant_id: T, name: 'Pro' }),
        deleteMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      subscription_invoices: {
        create: jest.fn().mockResolvedValue({ id: 'si-1' }),
        findFirst: jest
          .fn()
          .mockResolvedValue({ id: 'si-1', total_amount: 100 }),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      subscription_payments: {
        create: jest.fn().mockResolvedValue({ id: 'sp-1' }),
        aggregate: jest.fn().mockResolvedValue({ _sum: { amount: 100 } }),
      },
    };
    prisma.$transaction = jest.fn((cb: any) => cb(prisma));
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        FinancePlatformWritesService,
        { provide: PrismaService, useValue: prisma },
        { provide: AuditService, useValue: { log: jest.fn() } },
      ],
    }).compile();
    service = module.get(FinancePlatformWritesService);
  });

  afterEach(() => jest.clearAllMocks());

  it('createFeeProfile stores amount/is_mandatory in fee_structures jsonb', async () => {
    await service.createFeeProfile(U, {
      name: 'Tuition',
      amount: 15000,
      is_mandatory: true,
      school_id: 'sc-1',
    });
    const data = prisma.fee_profiles.create.mock.calls[0][0].data;
    expect(data).toMatchObject({ tenant_id: T, name: 'Tuition' });
    expect(data.fee_structures[0]).toEqual({
      amount: 15000,
      is_mandatory: true,
      school_id: 'sc-1',
    });
  });

  it('createFeeProfile throws Forbidden without a tenant', async () => {
    prisma.profiles.findUnique.mockResolvedValue(null);
    await expect(
      service.createFeeProfile(U, { name: 'x', amount: 1 }),
    ).rejects.toThrow(ForbiddenException);
  });

  it('deleteSubscriptionPlan deletes + audits, 404s when absent', async () => {
    expect(await service.deleteSubscriptionPlan('admin-1', 'p-1')).toEqual({
      success: true,
    });
    expect(prisma.subscription_plans.deleteMany).toHaveBeenCalledWith({
      where: { id: 'p-1' },
    });
    prisma.subscription_plans.findUnique.mockResolvedValueOnce(null);
    await expect(
      service.deleteSubscriptionPlan('admin-1', 'p-x'),
    ).rejects.toThrow(NotFoundException);
  });

  it('createTenantInvoice builds a subscription invoice for the tenant', async () => {
    const res = await service.createTenantInvoice(
      'tenant-9',
      { amount: 100, description: 'June', due_date: '2026-07-15' },
      1_700_000_000_000,
    );
    expect(res).toEqual({ invoiceId: 'si-1' });
    const data = prisma.subscription_invoices.create.mock.calls[0][0].data;
    expect(data).toMatchObject({
      tenant_id: 'tenant-9',
      amount: 100,
      total_amount: 100,
      status: 'pending',
      invoice_number: 'SUB-1700000000000',
    });
    expect(data.line_items[0]).toEqual({ description: 'June', amount: 100 });
    expect(data.due_date).toBeInstanceOf(Date);
  });

  it('recordSubscriptionPayment writes a tenant-scoped payment + settles a fully-covered invoice', async () => {
    const res = await service.recordSubscriptionPayment(U, 'si-1', {
      amount: 100,
      method: 'mpesa',
      transactionId: 'TX-9',
    });
    expect(res).toEqual({ paymentId: 'sp-1' });
    // invoice asserted in the caller's tenant
    expect(prisma.subscription_invoices.findFirst).toHaveBeenCalledWith({
      where: { id: 'si-1', tenant_id: T },
      select: { id: true, total_amount: true },
    });
    const pay = prisma.subscription_payments.create.mock.calls[0][0].data;
    expect(pay).toMatchObject({
      tenant_id: T,
      invoice_id: 'si-1',
      amount: 100,
      payment_method: 'mpesa',
      payment_reference: 'TX-9',
      status: 'completed',
    });
    // fully covered → invoice flips to paid with a paid_at stamp
    const upd = prisma.subscription_invoices.updateMany.mock.calls[0][0];
    expect(upd.where).toEqual({ id: 'si-1', tenant_id: T });
    expect(upd.data.status).toBe('paid');
    expect(upd.data.paid_at).toBeInstanceOf(Date);
  });

  it('recordSubscriptionPayment marks the invoice partial when not fully covered', async () => {
    prisma.subscription_payments.aggregate.mockResolvedValue({
      _sum: { amount: 40 },
    });
    await service.recordSubscriptionPayment(U, 'si-1', {
      amount: 40,
      method: 'cash',
    });
    const upd = prisma.subscription_invoices.updateMany.mock.calls[0][0];
    expect(upd.data.status).toBe('partial');
    expect(upd.data.paid_at).toBeNull();
  });

  it('recordSubscriptionPayment 404s for an invoice outside the caller tenant', async () => {
    prisma.subscription_invoices.findFirst.mockResolvedValue(null);
    await expect(
      service.recordSubscriptionPayment(U, 'si-x', { amount: 10, method: 'cash' }),
    ).rejects.toThrow(NotFoundException);
    expect(prisma.subscription_payments.create).not.toHaveBeenCalled();
  });

  it('recordSubscriptionPayment throws Forbidden without a tenant', async () => {
    prisma.profiles.findUnique.mockResolvedValue(null);
    await expect(
      service.recordSubscriptionPayment(U, 'si-1', { amount: 10, method: 'cash' }),
    ).rejects.toThrow(ForbiddenException);
  });
});
