/**
 * Feature 36 FR-012 (BP-SAAS-TRIAL-001, BP-BLUEPRINT-0086-R02-AC-001,
 * BP-BLUEPRINT-0106-R02-AC-001): no trial duration or free plan exists without
 * an approved commercial offer; a provider prompt or client plan request alone
 * cannot start or convert a trial.
 */
import { ErrorCode } from '../common/errors/error-codes';
import { TenantTrialService } from './tenant-trial.service';
import { EntitlementsPlansService } from '../entitlements/entitlements-plans.service';
import { OrganizationPlanWriteService } from '../organization/organization-plan-write.service';
import {
  AUTHOR,
  NOW,
  TENANT_A,
  makeOfferDb,
  offerRow,
  presented,
} from './testing/offer-db.fixture';

describe('FR-012 no trial or free plan without an approved offer', () => {
  it('BP-SAAS-TRIAL-001 FR-012: no approved offer: a trial request is refused and nothing is written', async () => {
    const db = makeOfferDb([
      offerRow({ state: 'draft', trial_days: 30, trial_conversion: 'none' }),
    ]);
    const offer = db.offers[0];
    await expect(
      new TenantTrialService(
        { requireOperatorAtEffect: async () => undefined },
        db.prisma,
      ).start(TENANT_A, AUTHOR, presented(offer), NOW),
    ).rejects.toMatchObject({
      code: ErrorCode.OFFER_UNAVAILABLE,
      details: { reason: 'unapproved' },
    });
    expect(db.trials).toHaveLength(0);
  });

  it('BP-SAAS-TRIAL-001 FR-012: a manipulated trial offer does not become terms', async () => {
    const offer = offerRow({ trial_days: 14, trial_conversion: 'none' });
    const db = makeOfferDb([offer]);
    await expect(
      new TenantTrialService(
        { requireOperatorAtEffect: async () => undefined },
        db.prisma,
      ).start(
        TENANT_A,
        AUTHOR,
        { ...presented(offer), terms_digest: 'c'.repeat(64) },
        NOW,
      ),
    ).rejects.toMatchObject({
      code: ErrorCode.OFFER_UNAVAILABLE,
      details: { reason: 'manipulated' },
    });
  });

  it('BP-SAAS-TRIAL-001 FR-012: a client plan request with startTrial cannot start a trial or a free plan', async () => {
    const prisma: any = {
      plan_catalog: { findUnique: jest.fn() },
      tenant_subscription: { findUnique: jest.fn(), create: jest.fn() },
    };
    const svc = new EntitlementsPlansService(prisma, {
      invalidateTenantCache: jest.fn(),
    } as any);
    await expect(
      svc.subscribeToPlan(TENANT_A, 'starter', true),
    ).rejects.toMatchObject({
      code: ErrorCode.OFFER_UNAVAILABLE,
    });
    expect(prisma.tenant_subscription.create).not.toHaveBeenCalled();
  });

  it('BP-SAAS-TRIAL-001 FR-012: a client upgrade request cannot activate a zero-cost plan for a tenant with no subscription', async () => {
    const prisma: any = {
      plan_catalog: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'free',
          is_active: true,
          monthly_price_cents: 0,
        }),
      },
      tenant_subscription: {
        findUnique: jest.fn().mockResolvedValue(null),
        update: jest.fn(),
        upsert: jest.fn(),
      },
    };
    const svc = new OrganizationPlanWriteService(prisma, {
      invalidateTenantCache: jest.fn(),
    } as any);
    await expect(svc.changePlan(TENANT_A, 'free')).rejects.toMatchObject({
      code: ErrorCode.OFFER_UNAVAILABLE,
    });
    expect(prisma.tenant_subscription.update).not.toHaveBeenCalled();
    expect(prisma.tenant_subscription.upsert).not.toHaveBeenCalled();
  });
});
