import {
  ExecutionContext,
  INestApplication,
  ForbiddenException,
} from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import request = require('supertest');
import { AdvancedAnalyticsController } from './advanced-analytics.controller';
import { AdvancedAnalyticsService } from './advanced-analytics.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { EntitlementsService } from '../entitlements/entitlements.service';

describe('AdvancedAnalyticsController', () => {
  let controller: AdvancedAnalyticsController;
  const authorizedRoleRows = [{ role: 'teacher', organization_id: 'school-a' }];
  const req = {
    user: { sub: 'u1', tenant_id: 'tenant-1' },
    authorizedRoleRows,
  } as any;
  const context = {
    tenantId: 'tenant-1',
    userId: 'u1',
    authorizedRoleRows,
    organizationScope: {
      tenantWide: false,
      organizationIds: ['school-a'],
    },
  };
  const enabledEntitlements = {
    getTenantEntitlements: jest.fn().mockResolvedValue([
      {
        feature_key: 'advanced_analytics',
        is_enabled: true,
        limit_value: null,
      },
    ]),
    logEntitlementDenial: jest.fn().mockResolvedValue(undefined),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [AdvancedAnalyticsController],
      providers: [
        { provide: AdvancedAnalyticsService, useValue: {} },
        { provide: EntitlementsService, useValue: enabledEntitlements },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get<AdvancedAnalyticsController>(
      AdvancedAnalyticsController,
    );
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  it('rejects a tenant without advanced_analytics before running analytics', async () => {
    const analyticsService = {
      getAdvancedAnalytics: jest.fn().mockResolvedValue({ secret: true }),
    };
    const entitlementsService = {
      getTenantEntitlements: jest.fn().mockResolvedValue([
        {
          feature_key: 'advanced_analytics',
          is_enabled: false,
          limit_value: null,
        },
      ]),
      logEntitlementDenial: jest.fn().mockResolvedValue(undefined),
    };
    const module = await Test.createTestingModule({
      controllers: [AdvancedAnalyticsController],
      providers: [
        { provide: AdvancedAnalyticsService, useValue: analyticsService },
        { provide: EntitlementsService, useValue: entitlementsService },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({
        canActivate: (context: ExecutionContext) => {
          context.switchToHttp().getRequest().user = {
            sub: 'user-1',
            tenant_id: 'tenant-1',
          };
          return true;
        },
      })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();
    const app: INestApplication = module.createNestApplication();
    await app.init();

    try {
      await request(app.getHttpServer())
        .get('/analytics/advanced/overview')
        .expect(403);
      expect(analyticsService.getAdvancedAnalytics).not.toHaveBeenCalled();
    } finally {
      await app.close();
    }
  });

  describe('endpoint delegation', () => {
    const mockSvc = {
      getPerformanceTrends: jest.fn().mockResolvedValue([]),
      getStudentsAtRisk: jest.fn().mockResolvedValue([]),
      getStudentEngagement: jest.fn().mockResolvedValue({}),
      getAdvancedAnalytics: jest.fn().mockResolvedValue({}),
      getClassPerformanceComparison: jest.fn().mockResolvedValue([]),
    };
    let ctrl;
    beforeEach(async () => {
      const mod = await Test.createTestingModule({
        controllers: [AdvancedAnalyticsController],
        providers: [
          { provide: AdvancedAnalyticsService, useValue: mockSvc },
          { provide: EntitlementsService, useValue: enabledEntitlements },
        ],
      })
        .overrideGuard(SupabaseGuard)
        .useValue({ canActivate: () => true })
        .overrideGuard(RolesGuard)
        .useValue({ canActivate: () => true })
        .compile();
      ctrl = mod.get(AdvancedAnalyticsController);
    });

    it('getPerformanceTrends delegates', async () => {
      await ctrl.getPerformanceTrends({ sub: 'u1' }, req, 's1', 'term1');
      expect(mockSvc.getPerformanceTrends).toHaveBeenCalledWith(
        'u1',
        's1',
        'term1',
        context,
      );
    });

    it('getStudentsAtRisk delegates', async () => {
      await ctrl.getStudentsAtRisk({ sub: 'u1' }, req);
      expect(mockSvc.getStudentsAtRisk).toHaveBeenCalledWith('u1', context);
    });

    it('getClassPerformanceComparison delegates', async () => {
      await ctrl.getClassPerformanceComparison({ sub: 'u1' }, req, 'ay1');
      expect(mockSvc.getClassPerformanceComparison).toHaveBeenCalledWith(
        'u1',
        'ay1',
        context,
      );
    });
  });

  describe('cohort analysis', () => {
    it('exposes no cohort-analysis handler (no such route on the controller)', () => {
      expect(typeof (controller as any).getCohortAnalysis).toBe('undefined');
    });
  });
  describe('predictive analysis', () => {
    it('exposes no predictive-analysis handler (no such route on the controller)', () => {
      expect(typeof (controller as any).getPredictiveAnalysis).toBe(
        'undefined',
      );
    });
  });

  // ========== BRANCH COVERAGE PHASE-ALL ==========

  // A request with no user, or with an empty tenant/actor, must be refused
  // before any service (and so any service_role Prisma query) runs.
  async function expectRefusedWithoutServiceCall(
    invoke: () => unknown,
    refusal: abstract new (...args: never[]) => Error = ForbiddenException,
  ): Promise<void> {
    await expect((async () => invoke())()).rejects.toThrow(refusal);
    // The service double is {}: any service call would reject with a TypeError,
    // not the asserted refusal, so the refusal proves no service ran.
  }

  it('getPerformanceTrends — falsy tenant/sub', async () => {
    await expectRefusedWithoutServiceCall(() =>
      controller.getPerformanceTrends(
        { user: { sub: '', tenant_id: '', id: '', tenantId: '' } } as any,
        undefined as any,
        undefined as any,
        undefined as any,
      ),
    );
  });

  it('getStudentsAtRisk — falsy tenant/sub', async () => {
    await expectRefusedWithoutServiceCall(() =>
      controller.getStudentsAtRisk(
        {
          user: { sub: '', tenant_id: '', id: '', tenantId: '' },
        } as any,
        undefined as any,
      ),
    );
  });

  it('getStudentEngagement — falsy tenant/sub', async () => {
    await expectRefusedWithoutServiceCall(() =>
      controller.getStudentEngagement(
        {
          user: { sub: '', tenant_id: '', id: '', tenantId: '' },
        } as any,
        undefined as any,
      ),
    );
  });

  it('getAdvancedAnalytics — falsy tenant/sub', async () => {
    await expectRefusedWithoutServiceCall(() =>
      controller.getAdvancedAnalytics(
        {
          user: { sub: '', tenant_id: '', id: '', tenantId: '' },
        } as any,
        undefined as any,
      ),
    );
  });

  it('getClassPerformanceComparison — falsy tenant/sub', async () => {
    await expectRefusedWithoutServiceCall(() =>
      controller.getClassPerformanceComparison(
        { user: { sub: '', tenant_id: '', id: '', tenantId: '' } } as any,
        undefined as any,
        undefined as any,
      ),
    );
  });
});
