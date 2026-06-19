import { Test, TestingModule } from '@nestjs/testing';
import { PlatformRevenueBillingService } from './platform-revenue-billing.service';
import { PrismaService } from '../prisma/prisma.service';

describe('PlatformRevenueBillingService', () => {
  let service: PlatformRevenueBillingService;
  let prisma: {
    tenants: { findMany: jest.Mock };
    payments: { groupBy: jest.Mock };
    invoices: { findMany: jest.Mock };
    country_presets: { findMany: jest.Mock };
  };

  beforeEach(async () => {
    prisma = {
      tenants: { findMany: jest.fn() },
      payments: { groupBy: jest.fn() },
      invoices: { findMany: jest.fn() },
      country_presets: { findMany: jest.fn() },
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        PlatformRevenueBillingService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();

    service = module.get(PlatformRevenueBillingService);
  });

  afterEach(() => jest.clearAllMocks());

  describe('getTopTenants', () => {
    it('ranks tenants by completed payments', async () => {
      prisma.payments.groupBy.mockResolvedValue([
        { tenant_id: 't1', _sum: { amount: 500 } },
        { tenant_id: 't2', _sum: { amount: 200 } },
      ]);
      prisma.tenants.findMany.mockResolvedValue([
        {
          id: 't1',
          name: 'Acme',
          type: 'primary',
          country_code: 'KE',
          created_at: new Date('2026-01-01T00:00:00Z'),
          tenant_subscription: { plan_catalog: { display_name: 'Pro' } },
        },
        {
          id: 't2',
          name: 'Beta',
          type: 'university',
          country_code: '',
          created_at: new Date('2026-02-01T00:00:00Z'),
          tenant_subscription: null,
        },
      ]);
      prisma.country_presets.findMany.mockResolvedValue([
        { id: 'KE', name: 'Kenya' },
      ]);

      const result = await service.getTopTenants();

      // Page-expected fields (id/name/country/level/monthlyRevenue) + legacy.
      expect(result).toEqual([
        {
          id: 't1',
          name: 'Acme',
          country: 'Kenya',
          level: 'primary',
          monthlyRevenue: 500,
          tenant_id: 't1',
          tenant_name: 'Acme',
          revenue: 500,
          plan: 'Pro',
          joined_date: '2026-01-01T00:00:00.000Z',
        },
        {
          id: 't2',
          name: 'Beta',
          country: '',
          level: 'university',
          monthlyRevenue: 200,
          tenant_id: 't2',
          tenant_name: 'Beta',
          revenue: 200,
          plan: '',
          joined_date: '2026-02-01T00:00:00.000Z',
        },
      ]);
      expect(prisma.payments.groupBy).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { status: 'completed', deleted_at: null },
        }),
      );
    });

    it('returns empty when there are no payments', async () => {
      prisma.payments.groupBy.mockResolvedValue([]);
      expect(await service.getTopTenants()).toEqual([]);
      expect(prisma.tenants.findMany).not.toHaveBeenCalled();
    });

    it('handles a missing tenant row and null sum', async () => {
      prisma.payments.groupBy.mockResolvedValue([
        { tenant_id: 't9', _sum: { amount: null } },
      ]);
      prisma.tenants.findMany.mockResolvedValue([]);
      prisma.country_presets.findMany.mockResolvedValue([]);
      const result = await service.getTopTenants();
      expect(result).toEqual([
        {
          id: 't9',
          name: '',
          country: '',
          level: '',
          monthlyRevenue: 0,
          tenant_id: 't9',
          tenant_name: '',
          revenue: 0,
          plan: '',
          joined_date: '',
        },
      ]);
    });
  });

  describe('getOutstanding', () => {
    it('rolls up unpaid invoices per tenant with days overdue', async () => {
      const due = new Date(Date.now() - 1000 * 60 * 60 * 24 * 3);
      const olderDue = new Date(Date.now() - 1000 * 60 * 60 * 24 * 10);
      prisma.invoices.findMany.mockResolvedValue([
        {
          tenant_id: 't1',
          total_amount: 100,
          amount_paid: 0,
          due_date: due,
          tenants: { name: 'Acme' },
        },
        {
          tenant_id: 't1',
          total_amount: 50,
          amount_paid: 0,
          due_date: olderDue,
          tenants: { name: 'Acme' },
        },
      ]);

      const result = await service.getOutstanding();

      expect(result).toHaveLength(1);
      expect(result[0]).toMatchObject({
        tenant_id: 't1',
        tenant_name: 'Acme',
        amount: 150,
        invoice_count: 2,
      });
      expect(result[0].days_overdue).toBeGreaterThanOrEqual(10);
    });

    it('computes outstanding from total_amount minus amount_paid', async () => {
      prisma.invoices.findMany.mockResolvedValue([
        {
          tenant_id: 't1',
          total_amount: 200,
          amount_paid: 120,
          due_date: new Date(),
          tenants: null,
        },
      ]);
      const result = await service.getOutstanding();
      // 200 - 120 = 80, NOT the full 200.
      expect(result[0].amount).toBe(80);
      expect(result[0].tenant_name).toBe('');
    });

    it('reduces outstanding by payments even when a stale balance column exists', async () => {
      // The `balance` column is a create-time DEFAULT that payment paths never
      // decrement: here it is stale at the full 500 while amount_paid is 300.
      // Outstanding must reflect the maintained amount_paid (500 - 300 = 200),
      // NOT the overstated stale balance of 500.
      prisma.invoices.findMany.mockResolvedValue([
        {
          tenant_id: 't1',
          balance: 500,
          total_amount: 500,
          amount_paid: 300,
          due_date: new Date(),
          tenants: { name: 'Partly Paid' },
        },
      ]);
      const result = await service.getOutstanding();
      expect(result).toHaveLength(1);
      expect(result[0].amount).toBe(200);
    });

    it('skips fully-paid invoices and clamps overdue to 0 for future dates', async () => {
      const future = new Date(Date.now() + 1000 * 60 * 60 * 24 * 5);
      prisma.invoices.findMany.mockResolvedValue([
        {
          tenant_id: 't1',
          total_amount: 100,
          amount_paid: 100,
          due_date: future,
          tenants: { name: 'Paid' },
        },
        {
          tenant_id: 't2',
          total_amount: 40,
          amount_paid: 0,
          due_date: future,
          tenants: { name: 'Future' },
        },
      ]);
      const result = await service.getOutstanding();
      expect(result).toHaveLength(1);
      expect(result[0].tenant_id).toBe('t2');
      expect(result[0].days_overdue).toBe(0);
    });

    it('clamps overpaid invoices (amount_paid > total) to zero outstanding', async () => {
      prisma.invoices.findMany.mockResolvedValue([
        {
          tenant_id: 't1',
          total_amount: 100,
          amount_paid: 150,
          due_date: new Date(),
          tenants: { name: 'Overpaid' },
        },
      ]);
      expect(await service.getOutstanding()).toEqual([]);
    });

    it('returns empty when no unpaid invoices', async () => {
      prisma.invoices.findMany.mockResolvedValue([]);
      expect(await service.getOutstanding()).toEqual([]);
    });
  });
});
