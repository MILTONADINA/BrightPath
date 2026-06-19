import { Test, TestingModule } from '@nestjs/testing';
import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { BillingPaymentMethodsService } from './billing-payment-methods.service';
import { PrismaService } from '../prisma/prisma.service';

const U = 'user-1';
const T = 'tenant-1';

describe('BillingPaymentMethodsService', () => {
  let service: BillingPaymentMethodsService;
  let prisma: {
    profiles: { findUnique: jest.Mock };
    tenant_payment_methods: {
      updateMany: jest.Mock;
      findFirst: jest.Mock;
      update: jest.Mock;
    };
    $transaction: jest.Mock;
  };

  beforeEach(async () => {
    prisma = {
      profiles: { findUnique: jest.fn().mockResolvedValue({ tenant_id: T }) },
      tenant_payment_methods: {
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
        findFirst: jest.fn().mockResolvedValue({ id: 'pm-1' }),
        update: jest.fn().mockResolvedValue({ id: 'pm-1' }),
      },
      $transaction: jest.fn().mockResolvedValue([]),
    };
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        BillingPaymentMethodsService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    service = module.get(BillingPaymentMethodsService);
  });

  afterEach(() => jest.clearAllMocks());

  it('remove soft-deletes scoped to the tenant', async () => {
    const res = await service.remove(U, 'pm-1');
    const arg = prisma.tenant_payment_methods.updateMany.mock.calls[0][0];
    expect(arg.where).toEqual({ id: 'pm-1', tenant_id: T, deleted_at: null });
    expect(arg.data.deleted_at).toBeInstanceOf(Date);
    expect(res).toEqual({ success: true });
  });

  it('remove 404s when nothing matched the tenant', async () => {
    prisma.tenant_payment_methods.updateMany.mockResolvedValueOnce({
      count: 0,
    });
    await expect(service.remove(U, 'pm-x')).rejects.toThrow(NotFoundException);
  });

  it('setDefault clears other defaults then flips the target', async () => {
    const res = await service.setDefault(U, 'pm-1');
    expect(
      prisma.tenant_payment_methods.findFirst.mock.calls[0][0].where,
    ).toEqual({ id: 'pm-1', tenant_id: T, deleted_at: null });
    expect(prisma.$transaction).toHaveBeenCalledTimes(1);
    expect(res).toEqual({ success: true });
  });

  it('setDefault 404s a foreign payment method', async () => {
    prisma.tenant_payment_methods.findFirst.mockResolvedValueOnce(null);
    await expect(service.setDefault(U, 'pm-x')).rejects.toThrow(
      NotFoundException,
    );
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('throws Forbidden without a tenant', async () => {
    prisma.profiles.findUnique.mockResolvedValue(null);
    await expect(service.remove(U, 'pm-1')).rejects.toThrow(ForbiddenException);
  });
});
