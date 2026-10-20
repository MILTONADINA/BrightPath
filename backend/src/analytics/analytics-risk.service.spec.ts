import { Test, TestingModule } from '@nestjs/testing';
import { AnalyticsRiskService } from './analytics-risk.service';
import { PrismaService } from '../prisma/prisma.service';
import type { AnalyticsAccessContext } from './analytics-access-scope.helper';

describe('AnalyticsRiskService', () => {
  let service: AnalyticsRiskService;
  const prisma = {
    profiles: { findUnique: jest.fn() },
    risk_alerts: { findMany: jest.fn(), findFirst: jest.fn() },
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
    const alert = (id: string, studentId = 's1') => ({
      id,
      student_id: studentId,
      alert_type: 'attendance',
      severity: 'high',
      description: null,
      is_acknowledged: true,
      is_resolved: false,
      created_at: new Date('2026-01-01T00:00:00Z'),
      acknowledged_at: new Date('2026-01-02T00:00:00Z'),
      resolved_at: null,
    });
    const ada = { id: 's1', first_name: 'Ada', last_name: 'Lovelace' };
    const schoolContext = {
      tenantId: 't1',
      organizationScope: { tenantWide: false, organizationIds: ['o1'] },
    } as unknown as AnalyticsAccessContext;
    const wideContext = {
      tenantId: 't1',
      organizationScope: { tenantWide: true, organizationIds: [] },
    } as unknown as AnalyticsAccessContext;

    it('returns an empty page with no tenant', async () => {
      prisma.profiles.findUnique.mockResolvedValueOnce({ tenant_id: null });
      const out = await service.listAlerts('u1');
      expect(out.data).toEqual([]);
      expect(out.meta).toMatchObject({ hasMore: false, nextCursor: null });
      expect(prisma.risk_alerts.findMany).not.toHaveBeenCalled();
    });

    it('scopes by tenant + filters and maps rows with student names', async () => {
      prisma.risk_alerts.findMany.mockResolvedValue([alert('a1')]);
      prisma.students.findMany.mockResolvedValue([ada]);
      const out = await service.listAlerts('u1', 'acknowledged', 'high');
      expect(prisma.risk_alerts.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            tenant_id: 't1',
            is_acknowledged: true,
            is_resolved: { not: true },
            severity: 'high',
          }),
          orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
          take: 27,
        }),
      );
      expect(out.data[0]).toMatchObject({
        id: 'a1',
        student_name: 'Ada Lovelace',
        description: '',
        status: 'acknowledged',
        acknowledged_at: '2026-01-02T00:00:00.000Z',
      });
      expect(out.data[0].resolved_at).toBeUndefined();
      expect(out.meta).toEqual({
        limit: 25,
        hasMore: false,
        nextCursor: null,
        mode: 'LIVE_KEYSET',
      });
    });

    it('returns limit rows and a cursor at the first unreturned visible row', async () => {
      prisma.risk_alerts.findMany.mockResolvedValue([
        alert('a1'),
        alert('a2'),
        alert('a3'),
      ]);
      prisma.students.findMany.mockResolvedValue([ada]);
      const out = await service.listAlerts(
        'u1',
        undefined,
        undefined,
        undefined,
        {
          limit: 1,
        },
      );
      expect(out.data.map((r) => r.id)).toEqual(['a1']);
      expect(out.meta.hasMore).toBe(true);
      const cursor = JSON.parse(
        Buffer.from(String(out.meta.nextCursor), 'base64url').toString(),
      );
      expect(cursor).toMatchObject({ id: 'a2', position: 'at' });
    });

    it('never requests offset paging', async () => {
      prisma.risk_alerts.findMany.mockResolvedValue([]);
      await service.listAlerts('u1');
      expect(prisma.risk_alerts.findMany.mock.calls[0][0]).not.toHaveProperty(
        'skip',
      );
    });

    it('rejects a cursor outside the tenant/filter scope before paging', async () => {
      prisma.risk_alerts.findFirst.mockResolvedValue(null);
      const after = Buffer.from(
        JSON.stringify({
          version: 3,
          id: '11111111-1111-4111-8111-111111111111',
          position: 'at',
        }),
      ).toString('base64url');
      await expect(
        service.listAlerts('u1', undefined, undefined, undefined, { after }),
      ).rejects.toThrow('Invalid pagination cursor');
      expect(prisma.risk_alerts.findMany).not.toHaveBeenCalled();
      expect(prisma.risk_alerts.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            tenant_id: 't1',
            id: '11111111-1111-4111-8111-111111111111',
          }),
        }),
      );
    });

    it('resolves visibility per batch: tenant, not deleted, school-scoped, bounded', async () => {
      prisma.risk_alerts.findMany.mockResolvedValue([alert('a1')]);
      prisma.students.findMany.mockResolvedValue([ada]);
      await service.listAlerts('u1', undefined, undefined, schoolContext);
      expect(
        prisma.risk_alerts.findMany.mock.calls[0][0].where,
      ).not.toHaveProperty('student_id');
      expect(prisma.students.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            tenant_id: 't1',
            deleted_at: null,
            id: { in: ['s1'] },
            organization_id: { in: ['o1'] },
          },
          take: 1,
        }),
      );
    });

    it('tenant-wide actors skip the organization predicate but still hide deleted students', async () => {
      prisma.risk_alerts.findMany.mockResolvedValue([
        alert('a1'),
        alert('a2', 'gone'),
      ]);
      prisma.students.findMany.mockResolvedValue([ada]);
      const out = await service.listAlerts(
        'u1',
        undefined,
        undefined,
        wideContext,
      );
      const where = prisma.students.findMany.mock.calls[0][0].where;
      expect(where).not.toHaveProperty('organization_id');
      expect(where.deleted_at).toBeNull();
      expect(out.data.map((r) => r.id)).toEqual(['a1']);
    });

    it('keeps filling the page across batches and returns a cursor when the round cap is hit', async () => {
      const hidden = (n: number) =>
        Array.from({ length: 3 }, (_, i) => alert(`h${n}-${i}`, 'gone'));
      prisma.risk_alerts.findMany.mockImplementation(async () => [
        ...hidden(prisma.risk_alerts.findMany.mock.calls.length),
        alert('x1', 'gone'),
      ]);
      prisma.students.findMany.mockResolvedValue([]);
      const out = await service.listAlerts(
        'u1',
        undefined,
        undefined,
        undefined,
        {
          limit: 1,
        },
      );
      expect(prisma.risk_alerts.findMany).toHaveBeenCalledTimes(5);
      expect(out.data).toEqual([]);
      expect(out.meta.hasMore).toBe(true);
      expect(out.meta.nextCursor).not.toBeNull();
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
