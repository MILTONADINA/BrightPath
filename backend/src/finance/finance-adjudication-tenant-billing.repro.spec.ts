// Adjudication repro specs (convergence finance cycles 1-2). Each test encodes
// the clause the candidate violates and is expected to FAIL on current code.
// The incrementUsage and upcomingInvoices repros moved to
// finance-tenant-billing-refusal.spec.ts.
import { Test, TestingModule } from '@nestjs/testing';
import { BillingRateLimitService } from './billing-rate-limit.service';
import { PrismaService } from '../prisma/prisma.service';

const T = 'tenant-1';

// Rate-limit consistency: recordUsage must refuse what checkRateLimit denies.
describe('adjudication repro: unknown operation unbounded in recordUsage (billing-rate-limit.service.ts:38)', () => {
  let service: BillingRateLimitService;
  let prisma: any;

  beforeEach(async () => {
    prisma = {
      $queryRaw: jest.fn().mockResolvedValue([]),
      $executeRaw: jest.fn().mockResolvedValue(1),
      tenants: { findUnique: jest.fn().mockResolvedValue({ timezone: 'UTC' }) },
    };
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        BillingRateLimitService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    service = module.get(BillingRateLimitService);
  });

  it('denies the same over-quota unknown operation that checkRateLimit denies', async () => {
    const check = await service.checkRateLimit(T, {
      operation: 'x-unknown-op',
      count: 150,
    } as any);
    expect(check.allowed).toBe(false);
    await expect(
      service.recordUsage(T, { operation: 'x-unknown-op', count: 150 } as any),
    ).rejects.toBeDefined();
  });
});
