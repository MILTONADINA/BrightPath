import { Test, TestingModule } from '@nestjs/testing';
import { InvoicesAnalyticsService } from './invoices-analytics.service';
import { PrismaService } from '../prisma/prisma.service';

const U = 'user-1';
const T = 'tenant-1';

describe('InvoicesAnalyticsService', () => {
  let service: InvoicesAnalyticsService;
  let prisma: any;

  beforeEach(async () => {
    prisma = {
      profiles: { findUnique: jest.fn().mockResolvedValue({ tenant_id: T }) },
      tenants: { findUnique: jest.fn().mockResolvedValue({ currency: 'KES' }) },
      invoices: {
        aggregate: jest.fn(),
        count: jest.fn(),
        groupBy: jest.fn().mockResolvedValue([]),
        findMany: jest.fn().mockResolvedValue([]),
      },
      grade_levels: { findMany: jest.fn().mockResolvedValue([]) },
      $queryRaw: jest.fn().mockResolvedValue([]),
      $transaction: jest.fn(),
    };
    prisma.$transaction.mockImplementation(
      (operation: (tx: unknown) => unknown) => operation(prisma),
    );
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        InvoicesAnalyticsService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    service = module.get(InvoicesAnalyticsService);
  });

  afterEach(() => jest.clearAllMocks());

  describe('getSummaryStats', () => {
    it('returns an empty summary without a tenant', async () => {
      prisma.profiles.findUnique.mockResolvedValueOnce(null);
      const res = await service.getSummaryStats(U);
      expect(res).toEqual({
        totalRevenue: 0,
        totalPending: 0,
        paidCount: 0,
        pendingCount: 0,
        overdueCount: 0,
        totalOutstanding: 0,
        currency: null,
      });
      expect(prisma.invoices.aggregate).not.toHaveBeenCalled();
    });

    it('derives revenue and outstanding from aggregates', async () => {
      prisma.invoices.aggregate
        .mockResolvedValueOnce({ _sum: { amount_paid: 1000 } })
        .mockResolvedValueOnce({
          _sum: { total_amount: 800, amount_paid: 300 },
        });
      prisma.invoices.count
        .mockResolvedValueOnce(4)
        .mockResolvedValueOnce(2)
        .mockResolvedValueOnce(1);
      const res = await service.getSummaryStats(U);
      expect(res).toEqual({
        totalRevenue: 1000,
        totalPending: 500,
        paidCount: 4,
        pendingCount: 2,
        overdueCount: 1,
        totalOutstanding: 500,
        currency: 'KES',
      });
      const collectedWhere = prisma.invoices.aggregate.mock.calls[0][0].where;
      expect(collectedWhere.OR).toEqual([
        { currency: { equals: 'KES', mode: 'insensitive' } },
        { currency: null },
      ]);
      expect(
        prisma.invoices.count.mock.calls.map(
          ([query]: [{ where: { status: unknown } }]) => query.where.status,
        ),
      ).toEqual(['paid', { in: ['pending', 'partial'] }, 'overdue']);
    });

    it('treats null aggregate sums as zero', async () => {
      prisma.invoices.aggregate
        .mockResolvedValueOnce({ _sum: { amount_paid: null } })
        .mockResolvedValueOnce({
          _sum: { total_amount: null, amount_paid: null },
        });
      prisma.invoices.count
        .mockResolvedValueOnce(0)
        .mockResolvedValueOnce(0)
        .mockResolvedValueOnce(0);
      const res = await service.getSummaryStats(U);
      expect(res.totalRevenue).toBe(0);
      expect(res.totalOutstanding).toBe(0);
    });

    it('rounds float subtraction drift to 2dp (0.3 - 0.1 → 0.2)', async () => {
      // 0.3 - 0.1 = 0.19999999999999998 in JS floats; API must return 0.2.
      prisma.invoices.aggregate
        .mockResolvedValueOnce({ _sum: { amount_paid: 0.1 } })
        .mockResolvedValueOnce({
          _sum: { total_amount: 0.3, amount_paid: 0.1 },
        });
      prisma.invoices.count
        .mockResolvedValueOnce(0)
        .mockResolvedValueOnce(1)
        .mockResolvedValueOnce(0);
      const res = await service.getSummaryStats(U);
      expect(res.totalOutstanding).toBe(0.2);
      expect(res.totalPending).toBe(0.2);
    });
  });

  describe('getReportByTerm', () => {
    it('returns the empty base shape without a tenant', async () => {
      prisma.profiles.findUnique.mockResolvedValueOnce(null);
      const res = await service.getReportByTerm(U, 'term-1');
      expect(res.invoices).toEqual([]);
      expect(res.totalExpected).toBe('0.00');
      expect(prisma.invoices.findMany).not.toHaveBeenCalled();
    });

    it('labels a genuinely empty report with the tenant currency', async () => {
      prisma.tenants.findUnique.mockResolvedValueOnce({ currency: 'NGN' });

      const res = await service.getReportByTerm(U, 'term-empty');

      expect(res).toMatchObject({
        totalExpected: '0.00',
        totalCollected: '0.00',
        currency: 'NGN',
        mixedCurrency: false,
        invoices: [],
      });
      expect(prisma.tenants.findUnique).toHaveBeenCalledWith({
        where: { id: T },
        select: { currency: true },
      });
    });

    it('tallies paid / overdue / pending and maps invoice rows', async () => {
      prisma.invoices.groupBy.mockResolvedValueOnce([
        {
          status: 'paid',
          _sum: { total_amount: 1000, amount_paid: 1000 },
          _count: { _all: 1 },
        },
        {
          status: 'overdue',
          _sum: { total_amount: 500, amount_paid: 0 },
          _count: { _all: 1 },
        },
        {
          status: 'pending',
          _sum: { total_amount: null, amount_paid: null },
          _count: { _all: 1 },
        },
      ]);
      prisma.invoices.findMany.mockResolvedValueOnce([
        {
          id: 'i1',
          invoice_number: 'INV1',
          due_date: new Date('2026-07-26T00:00:00.000Z'),
          total_amount: 1000,
          amount_paid: 1000,
          status: 'paid',
          student_id: 's1',
          students: {
            first_name: 'Ada',
            last_name: 'L',
            admission_number: 'A1',
          },
        },
        {
          id: 'i2',
          invoice_number: 'INV2',
          due_date: new Date('2026-07-26T00:00:00.000Z'),
          total_amount: 500,
          amount_paid: 0,
          status: 'overdue',
          student_id: 's2',
          students: null,
        },
        {
          id: 'i3',
          invoice_number: 'INV3',
          due_date: new Date('2026-07-26T00:00:00.000Z'),
          total_amount: null,
          amount_paid: null,
          status: 'pending',
          student_id: 's3',
          students: {
            first_name: 'Bo',
            last_name: 'M',
            admission_number: null,
          },
        },
      ]);
      const res = await service.getReportByTerm(U, 'term-1');
      expect(res.totalExpected).toBe('1500.00');
      expect(res.totalCollected).toBe('1000.00');
      expect(res.totalOutstanding).toBe('500.00');
      expect(res).toMatchObject({
        paidCount: 1,
        overdueCount: 1,
        pendingCount: 1,
      });
      expect(res.invoices[0]).toMatchObject({ student_name: 'Ada L' });
      expect(res.invoices[1]).toMatchObject({ student_name: '' });
      expect(res.invoices[2]).toMatchObject({ admission_number: '' });
    });

    it('derives totals from the term-wide groupBy, not the truncated take:2000 list', async () => {
      // Term with >2000 invoices: findMany returns only the truncated display
      // slice, but the groupBy aggregate covers every invoice. Totals/counts
      // must reflect the full term, not the reduced slice.
      prisma.invoices.groupBy.mockResolvedValueOnce([
        {
          status: 'paid',
          _sum: { total_amount: 9_000_000, amount_paid: 9_000_000 },
          _count: { _all: 5000 },
        },
      ]);
      prisma.invoices.findMany.mockResolvedValueOnce([
        {
          id: 'i1',
          invoice_number: 'INV1',
          due_date: new Date('2026-07-26T00:00:00.000Z'),
          total_amount: 1800,
          amount_paid: 1800,
          status: 'paid',
          student_id: 's1',
          students: {
            first_name: 'Ada',
            last_name: 'L',
            admission_number: 'A1',
          },
        },
      ]);
      const res = await service.getReportByTerm(U, 'term-1');
      expect(res.totalExpected).toBe('9000000.00');
      expect(res.totalCollected).toBe('9000000.00');
      expect(res.totalOutstanding).toBe('0.00');
      expect(res.paidCount).toBe(5000);
      // Display array is still just the truncated slice.
      expect(res.invoices).toHaveLength(1);
      // groupBy is term-scoped and status-grouped (unbounded).
      expect(prisma.invoices.groupBy).toHaveBeenCalledWith(
        expect.objectContaining({
          by: ['status', 'currency'],
          where: {
            tenant_id: T,
            term_id: 'term-1',
            deleted_at: null,
            status: { in: ['pending', 'partial', 'overdue', 'paid'] },
          },
        }),
      );
    });

    it('rounds float-accumulated group totals to 2dp', async () => {
      // 16.66+16.66+16.66 accumulates to 49.980000000000004 in JS floats;
      // the API must return exactly 49.98 / 30.6 / 19.38.
      prisma.invoices.groupBy.mockResolvedValueOnce([
        {
          status: 'paid',
          _sum: { total_amount: 16.66, amount_paid: 10.1 },
          _count: { _all: 1 },
        },
        {
          status: 'overdue',
          _sum: { total_amount: 16.66, amount_paid: 10.2 },
          _count: { _all: 1 },
        },
        {
          status: 'pending',
          _sum: { total_amount: 16.66, amount_paid: 10.3 },
          _count: { _all: 1 },
        },
      ]);
      const res = await service.getReportByTerm(U, 'term-1');
      expect(res.totalExpected).toBe('49.98');
      expect(res.totalCollected).toBe('30.60');
      expect(res.totalOutstanding).toBe('19.38');
    });
  });

  describe('sumTotalForStudent (R62)', () => {
    it('returns 0 without a tenant', async () => {
      prisma.profiles.findUnique.mockResolvedValueOnce(null);
      expect(await service.sumTotalForStudent(U, 's-1')).toBe(0);
      expect(prisma.invoices.aggregate).not.toHaveBeenCalled();
    });

    it('sums tenant+student-scoped non-deleted invoice totals (unbounded)', async () => {
      prisma.invoices.aggregate.mockResolvedValueOnce({
        _sum: { total_amount: 250000 },
      });
      const total = await service.sumTotalForStudent(U, 's-1');
      expect(total).toBe(250000);
      expect(prisma.invoices.aggregate).toHaveBeenCalledWith({
        where: {
          tenant_id: T,
          student_id: 's-1',
          deleted_at: null,
          OR: [
            { currency: { equals: 'KES', mode: 'insensitive' } },
            { currency: null },
          ],
        },
        _sum: { total_amount: true },
      });
    });

    it('treats a null aggregate sum as zero', async () => {
      prisma.invoices.aggregate.mockResolvedValueOnce({
        _sum: { total_amount: null },
      });
      expect(await service.sumTotalForStudent(U, 's-1')).toBe(0);
    });
  });

  describe('getCollectionByGrade', () => {
    it('returns [] without a tenant', async () => {
      prisma.profiles.findUnique.mockResolvedValueOnce(null);
      expect(await service.getCollectionByGrade(U)).toEqual([]);
      expect(prisma.$queryRaw).not.toHaveBeenCalled();
    });

    it('keeps each grade amount in its own normalized currency bucket', async () => {
      // Postgres numeric/bigint come back as string/BigInt — must coerce.
      prisma.$queryRaw.mockResolvedValueOnce([
        { grade: 'Grade 1', currency: 'KES', amount: '200' },
        { grade: 'Grade 1', currency: 'USD', amount: 60n },
      ]);
      const res = await service.getCollectionByGrade(U);
      expect(res).toEqual([
        { grade: 'Grade 1', currency: 'KES', amount: '200.00' },
        { grade: 'Grade 1', currency: 'USD', amount: '60.00' },
      ]);
    });

    it('aggregates server-side over ALL invoices, not a bounded 100-row slice', async () => {
      await service.getCollectionByGrade(U);
      // Root-cause fix: no bounded findMany slice — a single grouped SQL sum.
      expect(prisma.invoices.findMany).not.toHaveBeenCalled();
      expect(prisma.$queryRaw).toHaveBeenCalledTimes(1);
    });

    it('scopes the aggregate by tenant, deletion, active obligations, and active enrolment', async () => {
      await service.getCollectionByGrade(U);
      const sql = prisma.$queryRaw.mock.calls[0][0];
      const text = sql.strings.join(' ');
      expect(text).toContain('i.deleted_at IS NULL');
      expect(text).toContain(
        "i.status NOT IN ('draft', 'cancelled', 'void', 'refunded')",
      );
      expect(text).toContain('se.status = ANY(');
      expect(text).toContain('COALESCE(i.currency,');
      expect(text).toContain("GROUP BY COALESCE(gl.name, 'Unknown'),");
      expect(text).toMatch(/GROUP BY[\s\S]*,\s+2/);
      // tenant_id and the enrolled-status filter are bound parameters.
      expect(sql.values).toContain(T);
      expect(
        sql.values.filter((value: unknown) => value === 'KES'),
      ).toHaveLength(1);
    });
  });
});
