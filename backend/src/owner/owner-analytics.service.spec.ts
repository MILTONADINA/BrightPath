import { Test, TestingModule } from '@nestjs/testing';
import { Prisma } from '@prisma/client';
import { OwnerAnalyticsService } from './owner-analytics.service';
import { PrismaService } from '../prisma/prisma.service';

describe('OwnerAnalyticsService', () => {
  let service: OwnerAnalyticsService;
  const mockPrisma = {
    attendance_entries: { count: jest.fn() },
    invoices: { aggregate: jest.fn() },
    // The aggregate is narrowed to ONE denomination (resolveTenantCurrency +
    // sameCurrencyWhere); summing across currencies produced a scalar in no
    // currency at all, which the Owner Console printed under a literal "$".
    tenants: { findUnique: jest.fn().mockResolvedValue({ currency: 'KES' }) },
    schools: { findMany: jest.fn() },
    students: { groupBy: jest.fn() },
    staff: { groupBy: jest.fn() },
    user_roles: { findMany: jest.fn() },
  };

  const mockTenantId = 'tenant-uuid-1';

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        OwnerAnalyticsService,
        { provide: PrismaService, useValue: mockPrisma },
      ],
    }).compile();
    service = module.get<OwnerAnalyticsService>(OwnerAnalyticsService);
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('getAggregatedMetrics', () => {
    it('aggregates revenue/invoiced over the full date range (no 100-row cap)', async () => {
      // Per-student entries: total 1000 (first count), 900 present (second count).
      mockPrisma.attendance_entries.count
        .mockResolvedValueOnce(1000)
        .mockResolvedValueOnce(900);
      mockPrisma.invoices.aggregate.mockResolvedValue({
        _sum: { amount_paid: 75000, total_amount: 100000 },
      });

      const result = await service.getAggregatedMetrics(mockTenantId, {
        start: '2026-01-01',
        end: '2026-01-31',
      });

      // No findMany/take:100 path — uses aggregate/count.
      expect(mockPrisma.invoices.aggregate).toHaveBeenCalledTimes(1);
      expect(mockPrisma.attendance_entries.count).toHaveBeenCalledTimes(2);
      const invWhere = mockPrisma.invoices.aggregate.mock.calls[0][0].where;
      expect(invWhere).toEqual({
        tenant_id: mockTenantId,
        deleted_at: null,
        created_at: {
          gte: new Date('2026-01-01'),
          // EXCLUSIVE next-midnight. `lte: 2026-01-31T00:00:00Z` excluded
          // everything invoiced DURING 31 January, so start=end=today read
          // zero however much was invoiced that day.
          lt: new Date('2026-02-01'),
        },
        // Real obligations only — a `draft` (every invoice is born draft) or
        // `cancelled` (written off, total_amount retained) invoice must not
        // inflate the denominator behind collection_rate.
        status: { in: ['pending', 'partial', 'overdue', 'paid'] },
        // …and ONE denomination. Feature 19 FR-009: a NULL currency matches
        // no currency, so legacy unit-less rows are never folded into KES.
        currency: { equals: 'KES', mode: 'insensitive' },
      });
      // Total count scopes entries by the related record's attendance date.
      expect(
        mockPrisma.attendance_entries.count.mock.calls[0][0].where,
      ).toEqual({
        tenant_id: mockTenantId,
        attendance_records: {
          is: {
            date: { gte: new Date('2026-01-01'), lte: new Date('2026-01-31') },
          },
        },
      });
      // Present count additionally filters status: 'present'.
      expect(
        mockPrisma.attendance_entries.count.mock.calls[1][0].where,
      ).toEqual({
        tenant_id: mockTenantId,
        status: 'present',
        attendance_records: {
          is: {
            date: { gte: new Date('2026-01-01'), lte: new Date('2026-01-31') },
          },
        },
      });
      // 1000 entries counted, 900 present → 90%.
      expect(result).toEqual({
        attendance_rate: 90,
        collection_rate: 75,
        total_revenue: '75000.00',
        total_invoiced: '100000.00',
        currency: 'KES',
      });
    });

    it('treats null aggregate sums and empty attendance as zero', async () => {
      mockPrisma.attendance_entries.count
        .mockResolvedValueOnce(0)
        .mockResolvedValueOnce(0);
      mockPrisma.invoices.aggregate.mockResolvedValue({
        _sum: { amount_paid: null, total_amount: null },
      });

      const result = await service.getAggregatedMetrics(mockTenantId);

      expect(result).toEqual({
        attendance_rate: 0,
        collection_rate: 0,
        total_revenue: '0.00',
        total_invoiced: '0.00',
        currency: 'KES',
      });
    });

    it('keeps Decimal sums exact on the response boundary', async () => {
      mockPrisma.attendance_entries.count
        .mockResolvedValueOnce(1)
        .mockResolvedValueOnce(1);
      mockPrisma.invoices.aggregate.mockResolvedValue({
        _sum: {
          amount_paid: new Prisma.Decimal('9007199254740992.01'),
          total_amount: new Prisma.Decimal('18014398509481984.02'),
        },
      });

      const result = await service.getAggregatedMetrics(mockTenantId);

      expect(result.total_revenue).toBe('9007199254740992.01');
      expect(result.total_invoiced).toBe('18014398509481984.02');
      expect(result.collection_rate).toBe(50);
    });
  });

  describe('getSchoolComparison', () => {
    it('maps student/staff counts onto schools', async () => {
      mockPrisma.schools.findMany.mockResolvedValue([
        { id: 's1', name: 'Alpha', organization_id: 'org1' },
        { id: 's2', name: 'Beta', organization_id: 'org2' },
      ]);
      mockPrisma.students.groupBy.mockResolvedValue([
        { organization_id: 'org1', _count: { id: 120 } },
      ]);
      mockPrisma.staff.groupBy.mockResolvedValue([
        { organization_id: 'org2', _count: { id: 15 } },
      ]);

      const result = await service.getSchoolComparison(mockTenantId);

      expect(result).toEqual([
        expect.objectContaining({
          school_id: 's1',
          school_name: 'Alpha',
          student_count: 120,
          staff_count: 0,
        }),
        expect.objectContaining({
          school_id: 's2',
          school_name: 'Beta',
          student_count: 0,
          staff_count: 15,
        }),
      ]);
    });

    it('INV-TRUTH-004 exhausts school pages before organization de-duplication', async () => {
      const firstPage = Array.from({ length: 100 }, (_, index) => ({
        id: `same-org-${index}`,
        name: `Alpha ${index}`,
        is_active: true,
        organization_id: 'org1',
        principal_id: null,
      }));
      mockPrisma.schools.findMany
        .mockImplementationOnce(async () => firstPage)
        .mockImplementationOnce(async () => [
          {
            id: 'second-org-after-cap',
            name: 'Zulu',
            is_active: true,
            organization_id: 'org2',
            principal_id: null,
          },
        ]);
      mockPrisma.students.groupBy.mockResolvedValue([]);
      mockPrisma.staff.groupBy.mockResolvedValue([]);

      const result = await service.getSchoolComparison(mockTenantId);

      expect(result.map((row) => row.school_id)).toContain(
        'second-org-after-cap',
      );
      expect(mockPrisma.schools.findMany).toHaveBeenNthCalledWith(
        2,
        expect.objectContaining({ cursor: { id: 'same-org-99' }, skip: 1 }),
      );
    });

    it('keeps ORG_ADMIN analytics within the organization on its own role row', async () => {
      mockPrisma.user_roles.findMany.mockResolvedValue([
        { role: 'org_admin', organization_id: 'org1' },
        { role: 'teacher', organization_id: 'org2' },
      ]);
      mockPrisma.schools.findMany.mockResolvedValue([]);
      mockPrisma.students.groupBy.mockResolvedValue([]);
      mockPrisma.staff.groupBy.mockResolvedValue([]);

      await service.getSchoolComparison(mockTenantId, undefined, 'org-admin-1');

      expect(mockPrisma.schools.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            tenant_id: mockTenantId,
            organization_id: { in: ['org1'] },
          }),
        }),
      );
      for (const aggregate of [
        mockPrisma.students.groupBy,
        mockPrisma.staff.groupBy,
      ]) {
        expect(aggregate).toHaveBeenCalledWith(
          expect.objectContaining({
            where: expect.objectContaining({
              tenant_id: mockTenantId,
              organization_id: { in: ['org1'] },
            }),
          }),
        );
      }
    });
  });

  /**
   * The Owner Console printed `${(stats?.total_revenue || 0).toLocaleString()}`
   * — a literal dollar sign — over a sum taken across every denomination the
   * tenant bills in. This aggregate is now narrowed to one unit and states it.
   */
  describe('currency narrowing', () => {
    it("REGRESSION: narrows the aggregate to the TENANT's currency and names it", async () => {
      mockPrisma.tenants.findUnique.mockResolvedValueOnce({ currency: 'NGN' });
      mockPrisma.attendance_entries.count.mockResolvedValue(0);
      mockPrisma.invoices.aggregate.mockResolvedValue({
        _sum: { amount_paid: 1, total_amount: 2 },
      });

      const result = await service.getAggregatedMetrics(mockTenantId);

      expect(result.currency).toBe('NGN');
      // A non-default currency narrows exactly; the default also admits the
      // legacy NULL rows (sameCurrencyWhere).
      expect(
        mockPrisma.invoices.aggregate.mock.calls.at(-1)?.[0].where,
      ).toMatchObject({
        currency: { equals: 'NGN', mode: 'insensitive' },
      });
    });

    // Feature 19 FR-009 (BP-GLOBAL-AC-006): there is no default currency; a
    // NULL row is unresolved and forms no part of a KES total.
    it('excludes legacy NULL-currency rows even for a KES tenant', async () => {
      mockPrisma.tenants.findUnique.mockResolvedValueOnce({ currency: 'KES' });
      mockPrisma.attendance_entries.count.mockResolvedValue(0);
      mockPrisma.invoices.aggregate.mockResolvedValue({
        _sum: { amount_paid: 0, total_amount: 0 },
      });

      await service.getAggregatedMetrics(mockTenantId);

      const where = mockPrisma.invoices.aggregate.mock.calls.at(-1)?.[0].where;
      expect(where.currency).toEqual({ equals: 'KES', mode: 'insensitive' });
      expect(where.OR).toBeUndefined();
    });
  });

  /**
   * `invoices.created_at` is @db.Timestamptz — an INSTANT. The filter was
   * `lte: new Date(end)`, i.e. the end date's own UTC midnight, so every row
   * recorded during the end date fell outside the window and a single-day
   * report returned zero.
   */
  describe('end-of-range inclusivity', () => {
    it('REGRESSION: includes rows recorded DURING the end date', async () => {
      mockPrisma.tenants.findUnique.mockResolvedValue({ currency: 'KES' });
      mockPrisma.attendance_entries.count.mockResolvedValue(0);
      mockPrisma.invoices.aggregate.mockResolvedValue({
        _sum: { amount_paid: 0, total_amount: 0 },
      });

      await service.getAggregatedMetrics(mockTenantId, {
        start: '2026-08-21',
        end: '2026-08-21',
      });

      const where = mockPrisma.invoices.aggregate.mock.calls.at(-1)?.[0].where;
      expect(where.created_at).toEqual({
        gte: new Date('2026-08-21'),
        lt: new Date('2026-08-22'),
      });
      // An invoice at 23:30 on the end date is inside the window.
      const late = new Date('2026-08-21T23:30:00.000Z');
      expect(late >= where.created_at.gte && late < where.created_at.lt).toBe(
        true,
      );
    });

    it('leaves the @db.Date attendance filter inclusive, where lte is correct', async () => {
      mockPrisma.tenants.findUnique.mockResolvedValue({ currency: 'KES' });
      mockPrisma.attendance_entries.count.mockResolvedValue(0);
      mockPrisma.invoices.aggregate.mockResolvedValue({
        _sum: { amount_paid: 0, total_amount: 0 },
      });

      await service.getAggregatedMetrics(mockTenantId, {
        start: '2026-08-01',
        end: '2026-08-21',
      });

      // attendance_records.date is a calendar DAY stored at UTC midnight, so
      // `lte` that midnight includes the day itself.
      expect(
        mockPrisma.attendance_entries.count.mock.calls.at(-1)?.[0].where
          .attendance_records.is.date,
      ).toEqual({ gte: new Date('2026-08-01'), lte: new Date('2026-08-21') });
    });
  });
});
