// Adjudication repro specs (convergence finance cycles 1-2). Each test encodes
// the clause the candidate violates and is expected to FAIL on current code.
import { Test, TestingModule } from '@nestjs/testing';
import { HttpException } from '@nestjs/common';
import { FinanceSubscriptionsService } from './finance-subscriptions.service';
import { BillingController } from './billing.controller';
import { BillingRateLimitService } from './billing-rate-limit.service';
import { PrismaService } from '../prisma/prisma.service';

const U = 'user-1';
const T = 'tenant-1';

// INV-TENANCY-012: a missing tenant must be refused, never coerced to [].
describe('adjudication repro: missing tenant coerced to empty (finance-subscriptions.service.ts:114)', () => {
  let service: FinanceSubscriptionsService;
  let prisma: any;

  beforeEach(async () => {
    prisma = {
      profiles: { findUnique: jest.fn().mockResolvedValue({ tenant_id: null }) },
      tenants: { findUnique: jest.fn().mockResolvedValue({ timezone: 'UTC' }) },
      subscription_invoices: { findMany: jest.fn().mockResolvedValue([]) },
      $queryRaw: jest.fn().mockResolvedValue([]),
    };
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        FinanceSubscriptionsService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    service = module.get(FinanceSubscriptionsService);
  });

  it('refuses upcomingInvoices for a caller with no tenant (INV-TENANCY-012)', async () => {
    await expect(service.upcomingInvoices(U)).rejects.toBeInstanceOf(
      HttpException,
    );
  });
});

// INV-TRUTH-001: a failed usage write must not be rendered as a 2xx success.
describe('adjudication repro: incrementUsage DB failure returned as 201 data (billing.controller.ts:103)', () => {
  let controller: BillingController;
  let prisma: any;

  beforeEach(async () => {
    prisma = {
      tenants: { findUnique: jest.fn().mockResolvedValue({ timezone: 'UTC' }) },
      $queryRaw: jest.fn().mockResolvedValue([]),
      $executeRaw: jest.fn().mockRejectedValue(new Error('connection lost')),
    };
    const module: TestingModule = await Test.createTestingModule({
      controllers: [BillingController],
      providers: [{ provide: PrismaService, useValue: prisma }],
    }).compile();
    controller = module.get(BillingController);
  });

  it('throws instead of returning {success:false} on DB failure (INV-TRUTH-001)', async () => {
    const req = {
      user: { tenant_id: T },
      organizationScope: { tenantWide: true },
    } as any;
    await expect(
      controller.incrementUsage(req, {
        featureKey: 'students',
        increment: 1,
      } as any),
    ).rejects.toBeInstanceOf(HttpException);
  });
});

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
