import { withGradingSystemsFindMany } from '../grades/grading-systems-findmany.spec-helper';
import { Test, TestingModule } from '@nestjs/testing';
import { Prisma } from '@prisma/client';
import { AnalyticsChartsService } from './analytics-charts.service';
import { PrismaService } from '../prisma/prisma.service';
import { StatsDashboardService } from './stats-dashboard.service';

describe('AnalyticsChartsService', () => {
  let service: AnalyticsChartsService;

  const mockPrisma = {
    grades: { groupBy: jest.fn(), findMany: jest.fn() },
    subjects: { findMany: jest.fn() },
    students: { findMany: jest.fn() },
    $queryRaw: jest.fn(),
    // The distribution now letters its buckets through the canonical ladder,
    // which reads the TENANT's configured bands.
    grading_systems: withGradingSystemsFindMany({
      findFirst: jest.fn().mockResolvedValue(null),
    }),
    tenants: { findUnique: jest.fn() },
  };
  const mockDashboard = { getTenantId: jest.fn() };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AnalyticsChartsService,
        { provide: PrismaService, useValue: mockPrisma },
        { provide: StatsDashboardService, useValue: mockDashboard },
      ],
    }).compile();

    service = module.get<AnalyticsChartsService>(AnalyticsChartsService);
    // resetAllMocks (not clearAllMocks): mockResolvedValue/mockRejectedValue are
    // persistent, and a leaked stub here would silently drive later cases.
    jest.resetAllMocks();
    mockPrisma.tenants.findUnique.mockResolvedValue({
      timezone: 'Africa/Nairobi',
    });
  });

  describe('getStudentPerformanceChart', () => {
    it('returns [] when the caller has no tenant (tenant-scope guard)', async () => {
      mockDashboard.getTenantId.mockResolvedValue('');

      const result = await service.getStudentPerformanceChart('user-1');

      expect(result).toEqual([]);
      expect(mockPrisma.grades.groupBy).not.toHaveBeenCalled();
    });

    it('averages the FULL grade set DB-side (groupBy _avg), scoped to the JWT tenant', async () => {
      mockDashboard.getTenantId.mockResolvedValue('tenant-1');
      // The DB does the averaging over every matching row (not a capped page):
      // s1 -> 70, s2 -> 90. A null subject_id bucket is defensively dropped.
      mockPrisma.grades.groupBy.mockResolvedValue([
        { subject_id: 's1', _avg: { percentage: 70 } },
        { subject_id: 's2', _avg: { percentage: 90 } },
        { subject_id: null, _avg: { percentage: 5 } },
      ]);
      mockPrisma.subjects.findMany.mockResolvedValue([
        { id: 's1', name: 'Math' },
        { id: 's2', name: 'English' },
      ]);

      const result = await service.getStudentPerformanceChart('user-1', {
        classId: 'c1',
        subjectId: 's1',
      });

      const groupByArg = mockPrisma.grades.groupBy.mock.calls[0][0];
      expect(groupByArg).toEqual(
        expect.objectContaining({
          by: ['subject_id'],
          where: expect.objectContaining({
            tenant_id: 'tenant-1',
            deleted_at: null,
            subject_id: 's1',
            class_section_id: 'c1',
          }),
          _avg: { percentage: true },
        }),
      );
      // Locking assertion: the aggregate path must NOT cap rows with a page.
      expect(groupByArg).not.toHaveProperty('take');
      // Sorted by subject name; null-subject bucket excluded.
      expect(result).toEqual([
        { name: 'English', average: 90 },
        { name: 'Math', average: 70 },
      ]);
    });

    it('rounds the DB average to two decimals and falls back to "Unknown"', async () => {
      mockDashboard.getTenantId.mockResolvedValue('tenant-1');
      mockPrisma.grades.groupBy.mockResolvedValue([
        { subject_id: 's9', _avg: { percentage: 73.456 } },
      ]);
      mockPrisma.subjects.findMany.mockResolvedValue([]); // no name row

      const result = await service.getStudentPerformanceChart('user-1');

      expect(result).toEqual([{ name: 'Unknown', average: 73.46 }]);
    });

    it('skips the subject-name lookup when the tenant has no grades yet', async () => {
      mockDashboard.getTenantId.mockResolvedValue('tenant-1');
      mockPrisma.grades.groupBy.mockResolvedValue([]);

      const result = await service.getStudentPerformanceChart('user-1');

      expect(result).toEqual([]);
      // No subject ids to resolve -> no `id: { in: [] }` round trip at all.
      expect(mockPrisma.subjects.findMany).not.toHaveBeenCalled();
    });

    it('scopes the aggregate to the JWT tenant only, with no filter keys, when no filters are supplied', async () => {
      mockDashboard.getTenantId.mockResolvedValue('tenant-1');
      mockPrisma.grades.groupBy.mockResolvedValue([]);

      await service.getStudentPerformanceChart('user-1');

      // tenant_id is the ONLY isolation on the backend path (Prisma runs as
      // service_role and bypasses RLS), so the unfiltered call must still be
      // tenant-scoped and must not smuggle in narrowing keys.
      expect(mockPrisma.grades.groupBy.mock.calls[0][0].where).toEqual({
        tenant_id: 'tenant-1',
        deleted_at: null,
      });
    });

    it('reports 0 for a subject with no usable average, never null or NaN', async () => {
      mockDashboard.getTenantId.mockResolvedValue('tenant-1');
      // percentage is Decimal? — a subject whose rows are all ungraded averages
      // to null, and an aggregate that omits the key altogether yields
      // undefined. Both must land on 0: a NaN average plots a broken bar.
      mockPrisma.grades.groupBy.mockResolvedValue([
        { subject_id: 's1', _avg: { percentage: null } },
        { subject_id: 's2', _avg: {} },
      ]);
      mockPrisma.subjects.findMany.mockResolvedValue([
        { id: 's1', name: 'Biology' },
        { id: 's2', name: 'Physics' },
      ]);

      const result = await service.getStudentPerformanceChart('user-1');

      expect(result).toEqual([
        { name: 'Biology', average: 0 },
        { name: 'Physics', average: 0 },
      ]);
      expect(result.every((p) => Number.isFinite(p.average))).toBe(true);
    });

    it('coerces the Prisma Decimal average into a JSON-safe number', async () => {
      mockDashboard.getTenantId.mockResolvedValue('tenant-1');
      // grades.percentage is @db.Decimal(5,2): _avg comes back as a Decimal,
      // which serialises to a JSON *string* if passed straight through — the
      // Recharts bar chart then plots nothing.
      mockPrisma.grades.groupBy.mockResolvedValue([
        {
          subject_id: 's1',
          _avg: { percentage: new Prisma.Decimal('81.257') },
        },
      ]);
      mockPrisma.subjects.findMany.mockResolvedValue([
        { id: 's1', name: 'Chemistry' },
      ]);

      const result = await service.getStudentPerformanceChart('user-1');

      expect(typeof result[0].average).toBe('number');
      expect(result).toEqual([{ name: 'Chemistry', average: 81.26 }]);
    });

    it('propagates a rejected grade aggregate instead of reporting an empty chart', async () => {
      mockDashboard.getTenantId.mockResolvedValue('tenant-1');
      const boom = new Error('connection terminated');
      mockPrisma.grades.groupBy.mockRejectedValue(boom);

      // A failed aggregate must stay distinguishable from "this tenant has no
      // grades" — returning [] here would render an empty chart as if true.
      await expect(service.getStudentPerformanceChart('user-1')).rejects.toBe(
        boom,
      );
      expect(mockPrisma.subjects.findMany).not.toHaveBeenCalled();
    });
  });

  describe('getGradeDistributionChart', () => {
    it('returns [] when the caller has no tenant (tenant-scope guard)', async () => {
      mockDashboard.getTenantId.mockResolvedValue('');

      const result = await service.getGradeDistributionChart('user-1');

      expect(result).toEqual([]);
      expect(mockPrisma.$queryRaw).not.toHaveBeenCalled();
    });

    it('buckets the FULL set DB-side ($queryRaw GROUP BY) and orders A..F, unknowns last', async () => {
      mockDashboard.getTenantId.mockResolvedValue('tenant-1');
      // The DB already normalized/bucketed every matching row; the service only
      // coerces the count (bigint-safe) and applies canonical ordering. Rows
      // arrive unordered to prove the sort. No grades.findMany page is used.
      // The DB now returns a STORED letter or a whole-percent bucket; the
      // canonical ladder does the lettering, so this chart can no longer
      // disagree with transcripts about the same grades.
      mockPrisma.$queryRaw.mockResolvedValue([
        { letter: 'C', pct_bucket: null, count: 1 },
        { letter: 'A', pct_bucket: null, count: 2n },
        { letter: 'X', pct_bucket: null, count: 3 },
        { letter: 'B', pct_bucket: null, count: 1 },
        { letter: 'Y', pct_bucket: null, count: 4 },
      ]);

      const result = await service.getGradeDistributionChart('user-1', {
        classId: 'c1',
        subjectId: 's1',
      });

      expect(mockPrisma.$queryRaw).toHaveBeenCalledTimes(1);
      expect(mockPrisma.grades.findMany).not.toHaveBeenCalled();
      expect(result).toEqual([
        { grade: 'A', count: 2 },
        { grade: 'B', count: 1 },
        { grade: 'C', count: 1 },
        { grade: 'X', count: 3 },
        { grade: 'Y', count: 4 },
      ]);
    });

    it('binds the JWT tenant as the first parameter and adds no filter predicate when none is supplied', async () => {
      mockDashboard.getTenantId.mockResolvedValue('tenant-1');
      mockPrisma.$queryRaw.mockResolvedValue([]);

      const result = await service.getGradeDistributionChart('user-1');

      const sql = mockPrisma.$queryRaw.mock.calls[0][0] as Prisma.Sql;
      // Raw SQL carries no Prisma tenant middleware — the literal predicate is
      // the only isolation, and the tenant must be a bound param (not spliced).
      expect(sql.values).toEqual(['tenant-1']);
      expect(sql.text).toContain('tenant_id = $1::uuid');
      expect(sql.text).toContain('deleted_at IS NULL');
      expect(sql.text).not.toContain('subject_id =');
      expect(sql.text).not.toContain('class_section_id =');
      expect(result).toEqual([]);
    });

    it('binds only the class predicate when just classId is supplied', async () => {
      mockDashboard.getTenantId.mockResolvedValue('tenant-1');
      mockPrisma.$queryRaw.mockResolvedValue([]);

      await service.getGradeDistributionChart('user-1', { classId: 'class-9' });

      const sql = mockPrisma.$queryRaw.mock.calls[0][0] as Prisma.Sql;
      expect(sql.values).toEqual(['tenant-1', 'class-9']);
      expect(sql.text).toContain('class_section_id = $2::uuid');
      expect(sql.text).not.toContain('subject_id =');
    });

    it('binds only the subject predicate when just subjectId is supplied', async () => {
      mockDashboard.getTenantId.mockResolvedValue('tenant-1');
      mockPrisma.$queryRaw.mockResolvedValue([]);

      await service.getGradeDistributionChart('user-1', {
        subjectId: 'subject-7',
      });

      const sql = mockPrisma.$queryRaw.mock.calls[0][0] as Prisma.Sql;
      expect(sql.values).toEqual(['tenant-1', 'subject-7']);
      expect(sql.text).toContain('subject_id = $2::uuid');
      expect(sql.text).not.toContain('class_section_id =');
    });

    it('degrades a missing bucket count to 0 rather than plotting NaN', async () => {
      mockDashboard.getTenantId.mockResolvedValue('tenant-1');
      mockPrisma.$queryRaw.mockResolvedValue([
        { letter: 'B', pct_bucket: null },
      ]);

      const result = await service.getGradeDistributionChart('user-1');

      expect(result).toEqual([{ grade: 'B', count: 0 }]);
      expect(Number.isNaN(result[0].count)).toBe(false);
    });

    it('sorts a canonical letter ahead of an unrecognised bucket whichever way the DB returns them', async () => {
      mockDashboard.getTenantId.mockResolvedValue('tenant-1');
      // 'Z' first forces the comparison in the (known, unknown) direction too;
      // the ordering must be stable regardless of the DB's GROUP BY order.
      mockPrisma.$queryRaw.mockResolvedValue([
        { letter: 'Z', pct_bucket: null, count: 1 },
        { letter: 'A', pct_bucket: null, count: 2 },
        { letter: 'MERIT', pct_bucket: null, count: 3 },
        { letter: 'C', pct_bucket: null, count: 4 },
      ]);

      const result = await service.getGradeDistributionChart('user-1');

      expect(result).toEqual([
        { grade: 'A', count: 2 },
        { grade: 'C', count: 4 },
        { grade: 'MERIT', count: 3 },
        { grade: 'Z', count: 1 },
      ]);
    });

    it('propagates a rejected bucket query instead of reporting an empty distribution', async () => {
      mockDashboard.getTenantId.mockResolvedValue('tenant-1');
      const boom = new Error('statement timeout');
      mockPrisma.$queryRaw.mockRejectedValue(boom);

      await expect(service.getGradeDistributionChart('user-1')).rejects.toBe(
        boom,
      );
    });
  });

  describe('getEnrollmentChart', () => {
    it('returns [] when the caller has no tenant (tenant-scope guard)', async () => {
      mockDashboard.getTenantId.mockResolvedValue('');

      const result = await service.getEnrollmentChart('user-1');

      expect(result).toEqual([]);
      expect(mockPrisma.$queryRaw).not.toHaveBeenCalled();
    });

    it('counts enrollments per month over the FULL set DB-side ($queryRaw GROUP BY)', async () => {
      mockDashboard.getTenantId.mockResolvedValue('tenant-1');
      // Month buckets come pre-grouped and ORDER BY 1 from SQL; the service maps
      // the shape and coerces counts. No students.findMany page is used.
      mockPrisma.$queryRaw.mockResolvedValue([
        { month: '2026-01', enrollments: 2n },
        { month: '2026-02', enrollments: 1 },
      ]);

      const result = await service.getEnrollmentChart('user-1', 6);

      expect(mockPrisma.$queryRaw).toHaveBeenCalledTimes(1);
      expect(mockPrisma.students.findMany).not.toHaveBeenCalled();
      expect(result).toEqual([
        { month: '2026-01', enrollments: 2 },
        { month: '2026-02', enrollments: 1 },
      ]);
    });

    it('binds a start date with a zeroed time-of-day (no @db.Date drop on the 1st)', async () => {
      mockDashboard.getTenantId.mockResolvedValue('tenant-1');
      mockPrisma.$queryRaw.mockResolvedValue([]);

      await service.getEnrollmentChart('user-1', 12);

      expect(mockPrisma.tenants.findUnique).toHaveBeenCalledWith({
        where: { id: 'tenant-1' },
        select: { timezone: true },
      });

      // Prisma.sql interpolates ${tenantId} then ${startDate}; the second bound
      // value is the window start. Without zeroing the time it carries the
      // current wall-clock, so a timestamp compared against @db.Date drops a
      // student enrolled on the 1st of the earliest month.
      const sql = mockPrisma.$queryRaw.mock.calls[0][0];
      const startDate = sql.values[1] as Date;
      expect(startDate).toBeInstanceOf(Date);
      // @db.Date values are represented as UTC-midnight calendar dates. Local
      // accessors would reinterpret that date in the Jest host timezone.
      expect(startDate.getUTCHours()).toBe(0);
      expect(startDate.getUTCMinutes()).toBe(0);
      expect(startDate.getUTCSeconds()).toBe(0);
      expect(startDate.getUTCMilliseconds()).toBe(0);
      expect(startDate.getUTCDate()).toBe(1);
    });

    it('binds the JWT tenant as the first parameter of the monthly count', async () => {
      mockDashboard.getTenantId.mockResolvedValue('tenant-1');
      mockPrisma.$queryRaw.mockResolvedValue([]);

      await service.getEnrollmentChart('user-1');

      const sql = mockPrisma.$queryRaw.mock.calls[0][0] as Prisma.Sql;
      expect(sql.values[0]).toBe('tenant-1');
      expect(sql.text).toContain('tenant_id = $1::uuid');
      expect(sql.text).toContain('deleted_at IS NULL');
    });

    it('degrades a missing month count to 0 rather than plotting NaN', async () => {
      mockDashboard.getTenantId.mockResolvedValue('tenant-1');
      mockPrisma.$queryRaw.mockResolvedValue([{ month: '2026-03' }]);

      const result = await service.getEnrollmentChart('user-1');

      expect(result).toEqual([{ month: '2026-03', enrollments: 0 }]);
      expect(Number.isNaN(result[0].enrollments)).toBe(false);
    });

    it('propagates a rejected monthly count instead of reporting a flat zero curve', async () => {
      mockDashboard.getTenantId.mockResolvedValue('tenant-1');
      const boom = new Error('connection reset');
      mockPrisma.$queryRaw.mockRejectedValue(boom);

      await expect(service.getEnrollmentChart('user-1')).rejects.toBe(boom);
    });

    describe('trailing-window arithmetic (system clock pinned)', () => {
      beforeEach(() => {
        // Local-component constructor keeps the assertion timezone-independent.
        jest.useFakeTimers();
        jest.setSystemTime(new Date(2026, 7, 17, 13, 45, 12, 345));
      });
      afterEach(() => {
        jest.useRealTimers();
      });

      it('opens the window on the 1st of the month (months - 1) back, crossing the year boundary', async () => {
        mockDashboard.getTenantId.mockResolvedValue('tenant-1');
        mockPrisma.$queryRaw.mockResolvedValue([]);

        await service.getEnrollmentChart('user-1');

        const sql = mockPrisma.$queryRaw.mock.calls[0][0] as Prisma.Sql;
        const startDate = sql.values[1] as Date;
        // Default 12 months from 2026-08 must include 2025-09, not 2025-08:
        // an off-by-one here shows a 13-month curve on a 12-month chart.
        expect(startDate.getUTCFullYear()).toBe(2025);
        expect(startDate.getUTCMonth()).toBe(8);
        expect(startDate.getUTCDate()).toBe(1);
        expect(startDate.getUTCHours()).toBe(0);
      });

      it('asking for a single month opens the window on the 1st of the current month', async () => {
        mockDashboard.getTenantId.mockResolvedValue('tenant-1');
        mockPrisma.$queryRaw.mockResolvedValue([]);

        await service.getEnrollmentChart('user-1', 1);

        const sql = mockPrisma.$queryRaw.mock.calls[0][0] as Prisma.Sql;
        const startDate = sql.values[1] as Date;
        expect(startDate.getUTCFullYear()).toBe(2026);
        expect(startDate.getUTCMonth()).toBe(7);
        expect(startDate.getUTCDate()).toBe(1);
      });
    });
  });
});
