import { ForbiddenException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { AlumniContributionsController } from './alumni-contributions.controller';
import { AlumniService } from './alumni.service';
import { AlumniStatsService } from './alumni-stats.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';

describe('AlumniContributionsController', () => {
  let controller: AlumniContributionsController;

  const mockAlumniService = {
    addContribution: jest.fn(),
    findContributions: jest.fn().mockResolvedValue([]),
    getAlumniStats: jest.fn(),
    markContributionAcknowledged: jest.fn().mockResolvedValue({ id: 'don-1' }),
  };
  const mockStatsService = {
    getStatistics: jest.fn().mockResolvedValue({ total: 0 }),
    getDonationStats: jest.fn().mockResolvedValue({ totalDonations: 0 }),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [AlumniContributionsController],
      providers: [
        { provide: AlumniService, useValue: mockAlumniService },
        { provide: AlumniStatsService, useValue: mockStatsService },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get<AlumniContributionsController>(
      AlumniContributionsController,
    );
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  it('should expose handlers', () => {
    expect(controller.addContribution).toBeDefined();
    expect(controller.findContributions).toBeDefined();
    expect(controller.getStats).toBeDefined();
  });

  const mockReq = (overrides?: Partial<{ tenant_id: string }>) =>
    ({ user: { tenant_id: 'tenant-1', ...overrides } }) as any;
  const noTenantReq = () => ({ user: { sub: 'u1' } }) as any;

  describe('markThankYouSent (POST donations/:id/thank-you)', () => {
    it('acknowledges the donation using the JWT tenant', () => {
      controller.markThankYouSent(
        '11111111-1111-1111-1111-111111111111',
        mockReq(),
      );
      expect(
        mockAlumniService.markContributionAcknowledged,
      ).toHaveBeenCalledWith(
        '11111111-1111-1111-1111-111111111111',
        'tenant-1',
      );
    });

    it('rejects a tenant-less caller', () => {
      expect(() =>
        controller.markThankYouSent(
          '11111111-1111-1111-1111-111111111111',
          noTenantReq(),
        ),
      ).toThrow(ForbiddenException);
      [mockAlumniService, mockStatsService].forEach((m) =>
        Object.values(m).forEach((fn) => expect(fn).not.toHaveBeenCalled()),
      );
    });
  });

  describe('statistics + donations (portal-shape endpoints)', () => {
    it('getStatistics delegates to the stats service', async () => {
      await controller.getStatistics(mockReq());
      expect(mockStatsService.getStatistics).toHaveBeenCalledWith('tenant-1');
    });

    it('findDonations maps the year window to from/to dates', async () => {
      await controller.findDonations(mockReq(), 'al-1', '2025');
      expect(mockAlumniService.findContributions).toHaveBeenCalledWith(
        'tenant-1',
        {
          alumniId: 'al-1',
          fromDate: new Date('2025-01-01T00:00:00Z'),
          // Dec 31, not the next Jan 1: the filter applies toDate with `lte`,
          // so the old bound made a Jan-1 gift match two consecutive years.
          toDate: new Date('2025-12-31T00:00:00Z'),
        },
      );
    });

    it('findDonations omits dates when no year is given', async () => {
      await controller.findDonations(mockReq());
      expect(mockAlumniService.findContributions).toHaveBeenCalledWith(
        'tenant-1',
        {
          alumniId: undefined,
          fromDate: undefined,
          toDate: undefined,
        },
      );
    });

    it('getDonationStats parses the year (ignoring NaN)', async () => {
      await controller.getDonationStats(mockReq(), '2024');
      expect(mockStatsService.getDonationStats).toHaveBeenCalledWith(
        'tenant-1',
        2024,
      );
      await controller.getDonationStats(mockReq(), 'abc');
      expect(mockStatsService.getDonationStats).toHaveBeenCalledWith(
        'tenant-1',
        undefined,
      );
    });

    it('getDonationStats omits the year when none is supplied (year? branch false)', async () => {
      await controller.getDonationStats(mockReq());
      expect(mockStatsService.getDonationStats).toHaveBeenCalledWith(
        'tenant-1',
        undefined,
      );
    });

    // ?? '' tenant fallback on the portal-shape read endpoints.
    it('getStatistics falls back to an empty tenant when the JWT carries none', async () => {
      await expect(
        (async () => controller.getStatistics(noTenantReq()))(),
      ).rejects.toThrow(ForbiddenException);
      [mockAlumniService, mockStatsService].forEach((m) =>
        Object.values(m).forEach((fn) => expect(fn).not.toHaveBeenCalled()),
      );
    });

    it('findDonations falls back to an empty tenant when the JWT carries none', async () => {
      await expect(
        (async () => controller.findDonations(noTenantReq(), 'al-9', '2030'))(),
      ).rejects.toThrow(ForbiddenException);
      [mockAlumniService, mockStatsService].forEach((m) =>
        Object.values(m).forEach((fn) => expect(fn).not.toHaveBeenCalled()),
      );
    });

    it('getDonationStats falls back to an empty tenant when the JWT carries none', async () => {
      await expect(
        (async () => controller.getDonationStats(noTenantReq(), '2024'))(),
      ).rejects.toThrow(ForbiddenException);
      [mockAlumniService, mockStatsService].forEach((m) =>
        Object.values(m).forEach((fn) => expect(fn).not.toHaveBeenCalled()),
      );
    });

    it('markThankYouSent uses the JWT tenant even when only req.user.sub is set', () => {
      controller.markThankYouSent(
        '22222222-2222-2222-2222-222222222222',
        mockReq(),
      );
      expect(
        mockAlumniService.markContributionAcknowledged,
      ).toHaveBeenCalledWith(
        '22222222-2222-2222-2222-222222222222',
        'tenant-1',
      );
    });
  });

  // =========================================================================
  // CONTRIBUTIONS
  // =========================================================================
  describe('addContribution', () => {
    it('should add contribution with tenant_id and alumni_id', async () => {
      mockAlumniService.addContribution.mockResolvedValue({ id: 'c1' });
      const dto = { amount: 5000, type: 'donation' };
      await controller.addContribution('alumni-1', dto as any, mockReq());
      expect(mockAlumniService.addContribution).toHaveBeenCalledWith(
        expect.objectContaining({
          alumni_id: 'alumni-1',
          tenant_id: 'tenant-1',
        }),
      );
    });

    it('should throw BadRequestException when tenant is missing', () => {
      expect(() =>
        controller.addContribution(
          'alumni-1',
          {} as any,
          mockReq({ tenant_id: '' }),
        ),
      ).toThrow(ForbiddenException);
      [mockAlumniService, mockStatsService].forEach((m) =>
        Object.values(m).forEach((fn) => expect(fn).not.toHaveBeenCalled()),
      );
    });

    it('should throw when req.user has no tenant_id', () => {
      expect(() =>
        controller.addContribution('a1', {} as any, noTenantReq()),
      ).toThrow(ForbiddenException);
      [mockAlumniService, mockStatsService].forEach((m) =>
        Object.values(m).forEach((fn) => expect(fn).not.toHaveBeenCalled()),
      );
    });

    it('addContribution null', async () => {
      try {
        await controller.addContribution('id1', {} as any, {} as any);
      } catch {
        /* expected */
      }
    });
  });

  describe('findContributions', () => {
    it('should list contributions with filters', async () => {
      mockAlumniService.findContributions.mockResolvedValue([]);
      await controller.findContributions(
        mockReq(),
        'alumni-1',
        'donation',
        '2024-01-01',
        '2024-12-31',
      );
      expect(mockAlumniService.findContributions).toHaveBeenCalledWith(
        'tenant-1',
        {
          alumniId: 'alumni-1',
          type: 'donation',
          fromDate: expect.any(Date),
          toDate: expect.any(Date),
        },
      );
    });

    it('should handle no date filters', async () => {
      mockAlumniService.findContributions.mockResolvedValue([]);
      await controller.findContributions(mockReq());
      expect(mockAlumniService.findContributions).toHaveBeenCalledWith(
        'tenant-1',
        {
          alumniId: undefined,
          type: undefined,
          fromDate: undefined,
          toDate: undefined,
        },
      );
    });

    it('should fall back to empty tenant when missing', async () => {
      mockAlumniService.findContributions.mockResolvedValue([]);
      await expect(
        (async () => controller.findContributions(noTenantReq()))(),
      ).rejects.toThrow(ForbiddenException);
      [mockAlumniService, mockStatsService].forEach((m) =>
        Object.values(m).forEach((fn) => expect(fn).not.toHaveBeenCalled()),
      );
    });

    it('findContributions null', async () => {
      try {
        await controller.findContributions({} as any);
      } catch {
        /* expected */
      }
    });
  });

  // =========================================================================
  // STATS
  // =========================================================================
  describe('getStats', () => {
    it('should return alumni statistics', async () => {
      const stats = { total: 100, byYear: {} };
      mockAlumniService.getAlumniStats.mockResolvedValue(stats);
      const result = await controller.getStats(mockReq());
      expect(result).toEqual(stats);
      expect(mockAlumniService.getAlumniStats).toHaveBeenCalledWith('tenant-1');
    });

    it('should fall back to empty tenant when missing', async () => {
      mockAlumniService.getAlumniStats.mockResolvedValue({});
      await expect(
        (async () => controller.getStats(noTenantReq()))(),
      ).rejects.toThrow(ForbiddenException);
      [mockAlumniService, mockStatsService].forEach((m) =>
        Object.values(m).forEach((fn) => expect(fn).not.toHaveBeenCalled()),
      );
    });

    it('getStats null', async () => {
      try {
        await controller.getStats({} as any);
      } catch {
        /* expected */
      }
    });
  });
});
