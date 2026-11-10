import {
  CommercialOfferRecord,
  offerRefusal,
  TenantOfferScope,
} from './commercial-offer-eligibility';
import { readTenantCommercialOffers } from './commercial-offer-read.helper';
import { EntitlementsController } from './entitlements.controller';
import { EntitlementsPlansService } from './entitlements-plans.service';
import { EntitlementsService } from './entitlements.service';

// FR-008 (BP-SAAS-CATALOG-001): an offer is one approved, versioned record. Only
// an approved, in-window, same-country, same-currency, same-cohort offer may be
// presented to a tenant; every other row is refused and absence reads as
// unavailable.

const NOW = new Date('2026-11-10T12:00:00Z');
const DAY = 24 * 60 * 60 * 1000;

const scope: TenantOfferScope = {
  country_code: 'KE',
  currency: 'KES',
  cohort: 'primary',
};

function offer(
  overrides: Partial<CommercialOfferRecord> = {},
): CommercialOfferRecord {
  return {
    id: '11111111-1111-4111-8111-111111111111',
    plan_id: '22222222-2222-4222-8222-222222222222',
    version: 1,
    country_code: 'KE',
    currency: 'KES',
    price_minor: 0,
    tax_code: 'VAT-ZERO',
    cohort: 'primary',
    author_id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
    approved_by: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
    approved_at: new Date(NOW.getTime() - DAY),
    valid_from: new Date(NOW.getTime() - DAY),
    valid_to: new Date(NOW.getTime() + DAY),
    ...overrides,
  };
}

describe('FR-008 offer eligibility evaluator', () => {
  it('FR-008 an approved, in-window, same-scope offer is eligible', () => {
    expect(offerRefusal(offer(), scope, NOW)).toBeNull();
  });

  it('FR-008 an unapproved offer is never terms', () => {
    expect(
      offerRefusal(offer({ approved_by: null, approved_at: null }), scope, NOW),
    ).toBe('UNAPPROVED');
  });

  it('FR-008 a self-approved (manipulated) offer is refused', () => {
    expect(
      offerRefusal(
        offer({
          approved_by: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
        }),
        scope,
        NOW,
      ),
    ).toBe('SELF_APPROVED');
  });

  it('FR-008 an expired offer is refused at and after valid_to', () => {
    expect(offerRefusal(offer({ valid_to: NOW }), scope, NOW)).toBe('EXPIRED');
    expect(
      offerRefusal(
        offer({ valid_to: new Date(NOW.getTime() - 1) }),
        scope,
        NOW,
      ),
    ).toBe('EXPIRED');
  });

  it('FR-008 an offer not yet valid is refused (stale start)', () => {
    expect(
      offerRefusal(
        offer({ valid_from: new Date(NOW.getTime() + 1) }),
        scope,
        NOW,
      ),
    ).toBe('NOT_YET_VALID');
  });

  it('FR-008 a wrong-country offer is refused', () => {
    expect(offerRefusal(offer({ country_code: 'UG' }), scope, NOW)).toBe(
      'WRONG_COUNTRY',
    );
  });

  it('FR-008 a wrong-currency offer is refused', () => {
    expect(offerRefusal(offer({ currency: 'UGX' }), scope, NOW)).toBe(
      'WRONG_CURRENCY',
    );
  });

  it('FR-008 a wrong-cohort offer is refused', () => {
    expect(offerRefusal(offer({ cohort: 'university' }), scope, NOW)).toBe(
      'WRONG_COHORT',
    );
  });

  it('FR-008 no tenant cohort matches no offer (fail closed)', () => {
    expect(offerRefusal(offer(), { ...scope, cohort: null }, NOW)).toBe(
      'WRONG_COHORT',
    );
  });
});

