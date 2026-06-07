import { Test, TestingModule } from '@nestjs/testing';
import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { FinancePlatformWritesService } from './finance-platform-writes.service';
import { PrismaService } from '../prisma/prisma.service';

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
        deleteMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      subscription_invoices: {
        create: jest.fn().mockResolvedValue({ id: 'si-1' }),
      },
    };
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        FinancePlatformWritesService,
        { provide: PrismaService, useValue: prisma },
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

  it('deleteSubscriptionPlan 404s when nothing matched', async () => {
    expect(await service.deleteSubscriptionPlan('p-1')).toEqual({
      success: true,
    });
    prisma.subscription_plans.deleteMany.mockResolvedValueOnce({ count: 0 });
    await expect(service.deleteSubscriptionPlan('p-x')).rejects.toThrow(
      NotFoundException,
    );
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
});
