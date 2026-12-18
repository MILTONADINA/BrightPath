import { Test, TestingModule } from '@nestjs/testing';
import { Reflector } from '@nestjs/core';
import { AnalyticsController } from './analytics.controller';
import { StatsService } from './stats.service';
import { InsightsService } from './insights.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { ROLES_KEY } from '../auth/roles.decorator';
import {
  SignalDefinition,
  assertSignalInventoryShape,
  reviewSignalInventory,
  telemetryAdmitted,
} from '../privacy-rights/telemetry-inventory.helper';
import {
  TELEMETRY_SIGNAL_INVENTORY,
  TELEMETRY_SIGNAL_REVIEW,
} from '../privacy-rights/telemetry-signal-inventory';
import { TelemetrySignalHealthService } from '../privacy-rights/telemetry-signal-health.service';
import { TELEMETRY_RELEASE_MANIFEST } from '../privacy-rights/telemetry-release-manifest';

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
  const authorizedRoleRows = [{ role: 'admin', organization_id: null }];
  const tenantWideReq = {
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
      const result = await controller.getDashboardStats(
        mockUser,
        tenantWideReq,
      );
      expect(result).toEqual(stats);
      expect(mockStatsService.getDashboardStats).toHaveBeenCalledWith(
        'user-1',
        ['admin'],
        analyticsContext,
      );
    });

    it('forwards an empty roles array (no finance fields) when caller has no roles', async () => {
      mockStatsService.getDashboardStats.mockResolvedValue({});
      const teacherRows = [{ role: 'teacher', organization_id: 'school-a' }];
      const teacherReq = {
        user: { sub: 'user-1', tenant_id: 'tenant-1' },
        userRoles: [],
        authorizedRoleRows: teacherRows,
      } as any;
      await controller.getDashboardStats(mockUser, teacherReq);
      expect(mockStatsService.getDashboardStats).toHaveBeenCalledWith(
        'user-1',
        [],
        {
          tenantId: 'tenant-1',
          userId: 'user-1',
          authorizedRoleRows: teacherRows,
          organizationScope: {
            tenantWide: false,
            organizationIds: ['school-a'],
          },
        },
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
      'principal',
    ])('grants management role %s', (role) => {
      expect(roles).toContain(role);
    });

    // FR-002 / docs/architecture/RBAC.md: platform_admin is a control-plane
    // label, never school-content authority, so it is not granted here.
    it('denies platform_admin (FR-002: operator is denied school content)', () => {
      expect(roles).not.toContain('platform_admin');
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
      const result = await controller.getInsights(mockUser, tenantWideReq);
      expect(result).toEqual({ insights: ['Insight 1'] });
      expect(mockInsightsService.getInsights).toHaveBeenCalledWith('tenant-1');
    });

    it('should return empty insights when tenant_id is missing', async () => {
      const result = await controller.getInsights(
        { userId: 'u-1' },
        tenantWideReq,
      );
      expect(result).toEqual({ insights: [] });
      expect(mockInsightsService.getInsights).not.toHaveBeenCalled();
    });
  });

  describe('refreshInsights', () => {
    it('should clear cache and return cleared true', async () => {
      mockInsightsService.clearCache.mockReturnValue(undefined);
      const result = await controller.refreshInsights(mockUser, tenantWideReq);
      expect(result).toEqual({ cleared: true });
      expect(mockInsightsService.clearCache).toHaveBeenCalledWith('tenant-1');
    });

    it('should return cleared false when no tenant_id', async () => {
      const result = await controller.refreshInsights(
        { userId: 'u-1' },
        tenantWideReq,
      );
      expect(result).toEqual({ cleared: false });
      expect(mockInsightsService.clearCache).not.toHaveBeenCalled();
    });
  });

  // ========== ATTENDANCE ==========
  describe('getAttendanceTrends', () => {
    it('should return attendance trends with default 30 days', async () => {
      mockStatsService.getAttendanceTrends.mockResolvedValue([]);
      await controller.getAttendanceTrends(mockUser, tenantWideReq);
      expect(mockStatsService.getAttendanceTrends).toHaveBeenCalledWith(
        'user-1',
        30,
        analyticsContext,
      );
    });

    it('should pass custom days parameter', async () => {
      mockStatsService.getAttendanceTrends.mockResolvedValue([]);
      await controller.getAttendanceTrends(mockUser, tenantWideReq, 7);
      expect(mockStatsService.getAttendanceTrends).toHaveBeenCalledWith(
        'user-1',
        7,
        analyticsContext,
      );
    });

    // R45: `days` is a bare query param (no ValidationPipe); an unbounded value
    // pushed the intentionally-uncapped attendance scan window into a full-table
    // DoS. The controller clamps to [1, 366].
    it('clamps an unbounded days value to the 366-day max (DoS guard)', async () => {
      mockStatsService.getAttendanceTrends.mockResolvedValue([]);
      await controller.getAttendanceTrends(
        mockUser,
        tenantWideReq,
        100000000 as never,
      );
      expect(mockStatsService.getAttendanceTrends).toHaveBeenCalledWith(
        'user-1',
        366,
        analyticsContext,
      );
    });

    it('falls back to the default for a non-numeric/zero days', async () => {
      mockStatsService.getAttendanceTrends.mockResolvedValue([]);
      await controller.getAttendanceTrends(
        mockUser,
        tenantWideReq,
        'abc' as never,
      );
      expect(mockStatsService.getAttendanceTrends).toHaveBeenCalledWith(
        'user-1',
        30,
        analyticsContext,
      );
    });
  });

  // ========== FINANCE ==========
  describe('getFinancialTrends', () => {
    it('should return financial trends with default 12 months', async () => {
      mockStatsService.getFinancialTrends.mockResolvedValue([]);
      await controller.getFinancialTrends(mockUser, tenantWideReq);
      expect(mockStatsService.getFinancialTrends).toHaveBeenCalledWith(
        'user-1',
        12,
        analyticsContext,
      );
    });

    it('should pass custom months parameter', async () => {
      mockStatsService.getFinancialTrends.mockResolvedValue([]);
      await controller.getFinancialTrends(mockUser, tenantWideReq, 6);
      expect(mockStatsService.getFinancialTrends).toHaveBeenCalledWith(
        'user-1',
        6,
        analyticsContext,
      );
    });

    // R45: clamp the unbounded `months` window to [1, 60] (invoice-scan DoS).
    it('clamps an unbounded months value to the 60-month max', async () => {
      mockStatsService.getFinancialTrends.mockResolvedValue([]);
      await controller.getFinancialTrends(
        mockUser,
        tenantWideReq,
        100000000 as never,
      );
      expect(mockStatsService.getFinancialTrends).toHaveBeenCalledWith(
        'user-1',
        60,
        analyticsContext,
      );
    });
  });

  // ========== ACADEMIC ==========
  describe('getAcademicPerformance', () => {
    it('should return academic performance without term filter', async () => {
      mockStatsService.getAcademicPerformance.mockResolvedValue({});
      await controller.getAcademicPerformance(mockUser, tenantWideReq);
      expect(mockStatsService.getAcademicPerformance).toHaveBeenCalledWith(
        'user-1',
        undefined,
        analyticsContext,
      );
    });

    it('should pass termId when provided', async () => {
      mockStatsService.getAcademicPerformance.mockResolvedValue({});
      await controller.getAcademicPerformance(
        mockUser,
        tenantWideReq,
        'term-1',
      );
      expect(mockStatsService.getAcademicPerformance).toHaveBeenCalledWith(
        'user-1',
        'term-1',
        analyticsContext,
      );
    });
  });

  // ========== BRANCH COVERAGE PHASE-ALL ==========
  it('getDashboardStats — falsy userId', async () => {
    // The tenant/school predicate comes from the request principal, never
    // from the CurrentUser userId: a falsy userId is forwarded unchanged and
    // the service resolves the user itself.
    mockStatsService.getDashboardStats.mockResolvedValue({ students: 3 });
    await expect(
      controller.getDashboardStats(
        { userId: '', tenant_id: '' },
        tenantWideReq,
      ),
    ).resolves.toEqual({ students: 3 });
    expect(mockStatsService.getDashboardStats).toHaveBeenCalledWith(
      '',
      ['admin'],
      analyticsContext,
    );
  });

  it('getInsights — falsy tenant_id', async () => {
    await expect(
      controller.getInsights({ userId: '', tenant_id: '' }, tenantWideReq),
    ).resolves.toEqual({ insights: [] });
    expect(mockInsightsService.getInsights).not.toHaveBeenCalled();
  });

  it('refreshInsights — falsy tenant_id', async () => {
    expect(
      controller.refreshInsights({ userId: '', tenant_id: '' }, tenantWideReq),
    ).toEqual({ cleared: false });
    expect(mockInsightsService.clearCache).not.toHaveBeenCalled();
  });

  it('getAttendanceTrends — falsy userId', async () => {
    mockStatsService.getAttendanceTrends.mockResolvedValue([{ point: 1 }]);
    await expect(
      controller.getAttendanceTrends({ userId: '' }, tenantWideReq),
    ).resolves.toEqual([{ point: 1 }]);
    expect(mockStatsService.getAttendanceTrends).toHaveBeenCalledWith(
      '',
      30,
      analyticsContext,
    );
  });

  it('getFinancialTrends — falsy userId', async () => {
    mockStatsService.getFinancialTrends.mockResolvedValue([{ point: 1 }]);
    await expect(
      controller.getFinancialTrends({ userId: '' }, tenantWideReq),
    ).resolves.toEqual([{ point: 1 }]);
    expect(mockStatsService.getFinancialTrends).toHaveBeenCalledWith(
      '',
      12,
      analyticsContext,
    );
  });

  it('getAcademicPerformance — falsy userId', async () => {
    mockStatsService.getAcademicPerformance.mockResolvedValue([{ point: 1 }]);
    await expect(
      controller.getAcademicPerformance({ userId: '' }, tenantWideReq),
    ).resolves.toEqual([{ point: 1 }]);
    expect(mockStatsService.getAcademicPerformance).toHaveBeenCalledWith(
      '',
      undefined,
      analyticsContext,
    );
  });
});

