/**
 * Feature 36 FR-007 (BP-SAAS-ACTIVATE-001, BP-SAAS-ACTIVATE-AC-001,
 * BP-BLUEPRINT-0086-R03-AC-001): replay, late callback, wrong merchant or
 * tenant and lost response reconcile to exactly one subscription; with no
 * approved offer nothing activates and a manipulated offer never becomes terms.
 */
import { Prisma } from '@prisma/client';
import { ErrorCode } from '../common/errors/error-codes';
import { SubscriptionActivationService } from './subscription-activation.service';
import { UnconfiguredCollectionEvidence } from './collection-evidence.port';
import {
  AUTHOR,
  NOW,
  TENANT_A,
  TENANT_B,
  makeOfferDb,
  offerRow,
  presented,
} from './testing/offer-db.fixture';

const pendingPort = {
  verify: jest.fn().mockResolvedValue('indeterminate'),
  expectedMerchantRef: () => 'merchant-1',
};

async function pendingTerms() {
  const offer = offerRow({
    price_amount: new Prisma.Decimal('900'),
    billing_period: 'month',
  });
  const db = makeOfferDb([offer]);
  const svc = new SubscriptionActivationService(db.prisma, pendingPort);
  const terms = await svc.activate(
    TENANT_A,
    AUTHOR,
    { ...presented(offer), evidence_ref: 'pay-9' },
    NOW,
  );
  return { db, svc, terms, offer };
}

describe('FR-007 replay and callbacks reconcile to exactly one subscription', () => {
  it('a replayed or lost-response retry returns the same terms row', async () => {
    const offer = offerRow();
    const db = makeOfferDb([offer]);
    const svc = new SubscriptionActivationService(
      db.prisma,
      new UnconfiguredCollectionEvidence(),
    );
    const first = await svc.activate(TENANT_A, AUTHOR, presented(offer), NOW);
    const retry = await svc.activate(TENANT_A, AUTHOR, presented(offer), NOW);
    expect(retry.id).toBe(first.id);
    expect(db.terms).toHaveLength(1);
  });

  it('the same intent with a different request is refused', async () => {
    const offer = offerRow();
    const db = makeOfferDb([offer]);
    const svc = new SubscriptionActivationService(
      db.prisma,
      new UnconfiguredCollectionEvidence(),
    );
    await svc.activate(TENANT_A, AUTHOR, presented(offer), NOW);
    await expect(
      svc.activate(
        TENANT_A,
        AUTHOR,
        { ...presented(offer), evidence_ref: 'changed' },
        NOW,
      ),
    ).rejects.toMatchObject({ code: ErrorCode.LIFECYCLE_INTENT_CONFLICT });
  });

  it('a late callback for the wrong merchant or wrong tenant is ignored', async () => {
    const { svc, terms, db } = await pendingTerms();
    await expect(
      svc.reconcileCallback(
        {
          tenant_id: TENANT_A,
          merchant_ref: 'other',
          effect_id: terms.effect_id,
          outcome: 'conclusive_paid',
        },
        NOW,
      ),
    ).resolves.toBe('ignored');
    await expect(
      svc.reconcileCallback(
        {
          tenant_id: TENANT_B,
          merchant_ref: 'merchant-1',
          effect_id: terms.effect_id,
          outcome: 'conclusive_paid',
        },
        NOW,
      ),
    ).resolves.toBe('ignored');
    expect(db.terms[0].state).toBe('pending_evidence');
  });

  it('a duplicate callback settles the prior effect exactly once', async () => {
    const { svc, terms, db } = await pendingTerms();
    const cb = {
      tenant_id: TENANT_A,
      merchant_ref: 'merchant-1',
      effect_id: terms.effect_id,
      outcome: 'conclusive_paid' as const,
    };
    await expect(svc.reconcileCallback(cb, NOW)).resolves.toBe('activated');
    await expect(svc.reconcileCallback(cb, NOW)).resolves.toBe('ignored');
    expect(db.terms).toHaveLength(1);
    expect(db.terms[0].state).toBe('active');
    expect(
      db.audits.filter((a) => a.action === 'SAAS_ACTIVATE_RECONCILED'),
    ).toHaveLength(1);
  });

  it('no callback is accepted while no merchant is configured', async () => {
    const offer = offerRow();
    const svc = new SubscriptionActivationService(
      makeOfferDb([offer]).prisma,
      new UnconfiguredCollectionEvidence(),
    );
    await expect(
      svc.reconcileCallback(
        {
          tenant_id: TENANT_A,
          merchant_ref: 'merchant-1',
          effect_id: 'e',
          outcome: 'conclusive_paid',
        },
        NOW,
      ),
    ).resolves.toBe('ignored');
  });

  it('with no approved offer nothing activates', async () => {
    const db = makeOfferDb([]);
    const svc = new SubscriptionActivationService(
      db.prisma,
      new UnconfiguredCollectionEvidence(),
    );
    await expect(
      svc.activate(
        TENANT_A,
        AUTHOR,
        {
          offer_id: 'missing',
          offer_version: 1,
          terms_digest: 'a'.repeat(64),
          intent_id: 'i',
        },
        NOW,
      ),
    ).rejects.toMatchObject({ code: ErrorCode.OFFER_UNAVAILABLE });
    expect(db.terms).toHaveLength(0);
  });

  it('a manipulated offer does not become terms', async () => {
    const offer = offerRow();
    const db = makeOfferDb([offer]);
    const svc = new SubscriptionActivationService(
      db.prisma,
      new UnconfiguredCollectionEvidence(),
    );
    await expect(
      svc.activate(
        TENANT_A,
        AUTHOR,
        { ...presented(offer), terms_digest: 'b'.repeat(64) },
        NOW,
      ),
    ).rejects.toMatchObject({
      code: ErrorCode.OFFER_UNAVAILABLE,
      details: { reason: 'manipulated' },
    });
    expect(db.terms).toHaveLength(0);
  });
});

describe('BP-SAAS-ACTIVATE-001 FR-007 reconcile to exactly one subscription', () => {
  it('BP-SAAS-ACTIVATE-001 FR-007: replay, wrong-merchant callback, duplicate callback and manipulated offer all end in exactly one activation', async () => {
    const { svc, terms, db, offer } = await pendingTerms();
    await expect(
      svc.reconcileCallback(
        {
          tenant_id: TENANT_A,
          merchant_ref: 'other',
          effect_id: terms.effect_id,
          outcome: 'conclusive_paid',
        },
        NOW,
      ),
    ).resolves.toBe('ignored');
    const cb = {
      tenant_id: TENANT_A,
      merchant_ref: 'merchant-1',
      effect_id: terms.effect_id,
      outcome: 'conclusive_paid' as const,
    };
    await expect(svc.reconcileCallback(cb, NOW)).resolves.toBe('activated');
    await expect(svc.reconcileCallback(cb, NOW)).resolves.toBe('ignored');
    expect(db.terms).toHaveLength(1);
    expect(db.terms[0].state).toBe('active');
    await expect(
      svc.activate(
        TENANT_A,
        AUTHOR,
        { ...presented(offer, 'a-manip'), terms_digest: 'b'.repeat(64) },
        NOW,
      ),
    ).rejects.toMatchObject({ code: ErrorCode.OFFER_UNAVAILABLE });
    expect(db.terms).toHaveLength(1);
  });
});
