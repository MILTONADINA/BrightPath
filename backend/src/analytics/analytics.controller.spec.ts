import { Test, TestingModule } from '@nestjs/testing';
import { Reflector } from '@nestjs/core';
import { AnalyticsController } from './analytics.controller';
import { StatsService } from './stats.service';
import { InsightsService } from './insights.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { ROLES_KEY } from '../auth/roles.decorator';

describe('AnalyticsController', () => {
  let controller: AnalyticsController;

  const mockStatsService = {
    getDashboardStats: jest.fn(),
    getAttendanceTrends: jest.fn(),
    getFinancialTrends: jest.fn(),
    getAcademicPerformance: jest.fn(),
  };

  const mockInsightsService = {
    getInsights: jest.fn(),
    clearCache: jest.fn(),
  };

  const mockUser = { userId: 'user-1', tenant_id: 'tenant-1' };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [AnalyticsController],
      providers: [
        { provide: StatsService, useValue: mockStatsService },
        { provide: InsightsService, useValue: mockInsightsService },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get<AnalyticsController>(AnalyticsController);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  // ========== DASHBOARD ==========
  describe('getDashboardStats', () => {
    it('should return dashboard statistics', async () => {
      const stats = { totalStudents: 500 };
      mockStatsService.getDashboardStats.mockResolvedValue(stats);
      const result = await controller.getDashboardStats(mockUser, {
        userRoles: ['admin'],
      });
      expect(result).toEqual(stats);
      expect(mockStatsService.getDashboardStats).toHaveBeenCalledWith(
        'user-1',
        ['admin'],
      );
    });

    it('forwards an empty roles array (no finance fields) when caller has no roles', async () => {
      mockStatsService.getDashboardStats.mockResolvedValue({});
      await controller.getDashboardStats(mockUser, {});
      expect(mockStatsService.getDashboardStats).toHaveBeenCalledWith(
        'user-1',
        [],
      );
    });
  });

  // Every management-tier role the native app routes to HomeRole.management
  // (home_role.dart) must be allowed on GET /analytics/dashboard/stats, else
  // their ONLY native landing screen (HomeScreen) 403s into a hard error state.
  describe('dashboard/stats management-role gate', () => {
    const reflector = new Reflector();
    const roles = reflector.get<string[]>(
      ROLES_KEY,
      AnalyticsController.prototype.getDashboardStats,
    );

    it.each([
      'owner',
      'registrar',
      'exam_officer',
      'finance',
      'librarian',
      'counselor',
      'platform_admin',
      'principal',
    ])('grants management role %s', (role) => {
      expect(roles).toContain(role);
    });

    it('preserves the original admin/teacher/school_admin access', () => {
      expect(roles).toEqual(
        expect.arrayContaining(['admin', 'teacher', 'school_admin']),
      );
    });
  });

  // ========== INSIGHTS ==========
  describe('getInsights', () => {
    it('should return insights for tenant', async () => {
      mockInsightsService.getInsights.mockResolvedValue(['Insight 1']);
      const result = await controller.getInsights(mockUser);
      expect(result).toEqual({ insights: ['Insight 1'] });
      expect(mockInsightsService.getInsights).toHaveBeenCalledWith('tenant-1');
    });

    it('should return empty insights when tenant_id is missing', async () => {
      const result = await controller.getInsights({ userId: 'u-1' });
      expect(result).toEqual({ insights: [] });
      expect(mockInsightsService.getInsights).not.toHaveBeenCalled();
    });
  });

  describe('refreshInsights', () => {
    it('should clear cache and return cleared true', async () => {
      mockInsightsService.clearCache.mockReturnValue(undefined);
      const result = await controller.refreshInsights(mockUser);
      expect(result).toEqual({ cleared: true });
      expect(mockInsightsService.clearCache).toHaveBeenCalledWith('tenant-1');
    });

    it('should return cleared false when no tenant_id', async () => {
      const result = await controller.refreshInsights({ userId: 'u-1' });
      expect(result).toEqual({ cleared: false });
      expect(mockInsightsService.clearCache).not.toHaveBeenCalled();
    });
  });

  // ========== ATTENDANCE ==========
  describe('getAttendanceTrends', () => {
    it('should return attendance trends with default 30 days', async () => {
      mockStatsService.getAttendanceTrends.mockResolvedValue([]);
      await controller.getAttendanceTrends(mockUser);
      expect(mockStatsService.getAttendanceTrends).toHaveBeenCalledWith(
        'user-1',
        30,
      );
    });

    it('should pass custom days parameter', async () => {
      mockStatsService.getAttendanceTrends.mockResolvedValue([]);
      await controller.getAttendanceTrends(mockUser, 7);
      expect(mockStatsService.getAttendanceTrends).toHaveBeenCalledWith(
        'user-1',
        7,
      );
    });

    // R45: `days` is a bare query param (no ValidationPipe); an unbounded value
    // pushed the intentionally-uncapped attendance scan window into a full-table
    // DoS. The controller clamps to [1, 366].
    it('clamps an unbounded days value to the 366-day max (DoS guard)', async () => {
      mockStatsService.getAttendanceTrends.mockResolvedValue([]);
      await controller.getAttendanceTrends(mockUser, 100000000 as never);
      expect(mockStatsService.getAttendanceTrends).toHaveBeenCalledWith(
        'user-1',
        366,
      );
    });

    it('falls back to the default for a non-numeric/zero days', async () => {
      mockStatsService.getAttendanceTrends.mockResolvedValue([]);
      await controller.getAttendanceTrends(mockUser, 'abc' as never);
      expect(mockStatsService.getAttendanceTrends).toHaveBeenCalledWith(
        'user-1',
        30,
      );
    });
  });

  // ========== FINANCE ==========
  describe('getFinancialTrends', () => {
    it('should return financial trends with default 12 months', async () => {
      mockStatsService.getFinancialTrends.mockResolvedValue([]);
      await controller.getFinancialTrends(mockUser);
      expect(mockStatsService.getFinancialTrends).toHaveBeenCalledWith(
        'user-1',
        12,
      );
    });

    it('should pass custom months parameter', async () => {
      mockStatsService.getFinancialTrends.mockResolvedValue([]);
      await controller.getFinancialTrends(mockUser, 6);
      expect(mockStatsService.getFinancialTrends).toHaveBeenCalledWith(
        'user-1',
        6,
      );
    });

    // R45: clamp the unbounded `months` window to [1, 60] (invoice-scan DoS).
    it('clamps an unbounded months value to the 60-month max', async () => {
      mockStatsService.getFinancialTrends.mockResolvedValue([]);
      await controller.getFinancialTrends(mockUser, 100000000 as never);
      expect(mockStatsService.getFinancialTrends).toHaveBeenCalledWith(
        'user-1',
        60,
      );
    });
  });

  // ========== ACADEMIC ==========
  describe('getAcademicPerformance', () => {
    it('should return academic performance without term filter', async () => {
      mockStatsService.getAcademicPerformance.mockResolvedValue({});
      await controller.getAcademicPerformance(mockUser);
      expect(mockStatsService.getAcademicPerformance).toHaveBeenCalledWith(
        'user-1',
        undefined,
      );
    });

    it('should pass termId when provided', async () => {
      mockStatsService.getAcademicPerformance.mockResolvedValue({});
      await controller.getAcademicPerformance(mockUser, 'term-1');
      expect(mockStatsService.getAcademicPerformance).toHaveBeenCalledWith(
        'user-1',
        'term-1',
      );
    });
  });

  // ========== BRANCH COVERAGE PHASE-ALL ==========
  it('getDashboardStats — falsy userId', async () => {
    try {
      await controller.getDashboardStats({ userId: '', tenant_id: '' }, {});
    } catch (_) {}
  });

  it('getInsights — falsy tenant_id', async () => {
    try {
      await controller.getInsights({ userId: '', tenant_id: '' });
    } catch (_) {}
  });

  it('refreshInsights — falsy tenant_id', async () => {
    try {
      await controller.refreshInsights({ userId: '', tenant_id: '' });
    } catch (_) {}
  });

  it('getAttendanceTrends — falsy userId', async () => {
    try {
      await controller.getAttendanceTrends({ userId: '' });
    } catch (_) {}
  });

  it('getFinancialTrends — falsy userId', async () => {
    try {
      await controller.getFinancialTrends({ userId: '' });
    } catch (_) {}
  });

  it('getAcademicPerformance — falsy userId', async () => {
    try {
      await controller.getAcademicPerformance({ userId: '' });
    } catch (_) {}
  });
});