// ---------------------------------------------------------------------------
// Feature 83 FR-001 / FR-002 / FR-003 / US-83.1 (BP-OPS-TELEMETRY-001).
// ---------------------------------------------------------------------------

const readySignal = (
  over: Partial<SignalDefinition> = {},
): SignalDefinition => ({
  ...TELEMETRY_SIGNAL_INVENTORY[0],
  retentionPolicyRef: 'policy:telemetry-retention:v1',
  residency: 'platform region',
  threshold: '5xx ratio > 1% for 15 minutes',
  ...over,
});

describe('FR-001 the typed signal inventory is a release dependency', () => {
  it('names every LB-26 Option A source and states each FR-001 field', () => {
    const providers = new Set(
      TELEMETRY_SIGNAL_INVENTORY.map((s) => s.provider),
    );
    expect([...providers].sort()).toEqual([
      'sentry-backend-scrubbed',
      'synthetic-probe',
      'vercel-runtime-logs',
      'vercel-runtime-metrics',
    ]);
    for (const s of TELEMETRY_SIGNAL_INVENTORY) {
      expect(s.owner).toBe('OWNER-OPS-001');
      expect(s.runbook).toMatch(/^docs\/ops\/RUNBOOKS\/.+\.md$/);
      expect(s.unit).not.toBe('');
    }
  });

  it('keeps every signal INCOMPLETE while counsel retention and owner thresholds are open', () => {
    expect(TELEMETRY_SIGNAL_REVIEW.structural).toEqual([]);
    expect(TELEMETRY_SIGNAL_REVIEW.ready).toEqual([]);
    for (const i of TELEMETRY_SIGNAL_REVIEW.incomplete) {
      expect(i.missingFields).toEqual(
        expect.arrayContaining([
          'retentionPolicyRef',
          'residency',
          'threshold',
        ]),
      );
    }
  });
});

