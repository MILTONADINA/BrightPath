import { Test, TestingModule } from '@nestjs/testing';
import { AdminCostMetricsService } from './admin-cost-metrics.service';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';
import { exactOverageCost } from './admin-cost-metrics.helper';

describe('AdminCostMetricsService', () => {
  let service: AdminCostMetricsService;

  const prisma = {
    audit_logs: { count: jest.fn() },
    documents: { aggregate: jest.fn(), count: jest.fn() },
    grades: { count: jest.fn() },
    attendance_entries: { count: jest.fn() },
    invoices: { count: jest.fn() },
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AdminCostMetricsService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    service = module.get<AdminCostMetricsService>(AdminCostMetricsService);
  });

  afterEach(() => jest.clearAllMocks());

  it('returns an all-zero, null-limit result when no authenticated tenant was pinned', async () => {
    const res = await service.costMetrics();

    expect(res).toEqual({
      apiRequests: { current: 0, estimated: 0, limit: null },
      databaseSize: { current: 0, estimated: 0, limit: null },
      storage: { current: 0, estimated: 0, limit: null },
      realtimeConnections: { current: 0, estimated: 0, limit: null },
      estimatedMonthlyCost: '0.00',
      costBreakdown: {
        database: '0.00',
        storage: '0.00',
        api: '0.00',
        realtime: '0.00',
      },
    });
    expect(prisma.audit_logs.count).not.toHaveBeenCalled();
  });

  describe('with a tenant', () => {
    it('tenant-scopes every query and maps usage into cost metrics', async () => {
      prisma.audit_logs.count.mockResolvedValue(100);
      prisma.documents.aggregate.mockResolvedValue({
        _sum: { file_size: BigInt(2 * 1024 * 1024) }, // 2 MB
      });
      prisma.grades.count.mockResolvedValue(10);
      prisma.attendance_entries.count.mockResolvedValue(20);
      prisma.invoices.count.mockResolvedValue(5);
      prisma.documents.count.mockResolvedValue(3);

      const res = await service.costMetrics('tenant-1');

      // audit_logs scoped by tenant + current-month lower bound
      const auditWhere = prisma.audit_logs.count.mock.calls[0][0].where;
      expect(auditWhere.tenant_id).toBe('tenant-1');
      expect(auditWhere.created_at.gte).toBeInstanceOf(Date);

      // storage aggregate scoped + soft-delete aware
      expect(prisma.documents.aggregate).toHaveBeenCalledWith({
        where: { tenant_id: 'tenant-1', deleted_at: null },
        _sum: { file_size: true },
      });
      // grades count excludes soft-deleted rows
      expect(prisma.grades.count).toHaveBeenCalledWith({
        where: { tenant_id: 'tenant-1', deleted_at: null },
      });

      expect(res.apiRequests.current).toBe(100);
      expect(res.apiRequests.limit).toBe(500_000);
      // storage bytes → MB
      expect(res.storage.current).toBe(2);
      // row-count proxy: (10+20+5+3+100) rows * 1024 bytes / 1MB
      expect(res.databaseSize.current).toBe(
        Math.round(((138 * 1024) / (1024 * 1024)) * 100) / 100,
      );
      // realtime has no per-tenant source
      expect(res.realtimeConnections.current).toBe(0);
      // small usage stays within Pro-plan allowances → just the base fee
      expect(res.estimatedMonthlyCost).toBe('25.00');
      expect(res.costBreakdown).toEqual({
        database: '0.00',
        storage: '0.00',
        api: '0.00',
        realtime: '0.00',
      });
    });

    it('applies overage charges when usage exceeds plan allowances', async () => {
      // 600k requests this month, extrapolated well past the 500k allowance
      prisma.audit_logs.count.mockResolvedValue(600_000);
      prisma.documents.aggregate.mockResolvedValue({
        _sum: { file_size: null },
      });
      prisma.grades.count.mockResolvedValue(0);
      prisma.attendance_entries.count.mockResolvedValue(0);
      prisma.invoices.count.mockResolvedValue(0);
      prisma.documents.count.mockResolvedValue(0);

      const res = await service.costMetrics('tenant-1');

      // null file_size sum → zero storage, no crash
      expect(res.storage.current).toBe(0);
      expect(res.apiRequests.estimated).toBeGreaterThanOrEqual(600_000);
      expect(res.costBreakdown.api).not.toBe('0.00');
      expect(res.estimatedMonthlyCost).not.toBe('25.00');
    });

    it('cannot switch tenants through a concurrent profile move', async () => {
      prisma.audit_logs.count.mockResolvedValue(0);
      prisma.documents.aggregate.mockResolvedValue({ _sum: { file_size: 0 } });
      prisma.grades.count.mockResolvedValue(0);
      prisma.attendance_entries.count.mockResolvedValue(0);
      prisma.invoices.count.mockResolvedValue(0);
      prisma.documents.count.mockResolvedValue(0);

      await service.costMetrics('tenant-a');

      for (const call of [
        prisma.audit_logs.count,
        prisma.documents.aggregate,
        prisma.grades.count,
        prisma.attendance_entries.count,
        prisma.invoices.count,
        prisma.documents.count,
      ]) {
        expect(call.mock.calls[0][0].where.tenant_id).toBe('tenant-a');
      }
    });
  });

  it('preserves an overage charge above the IEEE-754 safe-integer boundary', () => {
    const cost = exactOverageCost(
      new Prisma.Decimal('9007199254740993'),
      0,
      '0.01',
    );

    expect(cost.toFixed(2)).toBe('90071992547409.93');
  });
});
