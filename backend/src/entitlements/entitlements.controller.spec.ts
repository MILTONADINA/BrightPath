import { Test, TestingModule } from '@nestjs/testing';
import { EntitlementsController } from './entitlements.controller';
import { EntitlementsService } from './entitlements.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';

describe('EntitlementsController', () => {
  let controller: EntitlementsController;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [EntitlementsController],
      providers: [
        { provide: EntitlementsService, useValue: {} },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get<EntitlementsController>(EntitlementsController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  // =========================================================================
  // Helpers
  // =========================================================================
  const mockReq = (overrides?: Partial<{ tenant_id: string; sub: string }>) =>
    ({ user: { tenant_id: 'tenant-1', sub: 'user-1', ...overrides } }) as any;

  const getSvc = () => controller['entitlementsService'] as any;

  // =========================================================================
  // getTenantEntitlements
  // =========================================================================
  describe('getTenantEntitlements', () => {
    it('should return entitlements for the tenant', async () => {
      getSvc().getTenantEntitlements = jest.fn().mockResolvedValue([{ feature: 'messaging', enabled: true }]);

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
    it('should return entitlements for specific tenant', async () => {
      getSvc().getTenantEntitlements = jest.fn().mockResolvedValue([]);

      await controller.getEntitlementsForTenant('other-tenant');

      expect(getSvc().getTenantEntitlements).toHaveBeenCalledWith('other-tenant');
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

      expect(result).toEqual({ allowed: false, unlimited: false, reason: 'No tenant context' });
    });

    it('should check quota with default increment of 1', async () => {
      getSvc().checkQuotaAvailable = jest.fn().mockResolvedValue({ allowed: true, unlimited: false });

      await controller.checkQuota(mockReq(), 'students');

      expect(getSvc().checkQuotaAvailable).toHaveBeenCalledWith('tenant-1', 'students', 1);
    });

    it('should parse increment from string', async () => {
      getSvc().checkQuotaAvailable = jest.fn().mockResolvedValue({ allowed: true, unlimited: false });

      await controller.checkQuota(mockReq(), 'students', '5');

      expect(getSvc().checkQuotaAvailable).toHaveBeenCalledWith('tenant-1', 'students', 5);
    });
  });

  // =========================================================================
  // incrementUsage
  // =========================================================================
  describe('incrementUsage', () => {
    it('should return false when no tenant', async () => {
      const result = await controller.incrementUsage(
        mockReq({ tenant_id: undefined as any }),
        { counterKey: 'students', incrementBy: 1 } as any,
      );

      expect(result).toEqual({ success: false });
    });

    it('should increment usage with provided incrementBy', async () => {
      getSvc().incrementUsage = jest.fn().mockResolvedValue(undefined);

      const result = await controller.incrementUsage(mockReq(), {
        counterKey: 'students',
        incrementBy: 5,
      } as any);

      expect(getSvc().incrementUsage).toHaveBeenCalledWith('tenant-1', 'students', 5);
      expect(result).toEqual({ success: true });
    });

    it('should default incrementBy to 1', async () => {
      getSvc().incrementUsage = jest.fn().mockResolvedValue(undefined);

      const result = await controller.incrementUsage(mockReq(), {
        counterKey: 'students',
      } as any);

      expect(getSvc().incrementUsage).toHaveBeenCalledWith('tenant-1', 'students', 1);
      expect(result).toEqual({ success: true });
    });
  });

  // =========================================================================
  // getCurrentUsage
  // =========================================================================
  describe('getCurrentUsage', () => {
    it('should return 0 when no tenant', async () => {
      const result = await controller.getCurrentUsage(
        mockReq({ tenant_id: undefined as any }),
        'students',
      );

      expect(result).toEqual({ usage: 0 });
    });

    it('should return current usage value', async () => {
      getSvc().getCurrentUsage = jest.fn().mockResolvedValue(42);

      const result = await controller.getCurrentUsage(mockReq(), 'students');

      expect(getSvc().getCurrentUsage).toHaveBeenCalledWith('tenant-1', 'students');
      expect(result).toEqual({ usage: 42 });
    });
  });

  // =========================================================================
  // logDenial
  // =========================================================================
  describe('logDenial', () => {
    it('should return false when no tenant', async () => {
      const result = await controller.logDenial(
        mockReq({ tenant_id: undefined as any }),
        { featureKey: 'analytics' } as any,
      );

      expect(result).toEqual({ success: false });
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
    it('should return all active plans', async () => {
      getSvc().getActivePlans = jest.fn().mockResolvedValue([{ id: 'p1', name: 'Basic' }]);

      const result = await controller.getActivePlans();

      expect(result).toHaveLength(1);
    });
  });

  // =========================================================================
  // getPlanFeatures
  // =========================================================================
  describe('getPlanFeatures', () => {
    it('should return features for a plan', async () => {
      getSvc().getPlanFeatures = jest.fn().mockResolvedValue([{ key: 'messaging', enabled: true }]);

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
      getSvc().getTenantSubscription = jest.fn().mockResolvedValue({ plan: 'pro' });

      const result = await controller.getTenantSubscription(mockReq());

      expect(getSvc().getTenantSubscription).toHaveBeenCalledWith('tenant-1');
      expect(result).toEqual({ plan: 'pro' });
    });
  });

  // =========================================================================
  // subscribeToPlan
  // =========================================================================
  describe('subscribeToPlan', () => {
    it('should return false when no tenant', async () => {
      const result = await controller.subscribeToPlan(
        mockReq({ tenant_id: undefined as any }),
        { planId: 'p1' } as any,
      );

      expect(result).toEqual({ success: false });
    });

    it('should subscribe with startTrial defaulting to true', async () => {
      getSvc().subscribeToPlan = jest.fn().mockResolvedValue({ success: true });

      await controller.subscribeToPlan(mockReq(), { planId: 'p1' } as any);

      expect(getSvc().subscribeToPlan).toHaveBeenCalledWith('tenant-1', 'p1', true);
    });

    it('should pass explicit startTrial false', async () => {
      getSvc().subscribeToPlan = jest.fn().mockResolvedValue({ success: true });

      await controller.subscribeToPlan(mockReq(), { planId: 'p1', startTrial: false } as any);

      expect(getSvc().subscribeToPlan).toHaveBeenCalledWith('tenant-1', 'p1', false);
    });
  });

  // =========================================================================
  // cancelSubscription
  // =========================================================================
  describe('cancelSubscription', () => {
    it('should return false when no tenant', async () => {
      const result = await controller.cancelSubscription(
        mockReq({ tenant_id: undefined as any }),
      );

      expect(result).toEqual({ success: false });
    });

    it('should cancel subscription', async () => {
      getSvc().cancelSubscription = jest.fn().mockResolvedValue(undefined);

      const result = await controller.cancelSubscription(mockReq());

      expect(getSvc().cancelSubscription).toHaveBeenCalledWith('tenant-1');
      expect(result).toEqual({ success: true });
    });
  });
});
