import { Test, TestingModule } from '@nestjs/testing';
import { OwnerAnalyticsService } from './owner-analytics.service';
import { PrismaService } from '../prisma/prisma.service';

describe('OwnerAnalyticsService', () => {
  let service: OwnerAnalyticsService;
  const mockPrisma = {
    attendance_entries: { count: jest.fn() },
    invoices: { aggregate: jest.fn() },
    schools: { findMany: jest.fn() },
    students: { groupBy: jest.fn() },
    staff: { groupBy: jest.fn() },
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
          lte: new Date('2026-01-31'),
        },
        // Real obligations only — a `draft` (every invoice is born draft) or
        // `cancelled` (written off, total_amount retained) invoice must not
        // inflate the denominator behind collection_rate.
        status: { in: ['pending', 'partial', 'overdue', 'paid'] },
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
        total_revenue: 75000,
        total_invoiced: 100000,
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
        total_revenue: 0,
        total_invoiced: 0,
      });
    });

    it('coerces Decimal sums via Number()', async () => {
      mockPrisma.attendance_entries.count
        .mockResolvedValueOnce(1)
        .mockResolvedValueOnce(1);
      // Simulate Prisma Decimal-like objects.
      mockPrisma.invoices.aggregate.mockResolvedValue({
        _sum: {
          amount_paid: { toString: () => '50.5' } as unknown as number,
          total_amount: { toString: () => '200.25' } as unknown as number,
        },
      });

      const result = await service.getAggregatedMetrics(mockTenantId);

      expect(result.total_revenue).toBe(50.5);
      expect(result.total_invoiced).toBe(200.25);
      expect(result.collection_rate).toBe(25); // 50.5/200.25*100 rounded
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
  });
});
