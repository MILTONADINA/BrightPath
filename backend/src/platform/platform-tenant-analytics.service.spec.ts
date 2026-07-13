import { Test, TestingModule } from '@nestjs/testing';
import { PlatformTenantAnalyticsService } from './platform-tenant-analytics.service';
import { PrismaService } from '../prisma/prisma.service';

describe('PlatformTenantAnalyticsService', () => {
  let service: PlatformTenantAnalyticsService;
  let prisma: {
    tenants: { findMany: jest.Mock; groupBy: jest.Mock };
    students: { groupBy: jest.Mock };
    staff: { groupBy: jest.Mock };
    payments: { groupBy: jest.Mock };
    plan_catalog: { findMany: jest.Mock };
  };

  beforeEach(async () => {
    prisma = {
      tenants: { findMany: jest.fn(), groupBy: jest.fn() },
      students: { groupBy: jest.fn() },
      staff: { groupBy: jest.fn() },
      payments: { groupBy: jest.fn() },
      plan_catalog: { findMany: jest.fn() },
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        PlatformTenantAnalyticsService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();

    service = module.get(PlatformTenantAnalyticsService);
  });

  describe('getTenantAnalyticsComparison', () => {
    it('joins per-tenant aggregates and computes the engagement proxy', async () => {
      prisma.tenants.findMany.mockResolvedValue([
        { id: 't1', name: 'Alpha', type: 'k12' },
        { id: 't2', name: 'Beta', type: 'university' },
      ]);
      // t1: 10 students, 8 active -> 80% engagement
      prisma.students.groupBy
        .mockResolvedValueOnce([
          { tenant_id: 't1', _count: { _all: 10 } },
          { tenant_id: 't2', _count: { _all: 0 } },
        ])
        .mockResolvedValueOnce([{ tenant_id: 't1', _count: { _all: 8 } }]);
      prisma.staff.groupBy.mockResolvedValue([
        { tenant_id: 't1', _count: { _all: 3 } },
      ]);
      prisma.payments.groupBy.mockResolvedValue([
        { tenant_id: 't1', _sum: { amount: { toString: () => '1500.50' } } },
        // A tenant whose completed-payment sum is null coerces to 0, never NaN.
        { tenant_id: 't2', _sum: { amount: null } },
      ]);

      const result = await service.getTenantAnalyticsComparison();

      expect(result).toEqual([
        {
          id: 't1',
          name: 'Alpha',
          level: 'k12',
          students: 10,
          staff: 3,
          revenue: 1500.5,
          engagement: 80,
        },
        {
          id: 't2',
          name: 'Beta',
          level: 'university',
          students: 0,
          staff: 0,
          revenue: 0,
          engagement: 0, // no students -> honest zero, never divide-by-zero
        },
      ]);
    });

    it('only sums completed payments and never fabricates figures', async () => {
      prisma.tenants.findMany.mockResolvedValue([
        { id: 't1', name: 'Alpha', type: 'k12' },
      ]);
      prisma.students.groupBy.mockResolvedValue([]);
      prisma.staff.groupBy.mockResolvedValue([]);
      prisma.payments.groupBy.mockResolvedValue([]);

      const result = await service.getTenantAnalyticsComparison();

      expect(result).toEqual([
        {
          id: 't1',
          name: 'Alpha',
          level: 'k12',
          students: 0,
          staff: 0,
          revenue: 0,
          engagement: 0,
        },
      ]);
      expect(prisma.payments.groupBy).toHaveBeenCalledWith(
        expect.objectContaining({ where: { status: 'completed' } }),
      );
    });
  });

  describe('getTenantCountsByLevel', () => {
    it('keys tenant counts by institution level and drops null types', async () => {
      prisma.tenants.groupBy.mockResolvedValue([
        { type: 'k12', _count: { _all: 4 } },
        { type: 'university', _count: { _all: 2 } },
        { type: null, _count: { _all: 1 } },
      ]);

      const result = await service.getTenantCountsByLevel();

      expect(result).toEqual({ k12: 4, university: 2 });
    });
  });

  describe('getSubscriptionPlanCatalog', () => {
    it('maps active plan_catalog rows to the assignable-plan shape (price in units)', async () => {
      prisma.plan_catalog.findMany.mockResolvedValue([
        {
          id: 'pc1',
          name: 'basic',
          display_name: 'Basic',
          monthly_price_cents: 1500,
          is_active: true,
        },
        {
          id: 'pc2',
          name: 'pro',
          display_name: '',
          monthly_price_cents: null,
          is_active: null,
        },
      ]);

      const result = await service.getSubscriptionPlanCatalog();

      expect(prisma.plan_catalog.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ where: { is_active: true } }),
      );
      expect(result).toEqual([
        {
          id: 'pc1',
          name: 'Basic',
          price: 15,
          billing_period: 'monthly',
          is_active: true,
        },
        // display_name '' falls back to name; null price → 0; null is_active → true
        {
          id: 'pc2',
          name: 'pro',
          price: 0,
          billing_period: 'monthly',
          is_active: true,
        },
      ]);
    });
  });
});