describe('FR-008 tenant offer read', () => {
  const tenantId = '33333333-3333-4333-8333-333333333333';

  function prismaWith(
    rows: CommercialOfferRecord[],
    tenant: unknown = {
      country_code: 'KE',
      currency: 'KES',
    },
  ) {
    return {
      tenants: { findUnique: jest.fn().mockResolvedValue(tenant) },
      commercial_offers: { findMany: jest.fn().mockResolvedValue(rows) },
    };
  }

  it('FR-008 a tenant with no cohort reads unavailable and reads no offer', async () => {
    const prisma = prismaWith([offer()]);
    await expect(
      readTenantCommercialOffers(prisma as never, tenantId, NOW),
    ).resolves.toEqual({ state: 'unavailable', offers: [] });
    expect(prisma.tenants.findUnique).not.toHaveBeenCalled();
    expect(prisma.commercial_offers.findMany).not.toHaveBeenCalled();
  });

  it('FR-008 an unknown tenant reads unavailable', async () => {
    const prisma = prismaWith([offer()], null);
    await expect(
      readTenantCommercialOffers(prisma as never, tenantId, NOW, 'primary'),
    ).resolves.toEqual({ state: 'unavailable', offers: [] });
    expect(prisma.commercial_offers.findMany).not.toHaveBeenCalled();
  });

  it('FR-008 the query is scoped to the tenant country, currency, cohort and window, one page of at most 100', async () => {
    const prisma = prismaWith([offer()]);
    await readTenantCommercialOffers(prisma as never, tenantId, NOW, 'primary');
    expect(prisma.tenants.findUnique).toHaveBeenCalledWith({
      where: { id: tenantId },
      select: { country_code: true, currency: true },
    });
    expect(prisma.commercial_offers.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          approved_at: { not: null },
          valid_from: { lte: NOW },
          valid_to: { gt: NOW },
          country_code: 'KE',
          currency: 'KES',
          cohort: 'primary',
        },
        take: 100,
      }),
    );
  });

  it('FR-008 manipulated rows the store returns are dropped; only eligible offers are presented', async () => {
    const good = offer({ id: 'good' });
    const prisma = prismaWith([
      good,
      offer({ id: 'unapproved', approved_by: null, approved_at: null }),
      offer({ id: 'expired', valid_to: NOW }),
      offer({
        id: 'self',
        approved_by: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
      }),
    ]);
    const result = await readTenantCommercialOffers(
      prisma as never,
      tenantId,
      NOW,
      'primary',
    );
    expect(result.state).toBe('available');
    expect(result.offers.map((o) => o.id)).toEqual(['good']);
    expect(result.offers[0]).toEqual({
      id: 'good',
      plan_id: good.plan_id,
      version: 1,
      country_code: 'KE',
      currency: 'KES',
      price_minor: 0,
      tax_code: 'VAT-ZERO',
      cohort: 'primary',
      valid_from: good.valid_from,
      valid_to: good.valid_to,
    });
  });

  it('FR-008 when no row is eligible the state is unavailable, never a default plan', async () => {
    const prisma = prismaWith([
      offer({ approved_by: null, approved_at: null }),
    ]);
    await expect(
      readTenantCommercialOffers(prisma as never, tenantId, NOW, 'primary'),
    ).resolves.toEqual({ state: 'unavailable', offers: [] });
  });
});

describe('FR-008 tenant offer route', () => {
  it('FR-008 the route reads the caller tenant only and answers unavailable with no tenant', async () => {
    const prisma = {
      tenants: { findUnique: jest.fn() },
      commercial_offers: { findMany: jest.fn() },
      plan_catalog: { findMany: jest.fn(), findUnique: jest.fn() },
      tenant_subscription: { findUnique: jest.fn() },
    };
    const plans = new EntitlementsPlansService(
      prisma as never,
      { invalidateTenantCache: jest.fn() } as never,
    );
    const controller = new EntitlementsController(
      new EntitlementsService(
        { getTenantEntitlements: jest.fn() } as never,
        plans,
      ),
    );
    await expect(
      controller.getCommercialOffers({ user: undefined } as never),
    ).resolves.toEqual({ state: 'unavailable', offers: [] });
    expect(prisma.tenants.findUnique).not.toHaveBeenCalled();
    expect(prisma.commercial_offers.findMany).not.toHaveBeenCalled();
    expect(prisma.plan_catalog.findMany).not.toHaveBeenCalled();
    expect(prisma.plan_catalog.findUnique).not.toHaveBeenCalled();
    expect(prisma.tenant_subscription.findUnique).not.toHaveBeenCalled();
  });
});
