import { Test, TestingModule } from '@nestjs/testing';
import { AlumniStatsService } from './alumni-stats.service';
import { PrismaService } from '../prisma/prisma.service';

const TENANT = 't-1';

describe('AlumniStatsService', () => {
  let service: AlumniStatsService;
  let prisma: {
    alumni: { count: jest.Mock; groupBy: jest.Mock };
    alumni_contributions: { groupBy: jest.Mock };
  };

  beforeEach(async () => {
    prisma = {
      alumni: { count: jest.fn(), groupBy: jest.fn() },
      alumni_contributions: { groupBy: jest.fn() },
    };
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AlumniStatsService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    service = module.get(AlumniStatsService);
  });

  afterEach(() => jest.clearAllMocks());

  describe('getStatistics', () => {
    it('buckets graduation years into decades; mentors/publicProfiles are 0', async () => {
      prisma.alumni.count.mockResolvedValueOnce(40).mockResolvedValueOnce(8); // total, recent
      prisma.alumni.groupBy.mockResolvedValueOnce([
        { graduation_year: 1995, _count: { _all: 3 } },
        { graduation_year: 1998, _count: { _all: 2 } },
        { graduation_year: 2003, _count: { _all: 5 } },
      ]);
      const res = await service.getStatistics(TENANT);
      expect(res).toEqual({
        total: 40,
        recentGraduates: 8,
        mentors: 0,
        publicProfiles: 0,
        byDecade: { '1990': 5, '2000': 5 },
      });
    });
  });

  describe('getDonationStats', () => {
    it('aggregates totals + maps contribution types', async () => {
      prisma.alumni_contributions.groupBy.mockResolvedValueOnce([
        {
          contribution_type: 'monetary',
          _count: { _all: 4 },
          _sum: { amount: 4000 },
        },
        {
          contribution_type: 'Scholarship Fund',
          _count: { _all: 2 },
          _sum: { amount: 2000 },
        },
        {
          contribution_type: 'in_kind',
          _count: { _all: 1 },
          _sum: { amount: null },
        },
        {
          contribution_type: 'infrastructure',
          _count: { _all: 1 },
          _sum: { amount: 500 },
        },
        {
          contribution_type: 'mystery',
          _count: { _all: 3 },
          _sum: { amount: 100 },
        },
      ]);
      const res = await service.getDonationStats(TENANT);
      expect(res.totalDonations).toBe(11);
      expect(res.totalAmount).toBe(6600);
      expect(res.byType).toEqual({
        monetary: 4,
        inKind: 1,
        scholarship: 2,
        infrastructure: 1,
      });
    });

    it('applies a year window when given', async () => {
      prisma.alumni_contributions.groupBy.mockResolvedValueOnce([]);
      await service.getDonationStats(TENANT, 2025);
      const where = prisma.alumni_contributions.groupBy.mock.calls[0][0].where;
      expect(where.created_at.gte.toISOString()).toBe(
        '2025-01-01T00:00:00.000Z',
      );
      expect(where.created_at.lt.toISOString()).toBe(
        '2026-01-01T00:00:00.000Z',
      );
    });

    it('omits the year window when not given', async () => {
      prisma.alumni_contributions.groupBy.mockResolvedValueOnce([]);
      await service.getDonationStats(TENANT);
      expect(
        prisma.alumni_contributions.groupBy.mock.calls[0][0].where,
      ).toEqual({
        tenant_id: TENANT,
      });
    });
  });
});
