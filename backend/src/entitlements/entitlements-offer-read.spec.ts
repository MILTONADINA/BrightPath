import { EntitlementsController } from './entitlements.controller';
import { EntitlementsPlansService } from './entitlements-plans.service';
import { EntitlementsService } from './entitlements.service';

// FR-009 (BP-SAAS-CATALOG-001): with no approved commercial offer the tenant
// offer read is the explicit `unavailable` state. No plan, price, trial or
// feature is listed, and no plan_catalog or subscription row is read.
describe('FR-009 absence of an approved offer reads as unavailable', () => {
  const prisma = {
    plan_catalog: { findMany: jest.fn(), findUnique: jest.fn() },
    tenant_subscription: { findUnique: jest.fn() },
  };
  const subscriptionCache = { invalidateTenantCache: jest.fn() };
  const plans = new EntitlementsPlansService(
    prisma as never,
    subscriptionCache as never,
  );

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('FR-009 the plans service answers unavailable with no offers and no reads', async () => {
    await expect(
      plans.getCommercialOffers('33333333-3333-4333-8333-333333333333'),
    ).resolves.toEqual({
      state: 'unavailable',
      offers: [],
    });
    expect(prisma.plan_catalog.findMany).not.toHaveBeenCalled();
    expect(prisma.plan_catalog.findUnique).not.toHaveBeenCalled();
    expect(prisma.tenant_subscription.findUnique).not.toHaveBeenCalled();
  });

  it('FR-009 the tenant controller route returns the same unavailable state', async () => {
    const service = new EntitlementsService(
      { getTenantEntitlements: jest.fn() } as never,
      plans,
    );
    const controller = new EntitlementsController(service);
    await expect(
      controller.getCommercialOffers({
        user: { tenant_id: '33333333-3333-4333-8333-333333333333' },
      } as never),
    ).resolves.toEqual({
      state: 'unavailable',
      offers: [],
    });
  });
});
