import { Test, TestingModule } from '@nestjs/testing';
import { ForbiddenException } from '@nestjs/common';
import { BillingUsageHistoryService } from './billing-usage-history.service';
import { PrismaService } from '../prisma/prisma.service';

const U = 'user-1';
const T = 'tenant-1';

describe('BillingUsageHistoryService', () => {
  let service: BillingUsageHistoryService;
  let prisma: {
    profiles: { findUnique: jest.Mock };
    tenant_usage_snapshots: { findMany: jest.Mock };
  };

  beforeEach(async () => {
    prisma = {
      profiles: { findUnique: jest.fn().mockResolvedValue({ tenant_id: T }) },
      tenant_usage_snapshots: {
        findMany: jest.fn().mockResolvedValue([{ id: 's-1' }]),
      },
    };
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        BillingUsageHistoryService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    service = module.get(BillingUsageHistoryService);
  });

  afterEach(() => jest.clearAllMocks());

  it('returns the 6 most recent snapshots scoped to the tenant', async () => {
    const res = await service.history(U);
    expect(res).toEqual([{ id: 's-1' }]);
    const arg = prisma.tenant_usage_snapshots.findMany.mock.calls[0][0];
    expect(arg.where).toEqual({ tenant_id: T });
    expect(arg.take).toBe(6);
    expect(arg.orderBy).toEqual({ snapshot_date: 'desc' });
  });

  it('throws Forbidden without a tenant', async () => {
    prisma.profiles.findUnique.mockResolvedValueOnce(null);
    await expect(service.history(U)).rejects.toThrow(ForbiddenException);
  });

  it('uses the request tenant snapshot without re-reading a mutable profile', async () => {
    prisma.profiles.findUnique.mockResolvedValueOnce({ tenant_id: 'stale' });
    await service.history(U, T);
    expect(prisma.profiles.findUnique).not.toHaveBeenCalled();
    expect(
      prisma.tenant_usage_snapshots.findMany.mock.calls[0][0].where,
    ).toEqual({ tenant_id: T });
  });
});
