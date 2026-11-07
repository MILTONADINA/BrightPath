import { Test, TestingModule } from '@nestjs/testing';
import { AnalyticsRiskService } from './analytics-risk.service';
import { PrismaService } from '../prisma/prisma.service';

const alert = (id: string, student_id: string) => ({
  id,
  student_id,
  alert_type: 'attendance',
  severity: 'high',
  description: null,
  is_acknowledged: false,
  is_resolved: false,
  created_at: new Date('2026-01-01T00:00:00Z'),
  acknowledged_at: null,
  resolved_at: null,
});

const decodeCursorId = (cursor: string | null): string | undefined =>
  (
    JSON.parse(Buffer.from(cursor ?? '', 'base64url').toString('utf8')) as {
      id: string;
    }
  ).id;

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
    it('returns an empty page with no tenant', async () => {
      prisma.profiles.findUnique.mockResolvedValueOnce({ tenant_id: null });
      expect(await service.listAlerts('u1')).toEqual({
        data: [],
        meta: { limit: 100, hasMore: false, nextCursor: null },
      });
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
      const page = await service.listAlerts('u1', 'acknowledged', 'high');
      expect(prisma.risk_alerts.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            tenant_id: 't1',
            is_acknowledged: true,
            is_resolved: { not: true },
            severity: 'high',
          }),
          orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
          take: 101,
        }),
      );
      const out = page.data;
      expect(out[0]).toMatchObject({
        id: 'a1',
        student_name: 'Ada Lovelace',
        description: '',
        status: 'acknowledged',
        acknowledged_at: '2026-01-02T00:00:00.000Z',
      });
      expect(out[0].resolved_at).toBeUndefined();
    });

    it('returns hasMore and a cursor naming the last returned alert', async () => {
      prisma.risk_alerts.findMany.mockResolvedValueOnce([
        alert('a1', 's1'),
        alert('a2', 's2'),
      ]);
      const page = await service.listAlerts(
        'u1',
        undefined,
        undefined,
        undefined,
        {
          limit: 1,
        },
      );
      expect(prisma.risk_alerts.findMany).toHaveBeenLastCalledWith(
        expect.objectContaining({ take: 2 }),
      );
      expect(page.data.map((a) => a.id)).toEqual(['a1']);
      expect(page.meta.hasMore).toBe(true);
      expect(decodeCursorId(page.meta.nextCursor)).toBe('a1');
    });

    it('scopes the alert query to the school and returns only its visible rows', async () => {
      const context = {
        tenantId: 't1',
        userId: 'u1',
        authorizedRoleRows: [],
        organizationScope: { tenantWide: false, organizationIds: ['school-a'] },
      };
      // The database applies the students organization predicate, so an
      // out-of-school alert never reaches the page; only a1 is returned.
      prisma.risk_alerts.findMany.mockResolvedValueOnce([alert('a1', 's1')]);
      prisma.students.findMany.mockResolvedValueOnce([
        { id: 's1', first_name: 'Ada', last_name: 'Lovelace' },
      ]);

      const page = await service.listAlerts(
        'u1',
        undefined,
        undefined,
        context,
        { limit: 1 },
      );

      expect(prisma.risk_alerts.findMany).toHaveBeenCalledTimes(1);
      expect(prisma.risk_alerts.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            students: { organization_id: { in: ['school-a'] } },
          }),
        }),
      );
      expect(prisma.students.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            organization_id: { in: ['school-a'] },
          }),
        }),
      );
      expect(page.data.map((a) => a.id)).toEqual(['a1']);
      expect(page.meta).toEqual({ limit: 1, hasMore: false, nextCursor: null });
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
