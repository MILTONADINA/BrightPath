import { Test, TestingModule } from '@nestjs/testing';
import { SubscriptionStatusService } from './subscription-status.service';
import { PrismaService } from '../prisma/prisma.service';
import { CacheService } from '../cache/cache.service';
import type { AuditService } from '../audit/audit.service';
import { SaasReactivationService } from './lifecycle/saas-reactivation.service';
import { SaasReactivationDependencyAdapter } from './lifecycle/saas-reactivation-dependency.adapter';
import {
  makeSubscription,
  makeTx,
  SUB_ID,
  TENANT,
} from './lifecycle/saas-lifecycle-fixture.spec-helper';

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

/**
 * Feature 93 Test Coverage Map, task D4 (US-93.7). SubscriptionStatusService
 * is the read surface the portal and SubscriptionGuard see. A blocked
 * reactivation (SaasReactivationService) must leave that surface exactly as
 * it was: still cancelled, same period, nothing re-activated or rewritten.
 */
describe('SubscriptionStatusService', () => {
  it('BP-SAAS-REACTIVATE-AC-001 blocks reactivation on stale profile or indeterminate effects without rewriting history', async () => {
    const f = makeTx(
      makeSubscription({ status: 'cancelled', cancel_at_period_end: true }),
    );
    f.intents.push({
      id: 'i-x',
      status: 'indeterminate',
      amount: '1500.00',
      currency: 'KES',
    });
    const statusPrisma = {
      tenant_subscription: {
        findUnique: jest.fn(async () => ({
          ...f.state.sub,
          trial_ends_at: null,
        })),
      },
    };
    const cache = {
      isAvailable: jest.fn().mockReturnValue(true),
      del: jest.fn().mockResolvedValue(undefined),
      delPattern: jest.fn().mockResolvedValue(undefined),
    };
    const statusService = new SubscriptionStatusService(
      statusPrisma as unknown as PrismaService,
      cache as unknown as CacheService,
    );
    const before = await statusService.checkSubscriptionStatus(TENANT);
    const history = () =>
      JSON.stringify({ sub: f.state.sub, terms: f.terms, intents: f.intents });
    const snapshot = history();

    for (const resolved of [
      // Stale prior profile only (everything else cleared).
      {
        priorProfileCurrent: false,
        evidenceExpiresAt: new Date('2028-01-01T00:00:00Z'),
        artifactsCompatible: true,
      },
      // Current profile, but the indeterminate effect is still outstanding.
      {
        priorProfileCurrent: true,
        evidenceExpiresAt: new Date('2028-01-01T00:00:00Z'),
        artifactsCompatible: true,
      },
    ]) {
      const deps = new SaasReactivationDependencyAdapter();
      jest.spyOn(deps, 'resolve').mockResolvedValue({
        ...resolved,
        usage: { students: 1, staff: 1, storageBytes: 0 },
        limits: { students: null, staff: null, storageBytes: null },
      });
      const reactivations = new SaasReactivationService(
        f.prisma as unknown as PrismaService,
        f.audit as unknown as AuditService,
        deps,
      );
      const blocked = await reactivations
        .reactivate(
          SUB_ID,
          {
            intent_id: 'ffffffff-ffff-4fff-8fff-ffffffffffff',
            base_version: 3,
            new_terms_ref: 'terms-2027',
            starts_at: '2027-03-01T00:00:00.000Z',
            ends_at: '2027-04-01T00:00:00.000Z',
            plan_version_id: 'plan-v2',
            price_version_id: 'price-v2',
            currency: 'KES',
            amount: '1800.00',
          },
          { userId: 'op-1', kind: 'operator' },
        )
        .then(() => null)
        .catch((e: unknown) => e);
      expect(blocked).toMatchObject({
        code: 'SUBSCRIPTION.REACTIVATION_BLOCKED',
        details: {
          blockers: resolved.priorProfileCurrent
            ? ['INDETERMINATE_EFFECT']
            : ['PROFILE_STALE', 'INDETERMINATE_EFFECT'],
        },
      });
    }

    // History is byte-identical and the read surface is unchanged.
    expect(history()).toBe(snapshot);
    expect(f.tx.tenant_subscription.updateMany).not.toHaveBeenCalled();
    expect(f.tx.subscription_terms.create).not.toHaveBeenCalled();
    expect(f.tx.subscription_reactivations.create).not.toHaveBeenCalled();
    expect(f.tx.subscription_transitions.create).not.toHaveBeenCalled();
    const after = await statusService.checkSubscriptionStatus(TENANT);
    expect(after).toEqual({ ...before, daysPastDue: after.daysPastDue });
    expect(after).toMatchObject({
      tenantId: TENANT,
      status: 'cancelled',
      cancelAtPeriodEnd: true,
    });
    // The status service only reads; it owns no reactivation path.
    expect(
      (statusService as unknown as Record<string, unknown>).reactivate,
    ).toBeUndefined();
    expect(Object.keys(statusPrisma.tenant_subscription)).toEqual([
      'findUnique',
    ]);
  });
});
