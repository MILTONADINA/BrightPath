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
    $executeRaw: jest.Mock;
  };

  beforeEach(async () => {
    prisma = {
      profiles: { findUnique: jest.fn().mockResolvedValue({ tenant_id: T }) },
      tenant_payment_methods: {
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
        findFirst: jest.fn().mockResolvedValue({ id: 'pm-1' }),
        update: jest.fn().mockResolvedValue({ id: 'pm-1' }),
      },
      $executeRaw: jest.fn().mockResolvedValue(1),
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
    expect(prisma.$executeRaw).toHaveBeenCalledTimes(1);
    expect(res).toEqual({ success: true });
  });

  // Locking test: the clear-others + set-this must be ONE atomic statement.
  // The old two-step ($transaction of clear-where-is_default + set-target)
  // races when no prior default exists — both concurrent callers' clear step
  // no-ops and each sets its own row, leaving TWO defaults. A single UPDATE
  // that recomputes is_default = (id = target) for the whole tenant set takes
  // row locks that serialize the callers, so exactly one default survives.
  it('setDefault flips defaults in a single atomic tenant-wide UPDATE', async () => {
    await service.setDefault(U, 'pm-1');
    expect(prisma.$executeRaw).toHaveBeenCalledTimes(1);
    const sql = prisma.$executeRaw.mock.calls[0][0];
    const text: string = sql.strings.join('?');
    // one statement recomputes every live method's flag against the target
    expect(text).toMatch(/is_default\s*=\s*\(\s*id\s*=/i);
    expect(text).toMatch(/tenant_id\s*=/i);
    expect(text).toMatch(/deleted_at\s+IS\s+NULL/i);
    // bound params, not interpolated: target id then tenant id
    expect(sql.values).toEqual(['pm-1', T]);
    // no non-atomic clear-then-set path
    expect(prisma.tenant_payment_methods.update).not.toHaveBeenCalled();
    expect(prisma.tenant_payment_methods.updateMany).not.toHaveBeenCalled();
  });

  it('setDefault 404s a foreign payment method', async () => {
    prisma.tenant_payment_methods.findFirst.mockResolvedValueOnce(null);
    await expect(service.setDefault(U, 'pm-x')).rejects.toThrow(
      NotFoundException,
    );
    expect(prisma.$executeRaw).not.toHaveBeenCalled();
  });

  it('throws Forbidden without a tenant', async () => {
    prisma.profiles.findUnique.mockResolvedValue(null);
    await expect(service.remove(U, 'pm-1')).rejects.toThrow(ForbiddenException);
  });

  it('uses the request tenant snapshot without re-reading a mutable profile', async () => {
    prisma.profiles.findUnique.mockResolvedValueOnce({ tenant_id: 'stale' });
    await service.remove(U, 'pm-1', T);
    expect(prisma.profiles.findUnique).not.toHaveBeenCalled();
    expect(
      prisma.tenant_payment_methods.updateMany.mock.calls[0][0].where,
    ).toEqual({ id: 'pm-1', tenant_id: T, deleted_at: null });
  });
});
