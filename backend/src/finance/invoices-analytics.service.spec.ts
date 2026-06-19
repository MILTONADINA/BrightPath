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
      invoices: {
        aggregate: jest.fn(),
        count: jest.fn(),
        findMany: jest.fn().mockResolvedValue([]),
      },
      grade_levels: { findMany: jest.fn().mockResolvedValue([]) },
    };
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
      });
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
  });

  describe('getReportByTerm', () => {
    it('returns the empty base shape without a tenant', async () => {
      prisma.profiles.findUnique.mockResolvedValueOnce(null);
      const res = await service.getReportByTerm(U, 'term-1');
      expect(res.invoices).toEqual([]);
      expect(res.totalExpected).toBe(0);
      expect(prisma.invoices.findMany).not.toHaveBeenCalled();
    });

    it('tallies paid / overdue / pending and maps invoice rows', async () => {
      prisma.invoices.findMany.mockResolvedValueOnce([
        {
          id: 'i1',
          invoice_number: 'INV1',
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
          total_amount: 500,
          amount_paid: 0,
          status: 'overdue',
          student_id: 's2',
          students: null,
        },
        {
          id: 'i3',
          invoice_number: 'INV3',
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
      expect(res.totalExpected).toBe(1500);
      expect(res.totalCollected).toBe(1000);
      expect(res.totalOutstanding).toBe(500);
      expect(res).toMatchObject({
        paidCount: 1,
        overdueCount: 1,
        pendingCount: 1,
      });
      expect(res.invoices[0]).toMatchObject({ student_name: 'Ada L' });
      expect(res.invoices[1]).toMatchObject({ student_name: '' });
      expect(res.invoices[2]).toMatchObject({ admission_number: '' });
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
        where: { tenant_id: T, student_id: 's-1', deleted_at: null },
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
    });

    it('buckets paid amounts by grade name, defaulting to Unknown', async () => {
      prisma.invoices.findMany.mockResolvedValueOnce([
        {
          amount_paid: 200,
          students: {
            student_enrollments: [{ grade_level_id: 'g1' }],
          },
        },
        {
          amount_paid: 50,
          students: {
            student_enrollments: [{ grade_level_id: 'g-missing' }],
          },
        },
        {
          amount_paid: null,
          students: { student_enrollments: [] },
        },
        {
          amount_paid: 10,
          students: null,
        },
      ]);
      prisma.grade_levels.findMany.mockResolvedValueOnce([
        { id: 'g1', name: 'Grade 1' },
      ]);
      const res = await service.getCollectionByGrade(U);
      const byGrade = Object.fromEntries(res.map((r) => [r.grade, r.amount]));
      expect(byGrade['Grade 1']).toBe(200);
      // g-missing (not in map), null enroll, and null students all bucket to Unknown
      expect(byGrade['Unknown']).toBe(60);
    });

    it('excludes soft-deleted invoices (deleted_at: null) like every sibling read', async () => {
      prisma.invoices.findMany.mockResolvedValueOnce([]);
      prisma.grade_levels.findMany.mockResolvedValueOnce([]);
      await service.getCollectionByGrade(U);
      const where = prisma.invoices.findMany.mock.calls[0][0].where;
      expect(where).toMatchObject({
        tenant_id: T,
        deleted_at: null,
        status: { in: ['paid', 'partial'] },
      });
    });
  });
});
