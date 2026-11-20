/**
 * Feature 36 FR-009 (BP-SAAS-CATALOG-001, BP-BLUEPRINT-0086-R01-AC-001,
 * BP-BLUEPRINT-0468-R01-AC-001): absence of an approved offer reads as
 * "unavailable", never an invented free or default plan; a UI selection or
 * trial choice grants no entitlement.
 */
import { Prisma } from '@prisma/client';
import { CommercialOfferService } from './commercial-offer.service';
import { EntitlementsPlansService } from '../entitlements/entitlements-plans.service';
import {
  NOW,
  TENANT_A,
  TENANT_B,
  makeOfferDb,
  offerRow,
} from './testing/offer-db.fixture';

describe('FR-009 absence of an approved offer is unavailable', () => {
  it('BP-SAAS-CATALOG-001 FR-009: a tenant with no offer reads "unavailable"', async () => {
    const svc = new CommercialOfferService(makeOfferDb().prisma);
    await expect(svc.offersForTenant(TENANT_A, NOW)).resolves.toEqual({
      status: 'unavailable',
    });
  });

  it.each([
    ['a draft offer', { state: 'draft' }],
    ["another tenant's offer", { eligible_tenant_id: TENANT_B }],
    ['a null-priced offer', { price_amount: null }],
    [
      'an expired offer',
      {
        valid_from: new Date('2026-01-01T00:00:00Z'),
        valid_to: new Date('2026-02-01T00:00:00Z'),
      },
    ],
  ])(
    'BP-SAAS-CATALOG-001 FR-009: %s is not offered (no free or default plan is invented)',
    async (_label, over) => {
      const svc = new CommercialOfferService(
        makeOfferDb([offerRow(over as any)]).prisma,
      );
      await expect(svc.offersForTenant(TENANT_A, NOW)).resolves.toEqual({
        status: 'unavailable',
      });
    },
  );

  it('BP-SAAS-CATALOG-001 FR-009: only the latest live version per key is listed, with its terms digest', async () => {
    const db = makeOfferDb([
      offerRow(),
      offerRow({
        id: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
        version: 2,
        price_amount: new Prisma.Decimal('5'),
      }),
    ]);
    const view = await new CommercialOfferService(db.prisma).offersForTenant(
      TENANT_A,
      NOW,
    );
    expect(view.status).toBe('available');
    if (view.status === 'available') {
      expect(view.offers.map((o) => o.offer.version)).toEqual([2]);
      expect(view.offers[0].terms_digest).toMatch(/^[a-f0-9]{64}$/);
    }
  });

  it('BP-SAAS-CATALOG-001 FR-009: a self-service plan or trial selection grants nothing and touches no ledger', async () => {
    const prisma: any = {
      plan_catalog: { findUnique: jest.fn() },
      tenant_subscription: { findUnique: jest.fn(), create: jest.fn() },
    };
    const svc = new EntitlementsPlansService(prisma, {
      invalidateTenantCache: jest.fn(),
    } as any);
    for (const startTrial of [true, false]) {
      await expect(
        svc.subscribeToPlan(TENANT_A, 'plan-1', startTrial),
      ).rejects.toMatchObject({
        code: 'SAAS.OFFER.UNAVAILABLE',
      });
    }
    expect(prisma.plan_catalog.findUnique).not.toHaveBeenCalled();
    expect(prisma.tenant_subscription.create).not.toHaveBeenCalled();
  });
});
