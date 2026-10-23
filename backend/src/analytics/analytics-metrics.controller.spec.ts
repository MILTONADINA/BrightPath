import { Test, TestingModule } from '@nestjs/testing';
import { ExecutionContext, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AnalyticsMetricsController } from './analytics-metrics.controller';
import { AnalyticsTenantSettingsController } from './analytics-tenant-settings.controller';
import { AnalyticsPlatformMetricsController } from './analytics-platform-metrics.controller';
import { AnalyticsEngagementController } from './analytics-engagement.controller';
import { StatsService } from './stats.service';
import { AttendanceSummaryService } from './attendance-summary.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';

describe('AnalyticsMetricsController', () => {
  // Proxy merging all sub-controllers so existing tests pass unchanged
  let controller: AnalyticsMetricsController &
    AnalyticsEngagementController &
    AnalyticsTenantSettingsController &
    AnalyticsPlatformMetricsController;

  const mockStatsService = {
    getDashboardStats: jest.fn(),
    getRecentSignups: jest.fn(),
    fetchValidationRules: jest.fn(),
    updateValidationRules: jest.fn(),
    calculateRealTimeUsage: jest.fn(),
    fetchSystemHealthMetrics: jest.fn(),
    fetchPerformanceMetrics: jest.fn(),
    getNetworkAnalytics: jest.fn(),
    getStudentEnrollmentStats: jest.fn(),
    getOnboardingFunnelData: jest.fn(),
    getAttendanceByClass: jest.fn(),
    getRevenueByPaymentMethod: jest.fn(),
    getTopPerformers: jest.fn(),
    fetchEngagementMetrics: jest.fn(),
    trackOnboardingEvent: jest.fn(),
    getClassComparisons: jest.fn(),
  };

  const mockAttendanceSummaryService = {
    getAttendanceSummary: jest.fn(),
  };

  const mockUser = {
    sub: 'user-1',
    userId: 'user-1',
    tenant_id: 'tenant-1',
  };
  const authorizedRoleRows = [{ role: 'admin', organization_id: null }];
  const req = {
    user: { sub: 'user-1', tenant_id: 'tenant-1' },
    userRoles: ['admin'],
    authorizedRoleRows,
    organizationScope: { tenantWide: true, organizationIds: [] },
  } as any;
  const analyticsContext = {
    tenantId: 'tenant-1',
    userId: 'user-1',
    authorizedRoleRows,
    organizationScope: { tenantWide: true, organizationIds: [] },
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [
        AnalyticsMetricsController,
        AnalyticsEngagementController,
        AnalyticsTenantSettingsController,
        AnalyticsPlatformMetricsController,
      ],
      providers: [
        { provide: StatsService, useValue: mockStatsService },
        {
          provide: AttendanceSummaryService,
          useValue: mockAttendanceSummaryService,
        },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();

    const base = module.get<AnalyticsMetricsController>(
      AnalyticsMetricsController,
    );
    const engagement = module.get<AnalyticsEngagementController>(
      AnalyticsEngagementController,
    );
    const tenantSettings = module.get<AnalyticsTenantSettingsController>(
      AnalyticsTenantSettingsController,
    );
    const platformMetrics = module.get<AnalyticsPlatformMetricsController>(
      AnalyticsPlatformMetricsController,
    );
    controller = Object.assign(
      Object.create(null),
      base,
      engagement,
      tenantSettings,
      platformMetrics,
    ) as any;
    for (const ctrl of [base, engagement, tenantSettings, platformMetrics]) {
      for (const key of Object.getOwnPropertyNames(
        Object.getPrototypeOf(ctrl),
      )) {
        if (key !== 'constructor' && typeof (ctrl as any)[key] === 'function') {
          (controller as any)[key] = (ctrl as any)[key].bind(ctrl);
        }
      }
    }
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  it('getSchoolStats should call getDashboardStats', async () => {
    mockStatsService.getDashboardStats.mockResolvedValue({ students: 100 });
    await controller.getSchoolStats(mockUser, req);
    expect(mockStatsService.getDashboardStats).toHaveBeenCalledWith(
      'user-1',
      ['admin'],
      analyticsContext,
    );
  });

  it('getRecentSignups forwards the pipe-resolved days (default 30)', async () => {
    // DefaultValuePipe(30) + ParseIntPipe resolve the query param at the HTTP
    // boundary; a direct unit call receives the already-resolved number, so the
    // handler just forwards it. Passing 30 here mirrors the absent-param default.
    mockStatsService.getRecentSignups.mockResolvedValue([]);
    await controller.getRecentSignups(mockUser, { days: 30 }, req);
    expect(mockStatsService.getRecentSignups).toHaveBeenCalledWith(
      'user-1',
      30,
      analyticsContext,
    );
  });

  it('getRecentSignups should pass custom days', async () => {
    mockStatsService.getRecentSignups.mockResolvedValue([]);
    await controller.getRecentSignups(mockUser, { days: 7 }, req);
    expect(mockStatsService.getRecentSignups).toHaveBeenCalledWith(
      'user-1',
      7,
      analyticsContext,
    );
  });

  it('fetchValidationRules should call service', async () => {
    mockStatsService.fetchValidationRules.mockResolvedValue({});
    await controller.fetchValidationRules(mockUser, req);
    expect(mockStatsService.fetchValidationRules).toHaveBeenCalledWith(
      'user-1',
    );
  });

  it('updateValidationRules should forward the userId + dto to the service', async () => {
    const dto = { password_rules: { min_length: 8 } } as any;
    mockStatsService.updateValidationRules.mockResolvedValue(dto);
    await controller.updateValidationRules(mockUser, dto, req);
    expect(mockStatsService.updateValidationRules).toHaveBeenCalledWith(
      'user-1',
      dto,
    );
  });

  it('calculateRealTimeUsage should call service', async () => {
    mockStatsService.calculateRealTimeUsage.mockResolvedValue({});
    await controller.calculateRealTimeUsage(mockUser, req);
    expect(mockStatsService.calculateRealTimeUsage).toHaveBeenCalledWith(
      'user-1',
    );
  });

  describe('tenant-wide settings refuse a school-scoped admin', () => {
    const schoolReq = {
      ...req,
      organizationScope: { tenantWide: false, organizationIds: ['school-1'] },
    };

    it('fetchValidationRules', async () => {
      await expect(
        controller.fetchValidationRules(mockUser, schoolReq),
      ).rejects.toThrow(ForbiddenException);
      expect(mockStatsService.fetchValidationRules).not.toHaveBeenCalled();
    });

    it('updateValidationRules never writes', async () => {
      await expect(
        controller.updateValidationRules(mockUser, {}, schoolReq),
      ).rejects.toThrow(ForbiddenException);
      expect(mockStatsService.updateValidationRules).not.toHaveBeenCalled();
    });

    it('calculateRealTimeUsage', async () => {
      await expect(
        controller.calculateRealTimeUsage(mockUser, schoolReq),
      ).rejects.toThrow(ForbiddenException);
      expect(mockStatsService.calculateRealTimeUsage).not.toHaveBeenCalled();
    });
  });

  it('fetchSystemHealthMetrics should call service', async () => {
    mockStatsService.fetchSystemHealthMetrics.mockResolvedValue({
      status: 'ok',
    });
    await controller.fetchSystemHealthMetrics();
    expect(mockStatsService.fetchSystemHealthMetrics).toHaveBeenCalled();
  });

  it('fetchPerformanceMetrics should call service', async () => {
    mockStatsService.fetchPerformanceMetrics.mockResolvedValue({});
    await controller.fetchPerformanceMetrics();
    expect(mockStatsService.fetchPerformanceMetrics).toHaveBeenCalled();
  });

  it('restricts platform-wide infra metrics to PLATFORM_ADMIN only', () => {
    const proto = AnalyticsPlatformMetricsController.prototype;
    expect(
      Reflect.getMetadata('roles', proto.fetchSystemHealthMetrics),
    ).toEqual(['platform_admin']);
    expect(Reflect.getMetadata('roles', proto.fetchPerformanceMetrics)).toEqual(
      ['platform_admin'],
    );
  });

  it('getNetworkAnalytics should call service', async () => {
    mockStatsService.getNetworkAnalytics.mockResolvedValue({});
    await controller.getNetworkAnalytics(
      { sub: 'user-1' },
      '00000000-0000-4000-8000-000000000001',
      req,
    );
    expect(mockStatsService.getNetworkAnalytics).toHaveBeenCalledWith(
      'user-1',
      '00000000-0000-4000-8000-000000000001',
      { tenantId: 'tenant-1', authorizedRoleRows },
    );
  });

  it('getStudentEnrollmentStats should call service', async () => {
    mockStatsService.getStudentEnrollmentStats.mockResolvedValue({});
    await controller.getStudentEnrollmentStats(req);
    expect(mockStatsService.getStudentEnrollmentStats).toHaveBeenCalledWith(
      'tenant-1',
      analyticsContext,
    );
  });

  describe('missing tenant fails closed with 403, never an empty tenant', () => {
    const noTenantReq = { ...req, user: { sub: 'user-1' } };

    it.each([
      ['getStudentEnrollmentStats', 'getStudentEnrollmentStats'],
      ['getOnboardingFunnelData', 'getOnboardingFunnelData'],
      ['getAttendanceByClass', 'getAttendanceByClass'],
      ['getRevenueByPaymentMethod', 'getRevenueByPaymentMethod'],
      ['getTopPerformers', 'getTopPerformers'],
      ['fetchEngagementMetrics', 'fetchEngagementMetrics'],
    ] as const)('%s', async (method, serviceMethod) => {
      await expect(controller[method](noTenantReq)).rejects.toThrow(
        ForbiddenException,
      );
      expect(mockStatsService[serviceMethod]).not.toHaveBeenCalled();
    });
  });

  it('getOnboardingFunnelData should call service', async () => {
    mockStatsService.getOnboardingFunnelData.mockResolvedValue({});
    await controller.getOnboardingFunnelData(req);
    expect(mockStatsService.getOnboardingFunnelData).toHaveBeenCalledWith(
      'tenant-1',
    );
  });

  it('getAttendanceSummary delegates to AttendanceSummaryService scoped by userId', async () => {
    const emptySummary = {
      totalStudents: 0,
      overallAttendanceRate: 0,
      attendanceRateDelta: 0,
      absentToday: 0,
      lateArrivals: 0,
      lateArrivalsDelta: 0,
      chronicAbsence: 0,
      weeklyTrend: [],
    };
    mockAttendanceSummaryService.getAttendanceSummary.mockResolvedValue(
      emptySummary,
    );
    const result = await controller.getAttendanceSummary(mockUser, req);
    expect(
      mockAttendanceSummaryService.getAttendanceSummary,
    ).toHaveBeenCalledWith('user-1', analyticsContext);
    expect(result).toEqual(emptySummary);
  });

  it('getAttendanceSummary propagates a tagged outage through the API boundary', async () => {
    mockAttendanceSummaryService.getAttendanceSummary.mockRejectedValue(
      new Error('attendance API unavailable R101'),
    );

    await expect(
      controller.getAttendanceSummary(mockUser, req),
    ).rejects.toThrow('attendance API unavailable R101');
  });

  it('getAttendanceByClass should call service with tenant_id', async () => {
    mockStatsService.getAttendanceByClass.mockResolvedValue([]);
    await controller.getAttendanceByClass(req);
    expect(mockStatsService.getAttendanceByClass).toHaveBeenCalledWith(
      'tenant-1',
      analyticsContext,
    );
  });

  it('getRevenueByPaymentMethod should call service', async () => {
    mockStatsService.getRevenueByPaymentMethod.mockResolvedValue([]);
    await controller.getRevenueByPaymentMethod(req);
    expect(mockStatsService.getRevenueByPaymentMethod).toHaveBeenCalledWith(
      'tenant-1',
      analyticsContext,
    );
  });

  it('getTopPerformers should call service', async () => {
    mockStatsService.getTopPerformers.mockResolvedValue([]);
    await controller.getTopPerformers(req);
    expect(mockStatsService.getTopPerformers).toHaveBeenCalledWith(
      'tenant-1',
      analyticsContext,
    );
  });

  it('fetchEngagementMetrics should call service', async () => {
    mockStatsService.fetchEngagementMetrics.mockResolvedValue({});
    await controller.fetchEngagementMetrics(req);
    expect(mockStatsService.fetchEngagementMetrics).toHaveBeenCalledWith(
      'tenant-1',
    );
  });

  it('trackOnboardingEvent binds the JWT caller to the portal contract', () => {
    mockStatsService.trackOnboardingEvent.mockReturnValue({ success: true });
    const dto = {
      eventType: 'step_completed',
      stepName: 'school_info',
      startedAt: '2026-07-29T10:00:00.000Z',
      completedAt: '2026-07-29T10:01:30.000Z',
      metadata: { source: 'portal' },
    };

    (controller.trackOnboardingEvent as any)(mockUser, dto);

    expect(mockStatsService.trackOnboardingEvent).toHaveBeenCalledWith(
      { userId: 'user-1', tenantId: 'tenant-1' },
      dto,
    );
  });

  it('allows an authenticated non-admin persona to persist its own onboarding event', async () => {
    const request = {
      user: { sub: 'parent-1', tenant_id: 'tenant-1' },
    };
    const prisma = {
      user_roles: {
        findMany: jest
          .fn()
          .mockResolvedValue([{ role: 'parent', tenant_id: 'tenant-1' }]),
        findFirst: jest.fn(),
      },
    };
    const context = {
      getHandler: () =>
        AnalyticsEngagementController.prototype.trackOnboardingEvent,
      getClass: () => AnalyticsEngagementController,
      switchToHttp: () => ({ getRequest: () => request }),
    } as unknown as ExecutionContext;
    const guard = new RolesGuard(new Reflector(), prisma as any);

    await expect(guard.canActivate(context)).resolves.toBe(true);
  });

  it('getClassComparisons should call service', async () => {
    mockStatsService.getClassComparisons.mockResolvedValue([]);
    await controller.getClassComparisons(mockUser, req);
    expect(mockStatsService.getClassComparisons).toHaveBeenCalledWith(
      'user-1',
      analyticsContext,
    );
  });
});
