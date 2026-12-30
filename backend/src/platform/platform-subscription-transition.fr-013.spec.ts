import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import type { PlatformService } from './platform.service';
import type { PrismaService } from '../prisma/prisma.service';
import type { SlugClaimService } from './tenant-lifecycle/slug-claim.service';
import { PlatformSubscriptionsController } from './platform-subscriptions.controller';
import { PlatformTenantsService } from './platform-tenants.service';
import {
  PAST_DUE_CLEAR_ROUTE,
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
  const platform = { upsertTenantSubscription: jest.fn() };
  const service = new PlatformTenantsService(
    prisma as unknown as PrismaService,
    {} as SlugClaimService,
  );
  const controller = new PlatformSubscriptionsController(
    platform as unknown as PlatformService,
  );
  return { prisma, platform, service, controller };
}

function routeRefusal(
  controller: PlatformSubscriptionsController,
): DomainException {
  try {
    controller.upsertTenantSubscription('t-1');
  } catch (error) {
    if (error instanceof DomainException) return error;
    throw error;
  }
  throw new Error('expected the retired upsert route to refuse');
}

/**
 * FR-013 / FR-014 / US-93.7: the legacy platform upsert cannot reactivate a
 * restricted subscription. Feature 36 US-36.2 (FR-006/FR-011) then retired the
 * upsert outright, so reactivation (POST /platform/subscriptions/:id/reactivation),
 * activation and trials are reachable only through their catalogued operations:
 * the legacy route refuses before reading anything, for every prior status.
 */
describe('FR-013 / FR-014 platform upsert cannot bypass reactivation', () => {
  it.each([
    'cancelled',
    'canceled',
    'suspended',
    'expired',
    'CANCELLED',
    'past_due',
  ])(
    'FR-013 a %s subscription cannot be moved to active through the legacy upsert; nothing is read or written',
    (from) => {
      const f = setup({ tenant_id: 't-1', status: from });
      const refusal = routeRefusal(f.controller);
      expect(refusal.code).toBe(ErrorCode.PLATFORM_LEGACY_OPERATION_RETIRED);
      expect(refusal.getStatus()).toBe(410);
      expect(f.platform.upsertTenantSubscription).not.toHaveBeenCalled();
      expect(f.prisma.tenant_subscription.findUnique).not.toHaveBeenCalled();
      expect(f.prisma.tenant_subscription.update).not.toHaveBeenCalled();
      expect(f.prisma.tenant_subscription.create).not.toHaveBeenCalled();
    },
  );

  it('FR-014 no in-place upsert remains on the tenants service to rewrite subscription history', () => {
    const f = setup({ tenant_id: 't-1', status: 'active' });
    const surface = f.service as unknown as Record<string, unknown>;
    expect(surface.upsertTenantSubscription).toBeUndefined();
  });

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

  it('FR-013 moving a restricted row to another restricted status is not blocked here', () => {
    expect(() =>
      assertNoUpsertReactivation('suspended', 'cancelled'),
    ).not.toThrow();
    expect(() => assertNoUpsertReactivation(null, 'active')).not.toThrow();
  });
});
