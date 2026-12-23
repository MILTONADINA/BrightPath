import { Test, TestingModule } from '@nestjs/testing';
import { ExecutionContext, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { EntitlementsController } from './entitlements.controller';
import { EntitlementsQuotaController } from './entitlements-quota.controller';
import { EntitlementsSubscriptionController } from './entitlements-subscription.controller';
import { EntitlementsService } from './entitlements.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { SKIP_ROLES_KEY } from '../auth/skip-roles.decorator';
import type { Request } from 'express';
import { QuotaCounterKey } from './quota-counter-key';
import { requestSnapshotReads } from '../auth/request-snapshot-prisma.spec-helper';
import { requestFixture } from '../../test/request-fixture';

describe('EntitlementsController', () => {
  // Proxy merging all sub-controllers so existing tests pass unchanged
  let controller: EntitlementsController &
    EntitlementsQuotaController &
    EntitlementsSubscriptionController;
  let _baseCtrl: EntitlementsController;
  let quotaController: EntitlementsQuotaController;
  let subscriptionController: EntitlementsSubscriptionController;
  let entitlementsService: EntitlementsService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [
        EntitlementsController,
        EntitlementsQuotaController,
        EntitlementsSubscriptionController,
      ],
      providers: [{ provide: EntitlementsService, useValue: {} }],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();

    _baseCtrl = module.get<EntitlementsController>(EntitlementsController);
    const _quotaCtrl = module.get<EntitlementsQuotaController>(
      EntitlementsQuotaController,
    );
    const _subCtrl = module.get<EntitlementsSubscriptionController>(
      EntitlementsSubscriptionController,
    );
    controller = Object.assign(
      Object.create(null),
      _baseCtrl,
      _quotaCtrl,
      _subCtrl,
    ) as any;
    quotaController = _quotaCtrl;
    subscriptionController = _subCtrl;
    entitlementsService = module.get<EntitlementsService>(EntitlementsService);
    for (const ctrl of [_baseCtrl, _quotaCtrl, _subCtrl]) {
      for (const key of Object.getOwnPropertyNames(
        Object.getPrototypeOf(ctrl),
      )) {
        if (key !== 'constructor' && typeof (ctrl as any)[key] === 'function') {
          (controller as any)[key] = (ctrl as any)[key].bind(ctrl);
        }
      }
    }
  });

  // =========================================================================
  // Helpers
  // =========================================================================
  const mockReq = (overrides?: Partial<{ tenant_id: string; sub: string }>) =>
    ({ user: { tenant_id: 'tenant-1', sub: 'user-1', ...overrides } }) as any;

  const getSvc = () => (_baseCtrl as any)['entitlementsService'] as any;

  // =========================================================================
  // getTenantEntitlements
  // =========================================================================
  describe('getTenantEntitlements', () => {
    it('should return entitlements for the tenant', async () => {
      getSvc().getTenantEntitlements = jest
        .fn()
        .mockResolvedValue([{ feature: 'messaging', enabled: true }]);

      const result = await controller.getTenantEntitlements(mockReq());

      expect(getSvc().getTenantEntitlements).toHaveBeenCalledWith('tenant-1');
      expect(result).toHaveLength(1);
    });

    it('should return empty array when no tenant', async () => {
      const result = await controller.getTenantEntitlements(
        mockReq({ tenant_id: undefined as any }),
      );

      expect(result).toEqual([]);
    });
  });

  // =========================================================================
  // getEntitlementsForTenant
  // =========================================================================
  describe('getEntitlementsForTenant', () => {
    it('returns entitlements for the caller own tenant', async () => {
      getSvc().getTenantEntitlements = jest.fn().mockResolvedValue([]);
      const req = { user: { tenant_id: 'my-tenant' } } as any;

      await controller.getEntitlementsForTenant(req, 'my-tenant');

      expect(getSvc().getTenantEntitlements).toHaveBeenCalledWith('my-tenant');
    });

    it('rejects reading another tenant entitlements', async () => {
      getSvc().getTenantEntitlements = jest.fn();
      const req = { user: { tenant_id: 'my-tenant' } } as any;
      await expect(
        controller.getEntitlementsForTenant(req, 'other-tenant'),
      ).rejects.toThrow('Cannot access another tenant');
      expect(getSvc().getTenantEntitlements).not.toHaveBeenCalled();
    });
  });

  // =========================================================================
  // checkQuota
  // =========================================================================
  describe('checkQuota', () => {
    it('should return not allowed when no tenant', async () => {
      const result = await controller.checkQuota(
        mockReq({ tenant_id: undefined as any }),
        'students',
      );

      expect(result).toEqual({
        allowed: false,
        unlimited: false,
        reason: 'No tenant context',
      });
    });

    it('should check quota with default increment of 1', async () => {
      getSvc().checkQuotaAvailable = jest
        .fn()
        .mockResolvedValue({ allowed: true, unlimited: false });

      await controller.checkQuota(mockReq(), 'students');

      expect(getSvc().checkQuotaAvailable).toHaveBeenCalledWith(
        'tenant-1',
        'students',
        1,
      );
    });

    it('should parse increment from string', async () => {
      getSvc().checkQuotaAvailable = jest
        .fn()
        .mockResolvedValue({ allowed: true, unlimited: false });

      await controller.checkQuota(mockReq(), 'students', '5');

      expect(getSvc().checkQuotaAvailable).toHaveBeenCalledWith(
        'tenant-1',
        'students',
        5,
      );
    });
  });

  // =========================================================================
  // incrementUsage
  // =========================================================================
  describe('incrementUsage', () => {
    it('rejects a teacher before they can mutate a tenant-wide counter', async () => {
      const request = {
        user: { sub: 'teacher-1', tenant_id: 'tenant-1' },
      };
      // FR-014: RolesGuard decides on the live request snapshot (profile,
      // tenant, roles, session); the teacher's live role is the only authority.
      const prisma = requestSnapshotReads({
        roles: [
          { role: 'teacher', tenant_id: 'tenant-1', organization_id: null },
        ],
      });
      const context = {
        getHandler: () => EntitlementsQuotaController.prototype.incrementUsage,
        getClass: () => EntitlementsQuotaController,
        switchToHttp: () => ({ getRequest: () => request }),
      } as unknown as ExecutionContext;
      const guard = new RolesGuard(new Reflector(), prisma as any);

      await expect(guard.canActivate(context)).rejects.toBeInstanceOf(
        ForbiddenException,
      );
    });

    it('should throw ForbiddenException when no tenant', async () => {
      await expect(
        controller.incrementUsage(mockReq({ tenant_id: undefined as any }), {
          counterKey: 'students',
          incrementBy: 1,
        } as any),
      ).rejects.toThrow(ForbiddenException);
    });

    it('should increment usage with provided incrementBy', async () => {
      getSvc().incrementUsageRequired = jest.fn().mockResolvedValue(undefined);

      const result = await controller.incrementUsage(mockReq(), {
        counterKey: 'students',
        incrementBy: 5,
      } as any);

      expect(getSvc().incrementUsageRequired).toHaveBeenCalledWith(
        'tenant-1',
        'students',
        5,
      );
      expect(result).toEqual({ success: true });
    });

    it('should default incrementBy to 1', async () => {
      getSvc().incrementUsageRequired = jest.fn().mockResolvedValue(undefined);

      const result = await controller.incrementUsage(mockReq(), {
        counterKey: 'students',
      } as any);

      expect(getSvc().incrementUsageRequired).toHaveBeenCalledWith(
        'tenant-1',
        'students',
        1,
      );
      expect(result).toEqual({ success: true });
    });

    it('does not acknowledge success when the required meter write fails', async () => {
      getSvc().incrementUsageRequired = jest
        .fn()
        .mockRejectedValue(new Error('usage counter write failed'));

      await expect(
        controller.incrementUsage(mockReq(), {
          counterKey: 'max_students',
          incrementBy: 1,
        } as any),
      ).rejects.toThrow('usage counter write failed');
    });
  });

  // =========================================================================
  // getCurrentUsage
  // =========================================================================
  describe('getCurrentUsage', () => {
    it('should reject missing tenant instead of fabricating zero usage', async () => {
      await expect(
        controller.getCurrentUsage(
          mockReq({ tenant_id: undefined as any }),
          'students' as any,
        ),
      ).rejects.toThrow(ForbiddenException);
    });

    it('should return current usage value', async () => {
      getSvc().getCurrentUsage = jest.fn().mockResolvedValue(42);

      const result = await controller.getCurrentUsage(mockReq(), 'students');

      expect(getSvc().getCurrentUsage).toHaveBeenCalledWith(
        'tenant-1',
        'students',
      );
      expect(result).toEqual({ usage: 42 });
    });

    it('propagates a usage lookup outage instead of returning measured zero', async () => {
      getSvc().getCurrentUsage = jest
        .fn()
        .mockRejectedValue(new Error('usage lookup failed'));
      await expect(
        controller.getCurrentUsage(mockReq(), 'max_students' as any),
      ).rejects.toThrow('usage lookup failed');
    });
  });

  // =========================================================================
  // logDenial
  // =========================================================================
  describe('logDenial', () => {
    it('should throw ForbiddenException when no tenant', async () => {
      await expect(
        controller.logDenial(mockReq({ tenant_id: undefined as any }), {
          featureKey: 'analytics',
        } as any),
      ).rejects.toThrow(ForbiddenException);
    });

    it('should log denial with all parameters', async () => {
      getSvc().logEntitlementDenial = jest.fn().mockResolvedValue(undefined);

      const dto = {
        featureKey: 'analytics',
        denialReason: 'Plan limit',
        requestedAction: 'view_report',
        metadata: { detail: 'test' },
      };
      const result = await controller.logDenial(mockReq(), dto as any);

      expect(getSvc().logEntitlementDenial).toHaveBeenCalledWith(
        'tenant-1',
        'user-1',
        'analytics',
        'Plan limit',
        'view_report',
        { detail: 'test' },
      );
      expect(result).toEqual({ success: true });
    });
  });

  // =========================================================================
  // getActivePlans
  // =========================================================================
  describe('getActivePlans', () => {
    it('is available to authenticated users before tenant roles exist', () => {
      expect(
        Reflect.getMetadata(
          SKIP_ROLES_KEY,
          EntitlementsSubscriptionController.prototype.getActivePlans,
        ),
      ).toBe(true);
    });

    it('should return all active plans', async () => {
      getSvc().getActivePlans = jest
        .fn()
        .mockResolvedValue([{ id: 'p1', name: 'Basic' }]);

      const result = await controller.getActivePlans();

      expect(result).toEqual([{ id: 'p1', name: 'Basic' }]);
      expect(getSvc().getActivePlans).toHaveBeenCalledWith();
    });
  });

  // =========================================================================
  // getPlanFeatures
  // =========================================================================
  describe('getPlanFeatures', () => {
    it('should return features for a plan', async () => {
      getSvc().getPlanFeatures = jest
        .fn()
        .mockResolvedValue([{ key: 'messaging', enabled: true }]);

      const result = await controller.getPlanFeatures('plan-1');

      expect(getSvc().getPlanFeatures).toHaveBeenCalledWith('plan-1');
      expect(result).toHaveLength(1);
    });
  });

  // =========================================================================
  // getTenantSubscription
  // =========================================================================
  describe('getTenantSubscription', () => {
    it('should return null when no tenant', async () => {
      const result = await controller.getTenantSubscription(
        mockReq({ tenant_id: undefined as any }),
      );

      expect(result).toBeNull();
    });

    it('should return tenant subscription', async () => {
      getSvc().getTenantSubscription = jest
        .fn()
        .mockResolvedValue({ plan: 'pro' });

      const result = await controller.getTenantSubscription(mockReq());

      expect(getSvc().getTenantSubscription).toHaveBeenCalledWith('tenant-1');
      expect(result).toEqual({ plan: 'pro' });
    });
  });

  // =========================================================================
  // subscribeToPlan
  // =========================================================================
  describe('subscribeToPlan', () => {
    it('should throw ForbiddenException when no tenant', async () => {
      await expect(
        controller.subscribeToPlan(mockReq({ tenant_id: undefined as any }), {
          planId: 'p1',
        } as any),
      ).rejects.toThrow(ForbiddenException);
    });

    it('should subscribe with startTrial defaulting to true', async () => {
      getSvc().subscribeToPlan = jest.fn().mockResolvedValue({ success: true });

      await controller.subscribeToPlan(mockReq(), { planId: 'p1' } as any);

      expect(getSvc().subscribeToPlan).toHaveBeenCalledWith(
        'tenant-1',
        'p1',
        true,
      );
    });

    it('should pass explicit startTrial false', async () => {
      getSvc().subscribeToPlan = jest.fn().mockResolvedValue({ success: true });

      await controller.subscribeToPlan(mockReq(), {
        planId: 'p1',
        startTrial: false,
      } as any);

      expect(getSvc().subscribeToPlan).toHaveBeenCalledWith(
        'tenant-1',
        'p1',
        false,
      );
    });
  });

  // =========================================================================
  // cancelSubscription
  // =========================================================================
  describe('cancelSubscription', () => {
    it('should throw ForbiddenException when no tenant', async () => {
      await expect(
        controller.cancelSubscription(mockReq({ tenant_id: undefined as any })),
      ).rejects.toThrow(ForbiddenException);
    });

    it('should cancel subscription', async () => {
      getSvc().cancelSubscription = jest.fn().mockResolvedValue(undefined);

      const result = await controller.cancelSubscription(mockReq());

      expect(getSvc().cancelSubscription).toHaveBeenCalledWith('tenant-1');
      expect(result).toEqual({ success: true });
    });
  });

  // =========================================================================
  // Branch coverage — checkQuota increment ternary
  // =========================================================================
  describe('branch coverage — checkQuota increment ternary', () => {
    it('should parse increment when provided', async () => {
      getSvc().checkQuotaAvailable = jest
        .fn()
        .mockResolvedValue({ allowed: true, unlimited: false });

      await controller.checkQuota(mockReq(), 'students', '5');

      expect(getSvc().checkQuotaAvailable).toHaveBeenCalledWith(
        'tenant-1',
        'students',
        5,
      );
    });

    it('should default to 1 when increment not provided', async () => {
      getSvc().checkQuotaAvailable = jest
        .fn()
        .mockResolvedValue({ allowed: true, unlimited: false });

      await controller.checkQuota(mockReq(), 'students');

      expect(getSvc().checkQuotaAvailable).toHaveBeenCalledWith(
        'tenant-1',
        'students',
        1,
      );
    });

    it('should default to 1 when increment is undefined', async () => {
      getSvc().checkQuotaAvailable = jest
        .fn()
        .mockResolvedValue({ allowed: true, unlimited: false });

      await controller.checkQuota(mockReq(), 'students', undefined);

      expect(getSvc().checkQuotaAvailable).toHaveBeenCalledWith(
        'tenant-1',
        'students',
        1,
      );
    });
  });

  // =========================================================================
  // Branch coverage — incrementUsage dto.incrementBy || 1
  // =========================================================================
  describe('branch coverage — incrementUsage incrementBy fallback', () => {
    it('should use incrementBy when provided', async () => {
      getSvc().incrementUsageRequired = jest.fn().mockResolvedValue(undefined);

      await controller.incrementUsage(mockReq(), {
        counterKey: 'students',
        incrementBy: 5,
      } as any);

      expect(getSvc().incrementUsageRequired).toHaveBeenCalledWith(
        'tenant-1',
        'students',
        5,
      );
    });

    it('should default to 1 when incrementBy is 0', async () => {
      getSvc().incrementUsageRequired = jest.fn().mockResolvedValue(undefined);

      await controller.incrementUsage(mockReq(), {
        counterKey: 'students',
        incrementBy: 0,
      } as any);

      expect(getSvc().incrementUsageRequired).toHaveBeenCalledWith(
        'tenant-1',
        'students',
        1,
      );
    });

    it('should default to 1 when incrementBy is undefined', async () => {
      getSvc().incrementUsageRequired = jest.fn().mockResolvedValue(undefined);

      await controller.incrementUsage(mockReq(), {
        counterKey: 'students',
      } as any);

      expect(getSvc().incrementUsageRequired).toHaveBeenCalledWith(
        'tenant-1',
        'students',
        1,
      );
    });
  });

  // =========================================================================
  // Branch coverage — subscribeToPlan dto.startTrial ?? true
  // =========================================================================
  describe('branch coverage — subscribeToPlan startTrial fallback', () => {
    it('should use startTrial when provided as false', async () => {
      getSvc().subscribeToPlan = jest.fn().mockResolvedValue({ success: true });

      await controller.subscribeToPlan(mockReq(), {
        planId: 'plan-1',
        startTrial: false,
      } as any);

      expect(getSvc().subscribeToPlan).toHaveBeenCalledWith(
        'tenant-1',
        'plan-1',
        false,
      );
    });

    it('should use startTrial when provided as true', async () => {
      getSvc().subscribeToPlan = jest.fn().mockResolvedValue({ success: true });

      await controller.subscribeToPlan(mockReq(), {
        planId: 'plan-1',
        startTrial: true,
      } as any);

      expect(getSvc().subscribeToPlan).toHaveBeenCalledWith(
        'tenant-1',
        'plan-1',
        true,
      );
    });

    it('should default to true when startTrial is undefined', async () => {
      getSvc().subscribeToPlan = jest.fn().mockResolvedValue({ success: true });

      await controller.subscribeToPlan(mockReq(), { planId: 'plan-1' } as any);

      expect(getSvc().subscribeToPlan).toHaveBeenCalledWith(
        'tenant-1',
        'plan-1',
        true,
      );
    });

    it('should default to true when startTrial is null', async () => {
      getSvc().subscribeToPlan = jest.fn().mockResolvedValue({ success: true });

      await controller.subscribeToPlan(mockReq(), {
        planId: 'plan-1',
        startTrial: null,
      } as any);

      expect(getSvc().subscribeToPlan).toHaveBeenCalledWith(
        'tenant-1',
        'plan-1',
        true,
      );
    });
  });

  // =========================================================================
  // Branch coverage — logDenial userId sub || null
  // =========================================================================
  describe('branch coverage — logDenial userId fallback', () => {
    it('should use sub when present', async () => {
      getSvc().logEntitlementDenial = jest.fn().mockResolvedValue(undefined);

      await controller.logDenial(mockReq(), {
        featureKey: 'messaging',
        denialReason: 'quota',
        requestedAction: 'send',
      } as any);

      expect(getSvc().logEntitlementDenial).toHaveBeenCalledWith(
        'tenant-1',
        'user-1',
        'messaging',
        'quota',
        'send',
        undefined,
      );
    });

    it('should use null when sub is empty', async () => {
      getSvc().logEntitlementDenial = jest.fn().mockResolvedValue(undefined);

      await controller.logDenial(mockReq({ sub: '' }), {
        featureKey: 'messaging',
        denialReason: 'quota',
        requestedAction: 'send',
      } as any);

      expect(getSvc().logEntitlementDenial).toHaveBeenCalledWith(
        'tenant-1',
        null,
        'messaging',
        'quota',
        'send',
        undefined,
      );
    });

    it('should pass metadata when provided', async () => {
      getSvc().logEntitlementDenial = jest.fn().mockResolvedValue(undefined);

      await controller.logDenial(mockReq(), {
        featureKey: 'messaging',
        denialReason: 'quota',
        requestedAction: 'send',
        metadata: { extra: 'data' },
      } as any);

      expect(getSvc().logEntitlementDenial).toHaveBeenCalledWith(
        'tenant-1',
        'user-1',
        'messaging',
        'quota',
        'send',
        { extra: 'data' },
      );
    });
  });

  // =========================================================================
  // Branch coverage — getActivePlans and getPlanFeatures (no tenantId check)
  // =========================================================================
  describe('branch coverage — getActivePlans', () => {
    it('should call service', async () => {
      getSvc().getActivePlans = jest.fn().mockResolvedValue([{ id: 'plan-1' }]);
      const result = await controller.getActivePlans();
      expect(result).toHaveLength(1);
    });
  });

  describe('branch coverage — getPlanFeatures', () => {
    it('should call service with planId', async () => {
      getSvc().getPlanFeatures = jest
        .fn()
        .mockResolvedValue([{ feature: 'messaging' }]);
      const result = await controller.getPlanFeatures('plan-1');
      expect(result).toHaveLength(1);
    });
  });

  // =========================================================================
  // Branch coverage — getTenantSubscription no tenant
  // =========================================================================
  describe('branch coverage — getTenantSubscription no tenant', () => {
    it('should return null when no tenant', async () => {
      const result = await controller.getTenantSubscription(
        mockReq({ tenant_id: undefined as any }),
      );
      expect(result).toBeNull();
    });

    it('should call service when tenant present', async () => {
      getSvc().getTenantSubscription = jest
        .fn()
        .mockResolvedValue({ plan: 'pro' });
      const result = await controller.getTenantSubscription(mockReq());
      expect(result).toEqual({ plan: 'pro' });
    });
  });

  // ========== TENANTLESS CALLER ==========
  // A caller whose token carries no tenant (no user, an empty user, or falsy
  // tenant/sub strings) never reaches EntitlementsService (service_role
  // Prisma): mutations and private reads are 403 'No tenant context'; the
  // every-page reads degrade to an empty/closed answer.

  const tenantless: Array<[string, Request]> = [
    // SupabaseGuard did not populate `user`.
    ['user absent', {} as Partial<Request> as Request],
    ['user empty', requestFixture({ user: {} })],
    [
      'user without tenant_id',
      { user: { sub: 'user-1', userId: 'user-1' } } as Request,
    ],
    [
      'falsy tenant/sub',
      { user: { sub: '', userId: '', tenant_id: '' } } as Request,
    ],
  ];
  const serviceMethods = [
    'getTenantEntitlements',
    'checkQuotaAvailable',
    'incrementUsageRequired',
    'getCurrentUsage',
    'logEntitlementDenial',
    'getTenantSubscription',
    'subscribeToPlan',
    'cancelSubscription',
  ] as const;
  const armService = () => {
    const mocks = Object.fromEntries(
      serviceMethods.map((m) => [m, jest.fn().mockResolvedValue(undefined)]),
    );
    Object.assign(entitlementsService, mocks);
    return mocks;
  };
  const expectNoServiceCall = (mocks: Record<string, jest.Mock>) => {
    for (const m of serviceMethods) expect(mocks[m]).not.toHaveBeenCalled();
  };

  describe.each(tenantless)('caller: %s', (_label, req) => {
    it.each([
      [
        'incrementUsage',
        () =>
          quotaController.incrementUsage(req, {
            counterKey: QuotaCounterKey.MAX_STUDENTS,
            incrementBy: 1,
          }),
      ],
      [
        'getCurrentUsage',
        () =>
          quotaController.getCurrentUsage(req, QuotaCounterKey.MAX_STUDENTS),
      ],
      [
        'logDenial',
        () =>
          quotaController.logDenial(req, {
            featureKey: 'lab',
            denialReason: 'plan',
          }),
      ],
      [
        'subscribeToPlan',
        () => subscriptionController.subscribeToPlan(req, { planId: 'plan-1' }),
      ],
      [
        'cancelSubscription',
        () => subscriptionController.cancelSubscription(req),
      ],
    ])(
      '%s is 403 No tenant context and never reaches the service',
      async (_m, call) => {
        const mocks = armService();
        await expect(call()).rejects.toThrow(
          new ForbiddenException('No tenant context'),
        );
        expectNoServiceCall(mocks);
      },
    );

    it('getTenantEntitlements answers [] without a service read', async () => {
      const mocks = armService();
      await expect(_baseCtrl.getTenantEntitlements(req)).resolves.toEqual([]);
      expectNoServiceCall(mocks);
    });

    it('checkQuota answers not-allowed (No tenant context) without a service read', async () => {
      const mocks = armService();
      await expect(
        quotaController.checkQuota(req, QuotaCounterKey.MAX_STUDENTS),
      ).resolves.toEqual({
        allowed: false,
        unlimited: false,
        reason: 'No tenant context',
      });
      expectNoServiceCall(mocks);
    });

    it('getTenantSubscription answers null without a service read', async () => {
      const mocks = armService();
      await expect(
        subscriptionController.getTenantSubscription(req),
      ).resolves.toBeNull();
      expectNoServiceCall(mocks);
    });

    it('getEntitlementsForTenant refuses any named tenant with 403', async () => {
      const mocks = armService();
      await expect(
        _baseCtrl.getEntitlementsForTenant(req, 'tenant-1'),
      ).rejects.toThrow(new ForbiddenException('Cannot access another tenant'));
      expectNoServiceCall(mocks);
    });
  });

  it('getEntitlementsForTenant null', async () => {
    const mocks = armService();
    await expect(
      Reflect.apply(_baseCtrl.getEntitlementsForTenant, _baseCtrl, [undefined]),
    ).rejects.toThrow(TypeError);
    expectNoServiceCall(mocks);
  });

  it('getPlanFeatures null id', async () => {
    const features = [{ feature: 'restored-feature' }];
    const getPlanFeatures = jest.fn().mockResolvedValue(features);
    Object.assign(entitlementsService, { getPlanFeatures });
    await expect(
      Reflect.apply(
        subscriptionController.getPlanFeatures,
        subscriptionController,
        [undefined],
      ),
    ).resolves.toBe(features);
    expect(getPlanFeatures).toHaveBeenCalledTimes(1);
    expect(getPlanFeatures).toHaveBeenCalledWith(undefined);
  });
});
