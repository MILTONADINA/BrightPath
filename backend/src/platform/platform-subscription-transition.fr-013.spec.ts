import { DomainException } from '../common/errors/domain.exception';
import type { PrismaService } from '../prisma/prisma.service';
import type { SubscriptionCacheService } from '../subscriptions/subscription-cache.service';
import { PlatformTenantsService } from './platform-tenants.service';
import {
  PAST_DUE_CLEAR_ROUTE,
  REACTIVATION_ROUTE,
  assertNoUpsertReactivation,
} from './platform-subscription-transition.guard-helper';

function setup(existing: Record<string, unknown> | null) {
  const prisma = {
    tenant_subscription: {
      findUnique: jest.fn().mockResolvedValue(existing),
      update: jest.fn().mockResolvedValue({ id: 'sub-1' }),
      create: jest.fn().mockResolvedValue({ id: 'sub-1' }),
    },
  };
  const cache = { invalidateTenantCache: jest.fn().mockResolvedValue(undefined) };
  const service = new PlatformTenantsService(
    prisma as unknown as PrismaService,
    cache as unknown as SubscriptionCacheService,
  );
  return { prisma, cache, service };
}

/**
 * FR-013 / FR-014 / US-93.7: the legacy platform upsert cannot reactivate a
 * restricted subscription; that bypassed eligibility blockers and the
 * append-only reactivation history.
 */
describe('FR-013 / FR-014 platform upsert cannot bypass reactivation', () => {
  it.each(['cancelled', 'canceled', 'suspended', 'expired', 'CANCELLED'])(
    'FR-013 refuses %s -> active with no write and points to the reactivation route',
    async (from) => {
      const f = setup({ tenant_id: 't-1', status: from });
      const call = f.service.upsertTenantSubscription('t-1', {
        plan_id: 'p1',
        status: 'active',
      });
      await expect(call).rejects.toBeInstanceOf(DomainException);
      await expect(call).rejects.toMatchObject({
        code: 'SUBSCRIPTION.REACTIVATION_BLOCKED',
        details: expect.objectContaining({ use: REACTIVATION_ROUTE }),
      });
      expect(f.prisma.tenant_subscription.update).not.toHaveBeenCalled();
      expect(f.prisma.tenant_subscription.create).not.toHaveBeenCalled();
      expect(f.cache.invalidateTenantCache).not.toHaveBeenCalled();
    },
  );

  it('FR-013 an omitted status on a suspended row still cannot reactivate', async () => {
    const f = setup({ tenant_id: 't-1', status: 'suspended' });
    await expect(
      f.service.upsertTenantSubscription('t-1', { plan_id: 'p2' }),
    ).rejects.toMatchObject({ code: 'SUBSCRIPTION.REACTIVATION_BLOCKED' });
    expect(f.prisma.tenant_subscription.update).not.toHaveBeenCalled();
  });

  it.each(['trial', 'trialing'])(
    'FR-013 refuses expired -> %s',
    async (to) => {
      const f = setup({ tenant_id: 't-1', status: 'expired' });
      await expect(
        f.service.upsertTenantSubscription('t-1', { plan_id: 'p1', status: to }),
      ).rejects.toMatchObject({ code: 'SUBSCRIPTION.REACTIVATION_BLOCKED' });
    },
  );

  it('FR-009 a past_due row is pointed at the recorded past-due clear route', () => {
    let thrown: unknown;
    try {
      assertNoUpsertReactivation('past_due', 'active');
    } catch (e) {
      thrown = e;
    }
    expect(thrown).toBeInstanceOf(DomainException);
    expect((thrown as DomainException).details).toMatchObject({
      use: PAST_DUE_CLEAR_ROUTE,
    });
  });

  it('FR-014 a plan change on an already active row is allowed and keyed by tenant', async () => {
    const f = setup({
      tenant_id: 't-1',
      status: 'active',
      current_period_end: new Date(Date.now() + 86_400_000),
    });
    await f.service.upsertTenantSubscription('t-1', { plan_id: 'p-new' });
    expect(f.prisma.tenant_subscription.findUnique).toHaveBeenCalledWith(
      expect.objectContaining({ where: { tenant_id: 't-1' } }),
    );
    expect(f.prisma.tenant_subscription.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { tenant_id: 't-1' },
        data: expect.objectContaining({ plan_id: 'p-new', status: 'active' }),
      }),
    );
  });

  it('FR-014 creating a first subscription is not a reactivation', async () => {
    const f = setup(null);
    await f.service.upsertTenantSubscription('t-1', { plan_id: 'p1' });
    expect(f.prisma.tenant_subscription.create).toHaveBeenCalled();
  });

  it('FR-013 moving a restricted row to another restricted status is not blocked here', () => {
    expect(() => assertNoUpsertReactivation('suspended', 'cancelled')).not.toThrow();
    expect(() => assertNoUpsertReactivation(null, 'active')).not.toThrow();
  });
});
