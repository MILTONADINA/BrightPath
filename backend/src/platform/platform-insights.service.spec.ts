import { Test, TestingModule } from '@nestjs/testing';
import { PlatformInsightsService } from './platform-insights.service';
import { PrismaService } from '../prisma/prisma.service';
import { PlatformStatsService } from './platform-stats.service';
import { PlatformRevenueFxService } from './platform-revenue-fx.service';
import { BillingCurrencyRatesService } from '../billing/billing-currency-rates.service';
import { CONTROL_PLANE_AUDIT_RESOURCE_TYPES } from '../audit/audit-search.constants';

describe('PlatformInsightsService', () => {
  let service: PlatformInsightsService;
  let prisma: {
    $queryRaw: jest.Mock;
    tenants: { count: jest.Mock };
    audit_logs: { findMany: jest.Mock; count: jest.Mock };
    tenant_subscription: { findMany: jest.Mock; count: jest.Mock };
  };
  let stats: { getPlatformMetrics: jest.Mock };
  // The REAL fx service is used (only its rate SOURCE is mocked) so the revenue
  // figures go through the actual currency grouping/conversion code.
  let rates: { getRate: jest.Mock };

  beforeEach(async () => {
    prisma = {
      $queryRaw: jest.fn(),
      tenants: { count: jest.fn() },
      audit_logs: {
        findMany: jest.fn(),
        count: jest.fn().mockResolvedValue(0),
      },
      tenant_subscription: {
        findMany: jest.fn(),
        count: jest.fn().mockResolvedValue(0),
      },
    };
    stats = { getPlatformMetrics: jest.fn() };
    rates = { getRate: jest.fn().mockResolvedValue({ rate: null }) };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        PlatformInsightsService,
        PlatformRevenueFxService,
        { provide: BillingCurrencyRatesService, useValue: rates },
        { provide: PrismaService, useValue: prisma },
        { provide: PlatformStatsService, useValue: stats },
      ],
    }).compile();

    service = module.get(PlatformInsightsService);
  });

  afterEach(() => jest.clearAllMocks());

  describe('getDashboardMetrics', () => {
    it('aggregates tenant/student/staff counts and MTD revenue', async () => {
      prisma.tenants.count.mockResolvedValue(12);
      prisma.tenant_subscription.count.mockResolvedValue(9);
      prisma.$queryRaw.mockResolvedValue([
        { currency: 'KES', revenue: '5000.00' },
      ]);
      stats.getPlatformMetrics.mockResolvedValue({
        total_staff: 40,
        total_students: 300,
      });

      const result = await service.getDashboardMetrics();

      expect(result).toEqual({
        totalTenants: 12,
        activeSubscriptions: 9,
        totalActiveUsers: 40,
        totalStudentsManaged: 300,
        revenueThisMonth: '5000.00',
        revenueCurrency: 'KES',
        revenueByCurrency: [{ currency: 'KES', revenue: '5000.00' }],
        revenueMixedCurrency: false,
        revenueUnconvertedCurrencies: [],
      });
      const sql = prisma.$queryRaw.mock.calls[0][0] as { strings: string[] };
      expect(sql.strings.join(' ')).toContain('GROUP BY sp.currency');
      expect(sql.strings.join(' ')).toContain("sp.status = 'completed'");
      expect(sql.strings.join(' ')).toContain('FROM subscription_payments sp');
    });

    it('defaults counts to 0 when stats fields and sum are missing', async () => {
      prisma.tenants.count.mockResolvedValue(0);
      prisma.$queryRaw.mockResolvedValue([]);
      stats.getPlatformMetrics.mockResolvedValue({});

      const result = await service.getDashboardMetrics();

      expect(result).toEqual({
        totalTenants: 0,
        activeSubscriptions: 0,
        totalActiveUsers: 0,
        totalStudentsManaged: 0,
        revenueThisMonth: '0.00',
        revenueCurrency: 'KES',
        revenueByCurrency: [],
        revenueMixedCurrency: false,
        revenueUnconvertedCurrencies: [],
      });
    });

    it('does not add unlike currencies together (the KES + NGN headline bug)', async () => {
      // TRIGGER: a Kenyan tenant collects 500,000 KES (~USD 3,850) and a
      // Nigerian tenant collects 500,000 NGN (~USD 320) in the same month. The
      // dashboard used to report revenueThisMonth: 1000000 and render it as
      // "KES 1,000,000" — a figure in no currency at all.
      prisma.tenants.count.mockResolvedValue(2);
      stats.getPlatformMetrics.mockResolvedValue({});
      prisma.$queryRaw.mockResolvedValue([
        { currency: 'KES', revenue: '500000.00' },
        { currency: 'NGN', revenue: '500000.00' },
      ]);
      rates.getRate.mockImplementation(({ from }: { from: string }) =>
        Promise.resolve({ rate: from === 'NGN' ? '0.0836' : null }),
      );

      const result = await service.getDashboardMetrics();

      // 500,000 KES + (500,000 NGN * 0.0836) = 541,800 KES.
      expect(result.revenueThisMonth).toBe('541800.00');
      expect(result.revenueThisMonth).not.toBe('1000000.00');
      expect(result.revenueCurrency).toBe('KES');
      expect(result.revenueMixedCurrency).toBe(true);
      expect(result.revenueByCurrency).toEqual([
        { currency: 'KES', revenue: '500000.00' },
        { currency: 'NGN', revenue: '500000.00' },
      ]);
      expect(result.revenueUnconvertedCurrencies).toEqual([]);
    });

    it('surfaces a missing rate instead of folding it in at parity', async () => {
      prisma.tenants.count.mockResolvedValue(2);
      stats.getPlatformMetrics.mockResolvedValue({});
      prisma.$queryRaw.mockResolvedValue([
        { currency: 'KES', revenue: '500000.00' },
        { currency: 'NGN', revenue: '500000.00' },
      ]);
      rates.getRate.mockResolvedValue({ rate: null });

      const result = await service.getDashboardMetrics();

      // 1 NGN is never 1 KES: the NGN money is reported, not converted.
      expect(result.revenueThisMonth).toBe('500000.00');
      expect(result.revenueUnconvertedCurrencies).toEqual(['NGN']);
      expect(result.revenueMixedCurrency).toBe(true);
    });
  });

  describe('searchAuditLogs', () => {
    const baseRow = {
      id: 'a1',
      tenant_id: 't1',
      user_id: 'u1',
      action: 'UPDATE',
      resource_type: 'Tenant',
      resource_id: 'r1',
      changes: { old: { name: 'A' }, new: { name: 'B' } },
      ip_address: '1.2.3.4',
      user_agent: 'jest',
      created_at: new Date('2026-01-01T00:00:00.000Z'),
    };

    it('applies all filters and maps rows to the portal shape', async () => {
      prisma.audit_logs.findMany.mockResolvedValue([baseRow]);
      prisma.audit_logs.count.mockResolvedValue(1);

      const result = await service.searchAuditLogs({
        action: 'UPDATE',
        entity_type: 'Tenant',
        tenant_id: 't1',
        user_id: 'u1',
        dateFrom: '2026-01-01',
        dateTo: '2026-02-01',
        search: 'ten',
      });

      const where = prisma.audit_logs.findMany.mock.calls[0][0].where;
      expect(where.action).toBe('UPDATE');
      // Feature 37 FR-002: entity_type narrows the closed control-plane allowlist.
      expect(where.resource_type).toEqual({ in: ['Tenant'] });
      // Feature 78 FR-013: authoritative facts only.
      expect(where.fact_class).toBe('AUTHORITATIVE');
      expect(where.tenant_id).toBe('t1');
      expect(where.user_id).toBe('u1');
      expect(where.created_at.gte).toBeInstanceOf(Date);
      expect(where.created_at.lte).toBeInstanceOf(Date);
      expect(where.OR).toHaveLength(2);
      // Feature 37 FR-001/FR-002: metadata only; the operator never receives a
      // payload, IP address or user agent.
      expect(result.data[0]).toEqual({
        id: 'a1',
        tenant_id: 't1',
        user_id: 'u1',
        action: 'UPDATE',
        entity_type: 'Tenant',
        entity_id: 'r1',
        old_values: null,
        new_values: null,
        metadata: null,
        ip_address: null,
        user_agent: null,
        payload_redacted: true,
        created_at: '2026-01-01T00:00:00.000Z',
      });
    });

    it('FR-002: restricts the operator search to CONTROL_PLANE_AUDIT_RESOURCE_TYPES and selects no payload column', async () => {
      prisma.audit_logs.findMany.mockResolvedValue([]);

      await service.searchAuditLogs({});

      const call = prisma.audit_logs.findMany.mock.calls[0][0];
      expect(call.where).toEqual({
        resource_type: { in: [...CONTROL_PLANE_AUDIT_RESOURCE_TYPES] },
        fact_class: 'AUTHORITATIVE',
      });
      expect(call.select).toEqual({
        id: true,
        tenant_id: true,
        user_id: true,
        action: true,
        resource_type: true,
        resource_id: true,
        created_at: true,
      });
      expect(call.select).not.toHaveProperty('changes');
      expect(call.select).not.toHaveProperty('ip_address');
      expect(call.select).not.toHaveProperty('user_agent');
    });

    it('FR-002: an entity_type of school content matches nothing (empty IN list)', async () => {
      prisma.audit_logs.findMany.mockResolvedValue([]);

      await service.searchAuditLogs({ entity_type: 'Assessment' });

      const where = prisma.audit_logs.findMany.mock.calls[0][0].where;
      expect(where.resource_type).toEqual({ in: [] });
    });

    it('applies only the control-plane allowlist and authoritative predicate with no filters', async () => {
      prisma.audit_logs.findMany.mockResolvedValue([
        {
          ...baseRow,
          tenant_id: null,
          changes: null,
          ip_address: null,
          user_agent: null,
        },
      ]);
      prisma.audit_logs.count.mockResolvedValue(1);

      const result = await service.searchAuditLogs({});

      const where = prisma.audit_logs.findMany.mock.calls[0][0].where;
      expect(where).toEqual({
        resource_type: { in: ['Tenant', 'SubscriptionPlan', 'entitlement'] },
        fact_class: 'AUTHORITATIVE',
      });
      expect(result.data[0].tenant_id).toBeNull();
      expect(result.data[0].old_values).toBeNull();
      expect(result.data[0].new_values).toBeNull();
      expect(result.data[0].metadata).toBeNull();
    });

    it('honours offset page/limit and reconciles totals', async () => {
      prisma.audit_logs.findMany.mockResolvedValue([baseRow]);
      prisma.audit_logs.count.mockResolvedValue(201);

      const result = await service.searchAuditLogs({ page: 3, limit: 7 });

      expect(result.data.map((row) => row.id)).toEqual(['a1']);
      expect(result.meta).toEqual({
        total: 201,
        page: 3,
        limit: 7,
        hasMore: true,
      });
      expect(prisma.audit_logs.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
          skip: 14,
          take: 7,
        }),
      );
    });

    it('handles only-dateFrom and string created_at', async () => {
      prisma.audit_logs.findMany.mockResolvedValue([
        {
          ...baseRow,
          created_at: '2026-03-03T00:00:00.000Z' as unknown as Date,
        },
      ]);
      prisma.audit_logs.count.mockResolvedValue(1);

      const result = await service.searchAuditLogs({ dateFrom: '2026-03-01' });

      const where = prisma.audit_logs.findMany.mock.calls[0][0].where;
      expect(where.created_at.gte).toBeInstanceOf(Date);
      expect(where.created_at.lte).toBeUndefined();
      expect(result.data[0].created_at).toBe('2026-03-03T00:00:00.000Z');
    });

    it('handles only-dateTo and null resource_type', async () => {
      prisma.audit_logs.findMany.mockResolvedValue([
        { ...baseRow, resource_type: null as unknown as string },
      ]);
      prisma.audit_logs.count.mockResolvedValue(1);

      const result = await service.searchAuditLogs({ dateTo: '2026-04-01' });

      const where = prisma.audit_logs.findMany.mock.calls[0][0].where;
      expect(where.created_at.gte).toBeUndefined();
      expect(where.created_at.lte).toBeInstanceOf(Date);
      expect(result.data[0].entity_type).toBeNull();
    });

    it('extends a date-only dateTo to end-of-day so the final days rows are not dropped (created_at is Timestamptz)', async () => {
      prisma.audit_logs.findMany.mockResolvedValue([]);

      await service.searchAuditLogs({ dateTo: '2026-04-01' });

      const where = prisma.audit_logs.findMany.mock.calls[0][0].where;
      const lte = where.created_at.lte as Date;
      // A bare `new Date('2026-04-01')` is UTC-midnight, which would exclude
      // every 2026-04-01 audit row (their created_at instants are > 00:00Z).
      // The bound must be the end of that day.
      expect(lte.toISOString()).toBe('2026-04-01T23:59:59.999Z');
    });

    it('leaves a dateTo that already carries a time component untouched', async () => {
      prisma.audit_logs.findMany.mockResolvedValue([]);

      await service.searchAuditLogs({ dateTo: '2026-04-01T08:30:00.000Z' });

      const where = prisma.audit_logs.findMany.mock.calls[0][0].where;
      const lte = where.created_at.lte as Date;
      expect(lte.toISOString()).toBe('2026-04-01T08:30:00.000Z');
    });
  });

  describe('getMrr', () => {
    it('compares USD subscription MRR with subscription billing history, never school-fee collections', async () => {
      prisma.tenant_subscription.findMany.mockResolvedValue([
        { plan_catalog: { monthly_price_cents: 10000 } },
        { plan_catalog: { monthly_price_cents: 5000 } },
        { plan_catalog: null },
      ]);
      prisma.$queryRaw.mockImplementation((query: { strings: string[] }) => {
        const sql = query.strings.join(' ');
        if (sql.includes('FROM subscription_invoices'))
          return Promise.resolve([{ currency: 'USD', mrr: '150.00' }]);
        if (sql.includes('FROM payments p'))
          return Promise.resolve([{ currency: 'KES', revenue: '100.00' }]);
        return Promise.reject(new Error(`Unexpected query: ${sql}`));
      });

      const result = await service.getMrr();

      expect(result.current_mrr).toBe('150.00');
      expect(result.previous_mrr).toBe('150.00');
      expect(result.growth_rate).toBe(0);
      expect(result.projected_arr).toBe('1800.00');
      expect(result.previous_mrr_currency).toBe('USD');
      expect(result.previous_mrr_unconverted_currencies).toEqual([]);
      const sql = prisma.$queryRaw.mock.calls[0][0] as { strings: string[] };
      expect(sql.strings.join(' ')).toContain('FROM subscription_invoices');
      expect(sql.strings.join(' ')).not.toContain('FROM payments p');
      expect(sql.strings.join(' ')).toContain('billing_period_start');
      expect(sql.strings.join(' ')).toContain("NOT LIKE 'OVG-%'");
    });

    it('feature 19 FR-009: mixed-currency history with no named reporting currency picks no default and sums nothing', async () => {
      prisma.tenant_subscription.findMany.mockResolvedValue([
        { plan_catalog: { monthly_price_cents: 15000 } },
      ]);
      prisma.$queryRaw.mockImplementation((query: { strings: string[] }) => {
        const sql = query.strings.join(' ');
        if (sql.includes('FROM subscription_invoices'))
          return Promise.resolve([
            { currency: 'USD', mrr: '150.00' },
            { currency: 'KES', mrr: '999.00' },
          ]);
        return Promise.reject(new Error(`Unexpected query: ${sql}`));
      });

      const result = await service.getMrr();

      expect(result.previous_mrr).toBe('0.00');
      expect(result.previous_mrr_currency).toBeNull();
      expect(result.previous_mrr_unconverted_currencies).toEqual([
        'KES',
        'USD',
      ]);
      expect(result.growth_rate).toBe(0);
    });

    it('returns 0 growth when previous month revenue is 0', async () => {
      prisma.tenant_subscription.findMany.mockResolvedValue([]);
      prisma.$queryRaw.mockResolvedValue([]);

      const result = await service.getMrr();

      expect(result.current_mrr).toBe('0.00');
      expect(result.previous_mrr).toBe('0.00');
      expect(result.growth_rate).toBe(0);
      expect(result.projected_arr).toBe('0.00');
    });
  });

  describe('empty-list endpoints', () => {
    it('getChangelog returns []', () => {
      expect(service.getChangelog()).toEqual([]);
    });
    it('getOnboardingStatus returns []', () => {
      expect(service.getOnboardingStatus()).toEqual([]);
    });
    it('getCustomReports returns []', () => {
      expect(service.getCustomReports()).toEqual([]);
    });
  });
});