describe('FR-002 identifiers, unbounded labels and forbidden fields fail closed at module start', () => {
  it.each([
    [{ labels: [{ name: 'tenant_id', values: ['a'] }] }, 'LABEL_IS_IDENTIFIER'],
    [{ labels: [{ name: 'route', values: [] }] }, 'LABEL_UNBOUNDED'],
    [{ fields: ['requestBody'] }, 'FIELD_FORBIDDEN'],
    [{ fields: ['studentName'] }, 'FIELD_FORBIDDEN'],
    [{ provider: 'posthog' }, 'PROVIDER_NOT_APPROVED'],
  ] as const)('rejects %j as %s', (over, kind) => {
    const bad = readySignal(over as Partial<SignalDefinition>);
    expect(reviewSignalInventory([bad]).structural).toContainEqual(
      expect.objectContaining({ kind }),
    );
    expect(() => assertSignalInventoryShape([bad])).toThrow(kind);
    const svc = new TelemetrySignalHealthService([bad]);
    expect(() => svc.onModuleInit()).toThrow(kind);
  });

  it('rejects a duplicate signal name', () => {
    expect(() =>
      assertSignalInventoryShape([readySignal(), readySignal()]),
    ).toThrow('DUPLICATE_SIGNAL');
  });
});

describe('FR-003 a missing signal or telemetry outage is visible and never a healthy SLO', () => {
  const now = new Date('2026-11-12T08:00:00Z');
  const emission = {
    signal: 'backend_request',
    unit: 'ms',
    outcome: 'SUCCESS' as const,
    value: 12,
    labels: { status_class: '2xx', method: 'GET' },
    fields: { routeTemplate: '/x', note: 'a@b.com' },
  };

  it('the release inventory reports every signal MISSING with owner and runbook', () => {
    const svc = new TelemetrySignalHealthService();
    svc.onModuleInit();
    const views = svc.snapshot(now);
    expect(views).toHaveLength(TELEMETRY_SIGNAL_INVENTORY.length);
    for (const v of views) {
      expect(v.inventory).toBe('INCOMPLETE');
      expect(v.health).toEqual(
        expect.objectContaining({ state: 'MISSING', owner: 'OWNER-OPS-001' }),
      );
      expect(v.slo).toEqual({ state: 'UNKNOWN', reason: 'SIGNAL_MISSING' });
    }
  });

  it('a reporting signal with no approved target is UNKNOWN, never MET', () => {
    const svc = new TelemetrySignalHealthService([readySignal()]);
    expect(svc.record(emission, now).ok).toBe(true);
    const [view] = svc.snapshot(now);
    expect(view.health.state).toBe('REPORTING');
    expect(view.slo).toEqual({ state: 'UNKNOWN', reason: 'NO_TARGET' });
  });

  it('a telemetry outage turns a reporting signal into MISSING', () => {
    const svc = new TelemetrySignalHealthService([readySignal()]);
    svc.record(emission, now);
    const [view] = svc.snapshot(now, {
      telemetryAvailable: false,
      targets: { backend_request: 0.99 },
    });
    expect(view.health.state).toBe('MISSING');
    expect(view.slo.state).toBe('UNKNOWN');
  });

  it('silence beyond missingAfterSeconds is MISSING even with a target', () => {
    const svc = new TelemetrySignalHealthService([readySignal()]);
    svc.record(emission, now);
    const later = new Date(now.getTime() + 901_000);
    const [view] = svc.snapshot(later, { targets: { backend_request: 0.5 } });
    expect(view.health.state).toBe('MISSING');
    expect(view.slo).toEqual({ state: 'UNKNOWN', reason: 'SIGNAL_MISSING' });
  });

  it('evaluates MET and BREACHED only from real measurements', () => {
    const svc = new TelemetrySignalHealthService([readySignal()]);
    svc.record(emission, now);
    svc.record({ ...emission, outcome: 'FAILURE' }, now);
    expect(
      svc.snapshot(now, { targets: { backend_request: 0.5 } })[0].slo,
    ).toEqual({
      state: 'MET',
      ratio: 0.5,
    });
    expect(
      svc.snapshot(now, { targets: { backend_request: 0.9 } })[0].slo,
    ).toEqual({
      state: 'BREACHED',
      ratio: 0.5,
    });
  });
});

