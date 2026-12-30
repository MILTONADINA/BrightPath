/**
 * Feature 36 FR-006 (BP-SAAS-ACTIVATE-001, BP-BLUEPRINT-0106-R01-AC-001): terms
 * activate only from an approved offer and, for a charged offer, a conclusive
 * collection outcome; a request, invoice or provider acceptance alone does not.
 */
import { Prisma } from '@prisma/client';
import { ErrorCode } from '../common/errors/error-codes';
import { SubscriptionActivationService } from './subscription-activation.service';
import { UnconfiguredCollectionEvidence } from './collection-evidence.port';
import {
  AUTHOR,
  NOW,
  TENANT_A,
  makeOfferDb,
  offerRow,
  presented,
} from './testing/offer-db.fixture';

const charged = () =>
  offerRow({
    price_amount: new Prisma.Decimal('1500.00'),
    billing_period: 'month',
  });

function evidence(outcome: 'conclusive_paid' | 'indeterminate' | 'refused') {
  return {
    verify: jest.fn().mockResolvedValue(outcome),
    expectedMerchantRef: () => 'merchant-1',
  };
}

describe('FR-006 activation from approved terms and conclusive evidence only', () => {
  it('an approved no-charge agreement activates terms with an audit fact', async () => {
    const offer = offerRow();
    const db = makeOfferDb([offer]);
    const svc = new SubscriptionActivationService(
      db.prisma,
      new UnconfiguredCollectionEvidence(),
    );
    const terms = await svc.activate(TENANT_A, AUTHOR, presented(offer), NOW);
    expect(terms).toMatchObject({
      state: 'active',
      offer_id: offer.id,
      offer_version: 1,
    });
    expect(db.audits[0]).toMatchObject({
      action: 'SAAS_ACTIVATE',
      tenant_id: TENANT_A,
    });
    // OWNER_DECISIONS_2026-10-07.md:2541 (J-G1) governs (CTO decision,
    // 2026-11-28): "No tenant_subscription row exists until
    // BP-SAAS-ACTIVATE-001 creates it with the end date". This assertion
    // replaces the earlier `subscriptionWrites` not-called one.
    expect(db.subscriptions).toEqual([
      expect.objectContaining({
        tenant_id: TENANT_A,
        status: 'active',
        current_period_start: NOW,
        current_period_end: offer.entitlement_ends_at,
      }),
    ]);
    expect(terms.subscription).toEqual({
      id: db.subscriptions[0].id,
      status: 'active',
      current_period_end: offer.entitlement_ends_at,
    });
  });

  it('a charged offer without evidence is refused and writes nothing', async () => {
    const offer = charged();
    const db = makeOfferDb([offer]);
    const svc = new SubscriptionActivationService(
      db.prisma,
      evidence('conclusive_paid'),
    );
    await expect(
      svc.activate(TENANT_A, AUTHOR, presented(offer), NOW),
    ).rejects.toMatchObject({
      code: ErrorCode.ACTIVATION_EVIDENCE_REQUIRED,
    });
    expect(db.terms).toHaveLength(0);
  });

  it('an invoice or provider acceptance that is not conclusive leaves terms pending, not active', async () => {
    const offer = charged();
    const db = makeOfferDb([offer]);
    const svc = new SubscriptionActivationService(
      db.prisma,
      new UnconfiguredCollectionEvidence(),
    );
    const terms = await svc.activate(
      TENANT_A,
      AUTHOR,
      { ...presented(offer), evidence_ref: 'invoice-77' },
      NOW,
    );
    expect(terms.state).toBe('pending_evidence');
    expect(terms.activated_at).toBeNull();
  });

  it('refused collection evidence activates nothing', async () => {
    const offer = charged();
    const db = makeOfferDb([offer]);
    const svc = new SubscriptionActivationService(
      db.prisma,
      evidence('refused'),
    );
    await expect(
      svc.activate(
        TENANT_A,
        AUTHOR,
        { ...presented(offer), evidence_ref: 'pay-1' },
        NOW,
      ),
    ).rejects.toMatchObject({ code: ErrorCode.ACTIVATION_EVIDENCE_REQUIRED });
    expect(db.terms).toHaveLength(0);
  });

  it('conclusive collection evidence for a charged offer activates the terms', async () => {
    const offer = charged();
    const db = makeOfferDb([offer]);
    const port = evidence('conclusive_paid');
    const svc = new SubscriptionActivationService(db.prisma, port);
    const terms = await svc.activate(
      TENANT_A,
      AUTHOR,
      { ...presented(offer), evidence_ref: 'pay-1' },
      NOW,
    );
    expect(terms.state).toBe('active');
    expect(port.verify).toHaveBeenCalledWith({
      tenantId: TENANT_A,
      evidenceRef: 'pay-1',
      amount: '1500',
      currency: 'KES',
    });
  });

  it('a second activation while terms are active is refused', async () => {
    const offer = offerRow();
    const db = makeOfferDb([offer]);
    const svc = new SubscriptionActivationService(
      db.prisma,
      new UnconfiguredCollectionEvidence(),
    );
    await svc.activate(TENANT_A, AUTHOR, presented(offer, 'a-1'), NOW);
    await expect(
      svc.activate(TENANT_A, AUTHOR, presented(offer, 'a-2'), NOW),
    ).rejects.toMatchObject({
      code: ErrorCode.SAAS_TERMS_ALREADY_ACTIVE,
    });
  });
});

describe('BP-SAAS-ACTIVATE-001 FR-006 activation needs approved terms and conclusive collection', () => {
  it('BP-SAAS-ACTIVATE-001 FR-006: a charged offer stays pending on non-conclusive evidence and activates only on conclusive collection', async () => {
    const offer = charged();
    const pendingDb = makeOfferDb([offer]);
    const pending = await new SubscriptionActivationService(
      pendingDb.prisma,
      new UnconfiguredCollectionEvidence(),
    ).activate(
      TENANT_A,
      AUTHOR,
      { ...presented(offer), evidence_ref: 'invoice-77' },
      NOW,
    );
    expect(pending.state).toBe('pending_evidence');
    expect(pending.activated_at).toBeNull();

    const refusedDb = makeOfferDb([offer]);
    await expect(
      new SubscriptionActivationService(
        refusedDb.prisma,
        evidence('refused'),
      ).activate(
        TENANT_A,
        AUTHOR,
        { ...presented(offer), evidence_ref: 'pay-1' },
        NOW,
      ),
    ).rejects.toMatchObject({ code: ErrorCode.ACTIVATION_EVIDENCE_REQUIRED });
    expect(refusedDb.terms).toHaveLength(0);

    const paidDb = makeOfferDb([offer]);
    const active = await new SubscriptionActivationService(
      paidDb.prisma,
      evidence('conclusive_paid'),
    ).activate(
      TENANT_A,
      AUTHOR,
      { ...presented(offer), evidence_ref: 'pay-1' },
      NOW,
    );
    expect(active.state).toBe('active');
    expect(paidDb.audits[0]).toMatchObject({
      action: 'SAAS_ACTIVATE',
      tenant_id: TENANT_A,
    });
  });
});
