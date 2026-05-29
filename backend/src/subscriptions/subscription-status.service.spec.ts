import { Test, TestingModule } from '@nestjs/testing';
import { SubscriptionStatusService } from './subscription-status.service';
import { PrismaService } from '../prisma/prisma.service';
import { CacheService } from '../cache/cache.service';

describe('SubscriptionStatusService', () => {
  let service: SubscriptionStatusService;
  let prisma: { tenant_subscription: { findUnique: jest.Mock } };
  let redis: {
    isAvailable: jest.Mock;
    del: jest.Mock;
    delPattern: jest.Mock;
  };

  beforeEach(async () => {
    prisma = {
      tenant_subscription: { findUnique: jest.fn() },
    };
    redis = {
      isAvailable: jest.fn().mockReturnValue(true),
      del: jest.fn().mockResolvedValue(undefined),
      delPattern: jest.fn().mockResolvedValue(undefined),
    };
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        SubscriptionStatusService,
        { provide: PrismaService, useValue: prisma },
        { provide: CacheService, useValue: redis },
      ],
    }).compile();
    service = module.get(SubscriptionStatusService);
  });

  describe('checkSubscriptionStatus', () => {
    it('returns "none" status when no subscription exists', async () => {
      prisma.tenant_subscription.findUnique.mockResolvedValue(null);
      const r = await service.checkSubscriptionStatus('t1');
      expect(r.status).toBe('none');
      expect(r.planId).toBeNull();
      expect(r.daysPastDue).toBe(0);
    });

    it('returns subscription details when active', async () => {
      const future = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
      prisma.tenant_subscription.findUnique.mockResolvedValue({
        status: 'active',
        plan_id: 'plan-1',
        current_period_end: future,
        trial_ends_at: null,
        cancel_at_period_end: true,
      });
      const r = await service.checkSubscriptionStatus('t1');
      expect(r.status).toBe('active');
      expect(r.planId).toBe('plan-1');
      expect(r.cancelAtPeriodEnd).toBe(true);
      expect(r.daysPastDue).toBe(0);
    });

    it('computes daysPastDue when period_end is in the past', async () => {
      const past = new Date(Date.now() - 5 * 24 * 60 * 60 * 1000);
      prisma.tenant_subscription.findUnique.mockResolvedValue({
        status: 'past_due',
        plan_id: 'p1',
        current_period_end: past,
        trial_ends_at: null,
        cancel_at_period_end: false,
      });
      const r = await service.checkSubscriptionStatus('t1');
      expect(r.daysPastDue).toBe(5);
    });

    it('falls back to cancelAtPeriodEnd=false when null', async () => {
      prisma.tenant_subscription.findUnique.mockResolvedValue({
        status: 'active',
        plan_id: 'p1',
        current_period_end: new Date(),
        trial_ends_at: null,
        cancel_at_period_end: null,
      });
      const r = await service.checkSubscriptionStatus('t1');
      expect(r.cancelAtPeriodEnd).toBe(false);
    });

    it('handles null current_period_end (no daysPastDue calc)', async () => {
      prisma.tenant_subscription.findUnique.mockResolvedValue({
        status: 'trialing',
        plan_id: 'p1',
        current_period_end: null,
        trial_ends_at: null,
        cancel_at_period_end: false,
      });
      const r = await service.checkSubscriptionStatus('t1');
      expect(r.daysPastDue).toBe(0);
    });
  });

  describe('invalidateTenantCache', () => {
    it('deletes the per-tenant key when redis is available', async () => {
      await service.invalidateTenantCache('t1');
      expect(redis.del).toHaveBeenCalledWith('sub:status:t1');
    });

    it('skips delete when redis is unavailable', async () => {
      redis.isAvailable.mockReturnValue(false);
      await service.invalidateTenantCache('t1');
      expect(redis.del).not.toHaveBeenCalled();
    });

    it('swallows redis del errors', async () => {
      redis.del.mockRejectedValue(new Error('redis down'));
      await expect(
        service.invalidateTenantCache('t1'),
      ).resolves.toBeUndefined();
    });
  });

  describe('invalidateSubscriptionCaches', () => {
    it('clears the entire status pattern when redis is available', async () => {
      await service.invalidateSubscriptionCaches();
      expect(redis.delPattern).toHaveBeenCalledWith('sub:status:*');
    });

    it('skips delPattern when redis is unavailable', async () => {
      redis.isAvailable.mockReturnValue(false);
      await service.invalidateSubscriptionCaches();
      expect(redis.delPattern).not.toHaveBeenCalled();
    });

    it('swallows redis delPattern errors', async () => {
      redis.delPattern.mockRejectedValue(new Error('redis down'));
      await expect(
        service.invalidateSubscriptionCaches(),
      ).resolves.toBeUndefined();
    });
  });
});
