import { Test, TestingModule } from '@nestjs/testing';
import { ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AnalyticsMetricsController } from './analytics-metrics.controller';
import { AnalyticsPlatformMetricsController } from './analytics-platform-metrics.controller';
import { AnalyticsEngagementController } from './analytics-engagement.controller';
import { StatsService } from './stats.service';
import { AttendanceSummaryService } from './attendance-summary.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { PlatformPerformanceDutyGuard } from '../platform-performance/platform-performance-duty.guard';
import {
  admitAnalyticsEvent,
  assertAnalyticsCollectionAdmitted,
  replayAnalyticsQueue,
} from '../privacy-rights/analytics-collection-gate.helper';
import type {
  AnalyticsEventInventoryEntry,
  AnalyticsSubjectState,
} from '../privacy-rights/analytics-event-policy.helper';
import type { TelemetryInventory } from '../privacy-rights/telemetry-inventory.helper';

describe('AnalyticsMetricsController', () => {
  // Proxy merging all sub-controllers so existing tests pass unchanged
  let controller: AnalyticsMetricsController &
    AnalyticsEngagementController &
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
      .overrideGuard(PlatformPerformanceDutyGuard)
      .useValue({ canActivate: () => true })
      .compile();

    const base = module.get<AnalyticsMetricsController>(
      AnalyticsMetricsController,
    );
    const engagement = module.get<AnalyticsEngagementController>(
      AnalyticsEngagementController,
    );
    const platformMetrics = module.get<AnalyticsPlatformMetricsController>(
      AnalyticsPlatformMetricsController,
    );
    controller = Object.assign(
      Object.create(null),
      base,
      engagement,
      platformMetrics,
    ) as any;
    for (const ctrl of [base, engagement, platformMetrics]) {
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

  it('getSchoolStats should call getDashboardStats', async () => {
    mockStatsService.getDashboardStats.mockResolvedValue({ students: 100 });
    await controller.getSchoolStats(mockUser, req);
    expect(mockStatsService.getDashboardStats).toHaveBeenCalledWith(
      'user-1',
      ['admin'],
      analyticsContext,
    );
  });

  it('getRecentSignups forwards the validated days (default 30)', async () => {
    // SignupsQueryDto validates days at the HTTP boundary (1-366, default 30);
    // a direct unit call passes the already-validated query and the handler
    // forwards days, falling back to 30 when the query omits it.
    mockStatsService.getRecentSignups.mockResolvedValue([]);
    await controller.getRecentSignups(mockUser, { days: 30 });
    expect(mockStatsService.getRecentSignups).toHaveBeenCalledWith(
      'user-1',
      30,
    );
    await controller.getRecentSignups(mockUser, {});
    expect(mockStatsService.getRecentSignups).toHaveBeenLastCalledWith(
      'user-1',
      30,
    );
  });

  it('getRecentSignups should pass custom days', async () => {
    mockStatsService.getRecentSignups.mockResolvedValue([]);
    await controller.getRecentSignups(mockUser, { days: 7 });
    expect(mockStatsService.getRecentSignups).toHaveBeenCalledWith('user-1', 7);
  });

  it('fetchValidationRules should call service', async () => {
    mockStatsService.fetchValidationRules.mockResolvedValue({});
    await controller.fetchValidationRules(mockUser);
    expect(mockStatsService.fetchValidationRules).toHaveBeenCalledWith(
      'user-1',
    );
  });

  it('updateValidationRules should forward the userId + dto to the service', async () => {
    const dto = { password_rules: { min_length: 8 } } as any;
    mockStatsService.updateValidationRules.mockResolvedValue(dto);
    await controller.updateValidationRules(mockUser, dto);
    expect(mockStatsService.updateValidationRules).toHaveBeenCalledWith(
      'user-1',
      dto,
    );
  });

  it('calculateRealTimeUsage should call service', async () => {
    mockStatsService.calculateRealTimeUsage.mockResolvedValue({});
    await controller.calculateRealTimeUsage(mockUser);
    expect(mockStatsService.calculateRealTimeUsage).toHaveBeenCalledWith(
      'user-1',
    );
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

  it('restricts platform-wide infra metrics to the platform', () => {
    const proto = AnalyticsPlatformMetricsController.prototype;
    expect(
      Reflect.getMetadata('roles', proto.fetchSystemHealthMetrics),
    ).toEqual(['platform_admin']);
    // Feature 55 AC-J056-5: the platform performance duty, no role label.
    expect(
      Reflect.getMetadata('roles', proto.fetchPerformanceMetrics),
    ).toBeUndefined();
    expect(
      Reflect.getMetadata('__guards__', proto.fetchPerformanceMetrics),
    ).toEqual([PlatformPerformanceDutyGuard]);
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
    await controller.getStudentEnrollmentStats(
      {
        userId: 'u1',
        tenant_id: 't1',
      } as any,
      req,
    );
    expect(mockStatsService.getStudentEnrollmentStats).toHaveBeenCalledWith(
      't1',
      analyticsContext,
    );
  });

  it('getOnboardingFunnelData should call service', async () => {
    mockStatsService.getOnboardingFunnelData.mockResolvedValue({});
    await controller.getOnboardingFunnelData({
      userId: 'u1',
      tenant_id: 't1',
    } as any);
    expect(mockStatsService.getOnboardingFunnelData).toHaveBeenCalled();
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
    await controller.getAttendanceByClass(mockUser, req);
    expect(mockStatsService.getAttendanceByClass).toHaveBeenCalledWith(
      'tenant-1',
      analyticsContext,
    );
  });

  it('getRevenueByPaymentMethod should call service', async () => {
    mockStatsService.getRevenueByPaymentMethod.mockResolvedValue([]);
    await controller.getRevenueByPaymentMethod(mockUser, req);
    expect(mockStatsService.getRevenueByPaymentMethod).toHaveBeenCalledWith(
      'tenant-1',
      analyticsContext,
    );
  });

  it('getTopPerformers should call service', async () => {
    mockStatsService.getTopPerformers.mockResolvedValue([]);
    await controller.getTopPerformers(mockUser, req);
    expect(mockStatsService.getTopPerformers).toHaveBeenCalledWith(
      'tenant-1',
      analyticsContext,
    );
  });

  it('fetchEngagementMetrics should call service', async () => {
    mockStatsService.fetchEngagementMetrics.mockResolvedValue({});
    await controller.fetchEngagementMetrics(
      {
        userId: 'u1',
        tenant_id: 't1',
      } as any,
      req,
    );
    expect(mockStatsService.fetchEngagementMetrics).toHaveBeenCalled();
  });

  it('trackOnboardingEvent is refused before any write while no analytics inventory is approved (feature 83 FR-004)', () => {
    mockStatsService.trackOnboardingEvent.mockReturnValue({ success: true });
    const dto = {
      eventType: 'step_completed',
      stepName: 'school_info',
      startedAt: '2026-07-29T10:00:00.000Z',
      completedAt: '2026-07-29T10:01:30.000Z',
      metadata: { source: 'portal' },
    };

    expect(() =>
      (controller.trackOnboardingEvent as any)(mockUser, dto),
    ).toThrow(
      expect.objectContaining({
        response: expect.objectContaining({
          code: 'RELEASE.OPERATION.DISABLED',
        }),
      }),
    );
    expect(mockStatsService.trackOnboardingEvent).not.toHaveBeenCalled();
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

// ---------------------------------------------------------------------------
// Feature 83 FR-005 / FR-006 / US-83.3 (BP-ANALYTICS-EVENT-001).
// ---------------------------------------------------------------------------

const analyticsInventory = (
  kind: TelemetryInventory['kind'] = 'ANALYTICS',
): TelemetryInventory => ({
  kind,
  version: 1,
  status: 'APPROVED',
  approvalReceiptRef: `receipt:${kind}:1`,
  purpose: 'test',
  lawfulBasis: 'consent',
  approvedFields: ['step'],
  retentionPolicyRef: 'policy:analytics:v1',
  provider: 'first-party',
  residency: 'test',
  killSwitchKey: 'ANALYTICS_KEY',
  owner: 'OWNER-OPS-001',
});

const stepEvent: AnalyticsEventInventoryEntry = {
  eventName: 'onboarding_step_completed',
  version: 1,
  category: 'PRODUCT',
  purpose: 'measure onboarding completion',
  lawfulBasis: { kind: 'CONSENT' },
  minimumFields: ['step'],
  subjectAudience: 'school administrators',
  retentionPolicyRef: 'policy:analytics:v1',
  offlineBehaviour: 'DROP',
  aggregationThreshold: 10,
  killSwitchActive: false,
};

const adult: AnalyticsSubjectState = {
  consent: 'GRANTED',
  isMinor: false,
  deleted: false,
};
const ENV = { ANALYTICS_KEY: 'k' };
const SOURCES = {
  env: ENV,
  inventories: [analyticsInventory()],
  events: [stepEvent],
};
const CANARY = 'canary-7f3a';
const event = (fields: Record<string, unknown> = {}) => ({
  eventName: 'onboarding_step_completed',
  fields: { step: 'school_profile', userEmail: CANARY, ...fields },
});

describe('FR-005 disabled, withdrawn, minor, deleted, offline and outage cases emit nothing and never throw', () => {
  it('admits the inventoried event with only its minimum fields', () => {
    const v = admitAnalyticsEvent(
      event(),
      { subject: adult, providerAvailable: true },
      SOURCES,
    );
    expect(v).toEqual(
      expect.objectContaining({
        allowed: true,
        fields: { step: 'school_profile' },
      }),
    );
    expect(JSON.stringify(v)).not.toContain(CANARY);
  });

  it.each([
    [
      'disabled (release manifest)',
      { subject: adult, providerAvailable: true },
      { env: ENV },
      'ANALYTICS.INVENTORY.MISSING',
    ],
    [
      'kill switch key removed',
      { subject: adult, providerAvailable: true },
      { ...SOURCES, env: {} },
      'ANALYTICS.INVENTORY.KILLED',
    ],
    [
      'event kill switch',
      { subject: adult, providerAvailable: true },
      { ...SOURCES, events: [{ ...stepEvent, killSwitchActive: true }] },
      'ANALYTICS.EVENT.KILLED',
    ],
    [
      'consent withdrawn',
      {
        subject: { ...adult, consent: 'WITHDRAWN' as const },
        providerAvailable: true,
      },
      SOURCES,
      'ANALYTICS.CONSENT.WITHDRAWN',
    ],
    [
      'consent absent',
      {
        subject: { ...adult, consent: 'ABSENT' as const },
        providerAvailable: true,
      },
      SOURCES,
      'ANALYTICS.CONSENT.ABSENT',
    ],
    [
      'minor',
      { subject: { ...adult, isMinor: true }, providerAvailable: true },
      SOURCES,
      'ANALYTICS.SUBJECT.MINOR',
    ],
    [
      'age unknown',
      { subject: { ...adult, isMinor: null }, providerAvailable: true },
      SOURCES,
      'ANALYTICS.SUBJECT.MINOR',
    ],
    [
      'subject deleted',
      { subject: { ...adult, deleted: true }, providerAvailable: true },
      SOURCES,
      'ANALYTICS.SUBJECT.DELETED',
    ],
    [
      'offline (drop)',
      { subject: adult, offline: true },
      SOURCES,
      'ANALYTICS.OFFLINE.DROPPED',
    ],
    [
      'provider outage',
      { subject: adult, providerAvailable: false },
      SOURCES,
      'ANALYTICS.PROVIDER.UNAVAILABLE',
    ],
    [
      'provider state unknown',
      { subject: adult },
      SOURCES,
      'ANALYTICS.PROVIDER.UNAVAILABLE',
    ],
  ] as const)('%s is refused as a verdict', (_label, ctx, src, code) => {
    let verdict: unknown;
    expect(() => {
      verdict = admitAnalyticsEvent(event(), ctx as never, src as never);
    }).not.toThrow();
    expect(verdict).toEqual({ allowed: false, code });
    expect(JSON.stringify(verdict)).not.toContain(CANARY);
  });
});

describe('FR-006 sensitive data classes and LMS activity are denied by default', () => {
  it.each([
    'grade',
    'healthNote',
    'safeguardingFlag',
    'paymentAmount',
    'deviceFingerprint',
    'isRooted',
    'sourceMap',
  ])('denies a %s field', (field) => {
    expect(
      admitAnalyticsEvent(
        event({ [field]: 'x' }),
        { subject: adult, providerAvailable: true },
        SOURCES,
      ),
    ).toEqual({ allowed: false, code: 'ANALYTICS.DATA_CLASS.DENIED' });
  });

  it('a producer tag can only add a denial', () => {
    expect(
      admitAnalyticsEvent(
        { ...event(), dataClasses: ['HEALTH'] },
        { subject: adult, providerAvailable: true },
        SOURCES,
      ),
    ).toEqual({ allowed: false, code: 'ANALYTICS.DATA_CLASS.DENIED' });
  });
});

describe('BPB-SECURITY-PRIVACY-TELEMETRY surface', () => {
  it('BP-ANALYTICS-EVENT-AC-001 Disabled, withdrawn, minor, sensitive, offline, retry, outage and deleted cases emit no disallowed event', () => {
    const ctx = { subject: adult, providerAvailable: true };
    // Disabled: the release manifest has no ANALYTICS inventory, and the route refuses.
    expect(admitAnalyticsEvent(event(), ctx).allowed).toBe(false);
    expect(() => assertAnalyticsCollectionAdmitted(ENV)).toThrow(
      expect.objectContaining({
        response: expect.objectContaining({
          code: 'RELEASE.OPERATION.DISABLED',
        }),
      }),
    );
    expect(() =>
      assertAnalyticsCollectionAdmitted(ENV, event(), ctx),
    ).toThrow();
    // Retry: a queued event is re-evaluated against the current state.
    const queued = [{ event: event({ grade: 'A' }), enqueuedAt: new Date() }];
    expect(replayAnalyticsQueue(queued, ctx, SOURCES)).toEqual({
      send: [],
      dropped: 1,
    });
  });

  it('BP-BLUEPRINT-0433-R02-AC-001 Operational counters approval does not enable analytics collection', () => {
    const v = admitAnalyticsEvent(
      event(),
      { subject: adult, providerAvailable: true },
      {
        ...SOURCES,
        inventories: [analyticsInventory('OPERATIONAL')],
      },
    );
    expect(v).toEqual({ allowed: false, code: 'ANALYTICS.INVENTORY.MISSING' });
  });

  it('BP-BLUEPRINT-0455-R01-AC-001 Consent withdrawal with queued analytics events follows the distinct inventory and kill switch', () => {
    const queue = [
      { event: event(), enqueuedAt: new Date() },
      { event: event(), enqueuedAt: new Date() },
    ];
    const live = { subject: adult, providerAvailable: true };
    expect(replayAnalyticsQueue(queue, live, SOURCES).send).toHaveLength(2);
    expect(
      replayAnalyticsQueue(
        queue,
        { ...live, subject: { ...adult, consent: 'WITHDRAWN' } },
        SOURCES,
      ),
    ).toEqual({ send: [], dropped: 2 });
    expect(replayAnalyticsQueue(queue, live, { ...SOURCES, env: {} })).toEqual({
      send: [],
      dropped: 2,
    });
    expect(
      replayAnalyticsQueue(queue, live, {
        ...SOURCES,
        events: [{ ...stepEvent, killSwitchActive: true }],
      }),
    ).toEqual({ send: [], dropped: 2 });
  });

  it('BP-BLUEPRINT-0456-R01-AC-001 Grade, health, device-fingerprint and source-map canaries are denied at collection', () => {
    const ctx = { subject: adult, providerAvailable: true };
    for (const field of [
      'studentGrade',
      'medicalNote',
      'deviceId',
      'source_map',
    ]) {
      expect(
        admitAnalyticsEvent(event({ [field]: CANARY }), ctx, SOURCES),
      ).toEqual({
        allowed: false,
        code: 'ANALYTICS.DATA_CLASS.DENIED',
      });
    }
    const queue = [{ event: event(), enqueuedAt: new Date() }];
    expect(
      replayAnalyticsQueue(
        queue,
        { ...ctx, subject: { ...adult, consent: 'WITHDRAWN' } },
        SOURCES,
      ).send,
    ).toEqual([]);
  });

  it('BP-BLUEPRINT-0668-AC-001 LMS activity is denied without an exact event inventory and lawful purpose', () => {
    const ctx = { subject: adult, providerAvailable: true };
    const lms = {
      eventName: 'lms_lesson_viewed',
      fields: { lessonRef: 'l1', durationS: 30 },
    };
    // Only core content enabled: no inventory entry, so collection is denied.
    expect(admitAnalyticsEvent(lms, ctx, SOURCES)).toEqual({
      allowed: false,
      code: 'ANALYTICS.EVENT.NOT_INVENTORIED',
    });
    const lmsEntry: AnalyticsEventInventoryEntry = {
      ...stepEvent,
      eventName: 'lms_lesson_viewed',
      category: 'LMS',
      minimumFields: ['lessonRef'],
    };
    const withLms = { ...SOURCES, events: [lmsEntry] };
    expect(admitAnalyticsEvent(lms, ctx, withLms)).toEqual(
      expect.objectContaining({ allowed: true, fields: { lessonRef: 'l1' } }),
    );
    // Purpose withdrawn or kill switch: collection and queued replay stop.
    const withdrawn = {
      ...ctx,
      subject: { ...adult, consent: 'WITHDRAWN' as const },
    };
    expect(admitAnalyticsEvent(lms, withdrawn, withLms).allowed).toBe(false);
    expect(
      replayAnalyticsQueue([{ event: lms, enqueuedAt: new Date() }], ctx, {
        ...withLms,
        events: [{ ...lmsEntry, killSwitchActive: true }],
      }).send,
    ).toEqual([]);
  });
});
