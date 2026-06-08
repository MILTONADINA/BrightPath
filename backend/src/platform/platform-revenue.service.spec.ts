import { Test, TestingModule } from '@nestjs/testing';
import { PlatformRevenueService } from './platform-revenue.service';
import { PlatformRevenueSeriesService } from './platform-revenue-series.service';
import { PlatformRevenueBillingService } from './platform-revenue-billing.service';
import { PrismaService } from '../prisma/prisma.service';

describe('PlatformRevenueService', () => {
  let service: PlatformRevenueService;
  let prisma: {
    tenants: { findMany: jest.Mock };
    students: { groupBy: jest.Mock };
    tenant_subscription: { findMany: jest.Mock };
    audit_logs: { findMany: jest.Mock };
  };
  let series: {
    getMonthlyRevenue: jest.Mock;
    getRevenueByPlan: jest.Mock;
    getRevenueByCountry: jest.Mock;
  };
  let billing: {
    getTopTenants: jest.Mock;
    getOutstanding: jest.Mock;
  };

  beforeEach(async () => {
    prisma = {
      tenants: { findMany: jest.fn() },
      students: { groupBy: jest.fn() },
      tenant_subscription: { findMany: jest.fn() },
      audit_logs: { findMany: jest.fn() },
    };
    series = {
      getMonthlyRevenue: jest.fn().mockResolvedValue(['m']),
      getRevenueByPlan: jest.fn().mockResolvedValue(['p']),
      getRevenueByCountry: jest.fn().mockResolvedValue(['c']),
    };
    billing = {
      getTopTenants: jest.fn().mockResolvedValue(['t']),
      getOutstanding: jest.fn().mockResolvedValue(['o']),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        PlatformRevenueService,
        { provide: PrismaService, useValue: prisma },
        { provide: PlatformRevenueSeriesService, useValue: series },
        { provide: PlatformRevenueBillingService, useValue: billing },
      ],
    }).compile();

    service = module.get(PlatformRevenueService);
  });

  afterEach(() => jest.clearAllMocks());

  describe('getDashboardTenants', () => {
    it('maps tenants with plan name and student counts', async () => {
      prisma.tenants.findMany.mockResolvedValue([
        {
          id: 't1',
          name: 'Acme',
          type: 'school',
          status: 'active',
          created_at: new Date('2026-01-02T00:00:00Z'),
          tenant_subscription: { plan_catalog: { display_name: 'Pro' } },
        },
        {
          id: 't2',
          name: null,
          type: 'school',
          status: 'trial',
          created_at: new Date('2026-02-02T00:00:00Z'),
          tenant_subscription: null,
        },
      ]);
      prisma.students.groupBy.mockResolvedValue([
        { tenant_id: 't1', _count: { _all: 5 } },
      ]);

      const result = await service.getDashboardTenants('acme');

      expect(prisma.tenants.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { name: { contains: 'acme', mode: 'insensitive' } },
        }),
      );
      expect(result).toEqual([
        {
          id: 't1',
          name: 'Acme',
          type: 'school',
          subscription_plan: 'Pro',
          student_count: 5,
          status: 'active',
          created_date: '2026-01-02T00:00:00.000Z',
        },
        {
          id: 't2',
          name: null,
          type: 'school',
          subscription_plan: null,
          student_count: 0,
          status: 'trial',
          created_date: '2026-02-02T00:00:00.000Z',
        },
      ]);
    });

    it('uses an empty where clause when no search is given', async () => {
      prisma.tenants.findMany.mockResolvedValue([]);
      prisma.students.groupBy.mockResolvedValue([]);

      const result = await service.getDashboardTenants();

      expect(prisma.tenants.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ where: {} }),
      );
      expect(result).toEqual([]);
    });
  });

  describe('getPaymentIssues', () => {
    it('lists tenants with billing problems', async () => {
      prisma.tenant_subscription.findMany.mockResolvedValue([
        {
          tenant_id: 't1',
          status: 'past_due',
          current_period_end: new Date('2026-03-01T00:00:00Z'),
          tenants: { name: 'Acme' },
        },
        {
          tenant_id: 't2',
          status: 'unpaid',
          current_period_end: null,
          tenants: null,
        },
      ]);

      const result = await service.getPaymentIssues();

      expect(result).toEqual({
        count: 2,
        tenants: [
          {
            tenant_id: 't1',
            status: 'past_due',
            current_period_end: '2026-03-01T00:00:00.000Z',
            tenants: { name: 'Acme' },
          },
          {
            tenant_id: 't2',
            status: 'unpaid',
            current_period_end: '',
            tenants: null,
          },
        ],
      });
    });

    it('returns a well-formed empty payload when none', async () => {
      prisma.tenant_subscription.findMany.mockResolvedValue([]);
      expect(await service.getPaymentIssues()).toEqual({
        count: 0,
        tenants: [],
      });
    });
  });

  describe('getAuditActions', () => {
    it('returns distinct non-empty actions', async () => {
      prisma.audit_logs.findMany.mockResolvedValue([
        { action: 'create' },
        { action: 'update' },
        { action: '' },
      ]);
      expect(await service.getAuditActions()).toEqual(['create', 'update']);
    });

    it('returns empty when no logs', async () => {
      prisma.audit_logs.findMany.mockResolvedValue([]);
      expect(await service.getAuditActions()).toEqual([]);
    });
  });

  describe('getAuditEntityTypes', () => {
    it('returns distinct non-empty entity types', async () => {
      prisma.audit_logs.findMany.mockResolvedValue([
        { resource_type: 'student' },
        { resource_type: 'invoice' },
        { resource_type: '' },
      ]);
      expect(await service.getAuditEntityTypes()).toEqual([
        'student',
        'invoice',
      ]);
    });

    it('returns empty when no logs', async () => {
      prisma.audit_logs.findMany.mockResolvedValue([]);
      expect(await service.getAuditEntityTypes()).toEqual([]);
    });
  });

  describe('series delegation', () => {
    it('delegates monthly revenue', async () => {
      expect(await service.getMonthlyRevenue()).toEqual(['m']);
      expect(series.getMonthlyRevenue).toHaveBeenCalled();
    });

    it('delegates revenue by plan', async () => {
      expect(await service.getRevenueByPlan()).toEqual(['p']);
      expect(series.getRevenueByPlan).toHaveBeenCalled();
    });

    it('delegates revenue by country', async () => {
      expect(await service.getRevenueByCountry()).toEqual(['c']);
      expect(series.getRevenueByCountry).toHaveBeenCalled();
    });

    it('delegates top tenants to the billing service', async () => {
      expect(await service.getTopTenants()).toEqual(['t']);
      expect(billing.getTopTenants).toHaveBeenCalled();
    });

    it('delegates outstanding to the billing service', async () => {
      expect(await service.getOutstanding()).toEqual(['o']);
      expect(billing.getOutstanding).toHaveBeenCalled();
    });
  });
});
