import { Test, TestingModule } from '@nestjs/testing';
import { AnalyticsRiskService } from './analytics-risk.service';
import { PrismaService } from '../prisma/prisma.service';
import type { AnalyticsAccessContext } from './analytics-access-scope.helper';

describe('AnalyticsRiskService', () => {
  let service: AnalyticsRiskService;
  const prisma = {
    profiles: { findUnique: jest.fn() },
    risk_alerts: { findMany: jest.fn() },
    students: { findMany: jest.fn(), findFirst: jest.fn() },
    attendance: { count: jest.fn() },
    grades: { aggregate: jest.fn() },
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AnalyticsRiskService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    service = module.get(AnalyticsRiskService);
    jest.clearAllMocks();
    prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't1' });
  });

  describe('listAlerts', () => {
    it('returns [] with no tenant', async () => {
      prisma.profiles.findUnique.mockResolvedValueOnce({ tenant_id: null });
      expect(await service.listAlerts('u1')).toEqual([]);
      expect(prisma.risk_alerts.findMany).not.toHaveBeenCalled();
    });

    it('scopes by tenant + filters and maps rows with student names', async () => {
      prisma.risk_alerts.findMany.mockResolvedValue([
        {
          id: 'a1',
          student_id: 's1',
          alert_type: 'attendance',
          severity: 'high',
          description: null,
          is_acknowledged: true,
          is_resolved: false,
          created_at: new Date('2026-01-01T00:00:00Z'),
          acknowledged_at: new Date('2026-01-02T00:00:00Z'),
          resolved_at: null,
        },
      ]);
      prisma.students.findMany.mockResolvedValue([
        { id: 's1', first_name: 'Ada', last_name: 'Lovelace' },
      ]);
      const out = await service.listAlerts('u1', 'acknowledged', 'high');
      expect(prisma.risk_alerts.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            tenant_id: 't1',
            is_acknowledged: true,
            is_resolved: { not: true },
            severity: 'high',
          }),
          skip: 0,
          take: 100,
        }),
      );
      expect(out[0]).toMatchObject({
        id: 'a1',
        student_name: 'Ada Lovelace',
        description: '',
        status: 'acknowledged',
        acknowledged_at: '2026-01-02T00:00:00.000Z',
      });
      expect(out[0].resolved_at).toBeUndefined();
    });

    it('pages the alert query with a stable order instead of a silent 1000 cap', async () => {
      prisma.risk_alerts.findMany.mockResolvedValue([]);
      await service.listAlerts('u1', undefined, undefined, undefined, {
        page: 3,
        limit: 10,
      });
      expect(prisma.risk_alerts.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
          skip: 20,
          take: 10,
        }),
      );
    });

    it('pushes the school scope into the query so a page is not post-filtered', async () => {
      prisma.students.findMany.mockResolvedValueOnce([{ id: 's1' }]);
      prisma.risk_alerts.findMany.mockResolvedValue([]);
      const context = {
        tenantId: 't1',
        organizationScope: { tenantWide: false, organizationIds: ['o1'] },
      } as unknown as AnalyticsAccessContext;
      await service.listAlerts('u1', undefined, undefined, context);
      expect(prisma.risk_alerts.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            tenant_id: 't1',
            student_id: { in: ['s1'] },
          }),
        }),
      );
    });

    it('omits severity filter when not supplied', async () => {
      prisma.risk_alerts.findMany.mockResolvedValue([]);
      await service.listAlerts('u1');
      const arg = prisma.risk_alerts.findMany.mock.calls[0][0];
      expect(arg.where.severity).toBeUndefined();
      // no student lookups when there are no rows
      expect(prisma.students.findMany).not.toHaveBeenCalled();
    });
  });

  describe('calculate', () => {
    it('returns a zeroed score with no tenant', async () => {
      prisma.profiles.findUnique.mockResolvedValueOnce({ tenant_id: null });
      const r = await service.calculate('u1', 's1');
      expect(r).toMatchObject({ student_id: 's1', risk_score: 0, factors: [] });
    });

    it('returns a zeroed score when the student is not in the tenant', async () => {
      prisma.students.findFirst.mockResolvedValue(null);
      const r = await service.calculate('u1', 's1');
      expect(r.risk_score).toBe(0);
      expect(prisma.attendance.count).not.toHaveBeenCalled();
    });

    it('computes from attendance + grade signals', async () => {
      prisma.students.findFirst.mockResolvedValue({
        first_name: 'Ada',
        last_name: 'Lovelace',
      });
      prisma.attendance.count
        .mockResolvedValueOnce(6) // present
        .mockResolvedValueOnce(10); // total
      prisma.grades.aggregate.mockResolvedValue({
        _avg: { percentage: 40 },
        _count: { _all: 5 },
      });
      const r = await service.calculate('u1', 's1');
      expect(r.student_name).toBe('Ada Lovelace');
      // attendance component 40, academic component 60 → avg 50 → high
      expect(r.risk_score).toBe(50);
      expect(r.risk_level).toBe('high');
      expect(r.factors).toHaveLength(2);
    });

    it('treats no attendance rows and no grades as null signals', async () => {
      prisma.students.findFirst.mockResolvedValue({
        first_name: 'Zero',
        last_name: 'Data',
      });
      prisma.attendance.count.mockResolvedValueOnce(0).mockResolvedValueOnce(0);
      prisma.grades.aggregate.mockResolvedValue({
        _avg: { percentage: null },
        _count: { _all: 0 },
      });
      const r = await service.calculate('u1', 's1');
      expect(r.risk_score).toBe(0);
      expect(r.factors).toEqual([]);
    });
  });

  describe('calculateBulk', () => {
    it('returns [] with no tenant', async () => {
      prisma.profiles.findUnique.mockResolvedValueOnce({ tenant_id: null });
      expect(await service.calculateBulk('u1', ['s1'])).toEqual([]);
    });

    it('computes a score per tenant-scoped student', async () => {
      prisma.students.findMany.mockResolvedValue([
        { id: 's1', first_name: 'Ada', last_name: 'Lovelace' },
      ]);
      prisma.attendance.count.mockResolvedValue(0);
      prisma.grades.aggregate.mockResolvedValue({
        _avg: { percentage: 20 },
        _count: { _all: 3 },
      });
      const out = await service.calculateBulk('u1', ['s1', 's2']);
      expect(prisma.students.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            tenant_id: 't1',
            deleted_at: null,
            id: { in: ['s1', 's2'] },
          }),
        }),
      );
      expect(out).toHaveLength(1);
      expect(out[0].student_id).toBe('s1');
      expect(out[0].risk_score).toBe(80);
    });
  });
});