describe('BPB-SECURITY-PRIVACY-TELEMETRY surface', () => {
  it('BP-OPS-SIGNAL-AC-001 Exact-artifact semantic test with PII, secret and cardinality mutation proves the signal', () => {
    const def = readySignal();
    const svc = new TelemetrySignalHealthService([def]);
    const now = new Date('2026-11-12T08:00:00Z');
    const base = {
      signal: def.name,
      unit: def.unit,
      outcome: 'FAILURE' as const,
      value: 2300,
      labels: { status_class: '5xx', method: 'POST' },
      fields: {
        routeTemplate: [
          'token=ey',
          'JhbGciOi',
          'JIUzI1Ni',
          'J9.eyJzd',
          'WIiOiIxM',
          'jM0NSJ9.',
          'abcdefgh',
          'ij for a',
          '@b.com',
        ].join(''),
        clientIp: '10.0.0.1',
      },
    };
    // Unit and outcome are correct; PII and secret are redacted; extra fields dropped.
    const ok = svc.record(base, now);
    expect(ok.ok).toBe(true);
    if (ok.ok) {
      expect(ok.emission.unit).toBe('ms');
      expect(ok.emission.outcome).toBe('FAILURE');
      const text = JSON.stringify(ok.emission.fields);
      expect(text).not.toContain('a@b.com');
      expect(text).not.toContain('eyJhbGci');
      expect(text).not.toContain('10.0.0.1');
    }
    // An unbounded label value and an identifier label are refused.
    expect(
      svc.record({ ...base, labels: { status_class: '599' } }, now),
    ).toEqual(
      expect.objectContaining({ ok: false, code: 'TELEMETRY.LABEL.UNBOUNDED' }),
    );
    expect(svc.record({ ...base, labels: { user_id: 'u' } }, now)).toEqual(
      expect.objectContaining({
        ok: false,
        code: 'TELEMETRY.LABEL.IDENTIFIER',
      }),
    );
    expect(svc.record({ ...base, unit: 's' }, now)).toEqual(
      expect.objectContaining({
        ok: false,
        code: 'TELEMETRY.SIGNAL.UNIT_MISMATCH',
      }),
    );
    // Removing the signal raises a missing-signal alert with owner and runbook.
    const removed = new TelemetrySignalHealthService([def]);
    const [view] = removed.snapshot(now);
    expect(view.health).toEqual({
      state: 'MISSING',
      owner: def.owner,
      runbook: def.runbook,
      lastSeenAt: null,
    });
    // Retention matches the inventory: none is defaulted in the release inventory.
    expect(
      TELEMETRY_SIGNAL_INVENTORY.every((s) => s.retentionPolicyRef === null),
    ).toBe(true);
  });

  it('BP-BLUEPRINT-0433-R01-AC-001 Operational counters approved alone leave crash and replay inventories off', () => {
    const operational = {
      ...TELEMETRY_RELEASE_MANIFEST[0],
      status: 'APPROVED' as const,
      approvalReceiptRef: 'receipt:ops:1',
    };
    const keys = new Set(['VERCEL', 'SENTRY_DSN']);
    expect(telemetryAdmitted('OPERATIONAL', [operational], keys).admitted).toBe(
      true,
    );
    for (const kind of ['CRASH', 'REPLAY', 'ANALYTICS'] as const) {
      expect(telemetryAdmitted(kind, [operational], keys)).toEqual({
        admitted: false,
        code: 'TELEMETRY.INVENTORY.MISSING',
        missingKind: kind,
      });
    }
    // Missing telemetry never converts to a healthy SLO.
    const svc = new TelemetrySignalHealthService([readySignal()]);
    expect(
      svc.snapshot(new Date(), { targets: { backend_request: 0 } })[0].slo
        .state,
    ).toBe('UNKNOWN');
  });
});
