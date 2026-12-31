/**
 * Feature 36 FR-008 (BP-SAAS-CATALOG-001, BP-SAAS-CATALOG-AC-001): an offer is
 * one approved, versioned plan/price/currency/tax/eligibility record; stale,
 * wrong-country, wrong-currency, wrong-cohort, expired, unapproved or
 * manipulated offers never become subscription terms.
 */
import { Prisma } from '@prisma/client';
import { ErrorCode } from '../common/errors/error-codes';
import { CommercialOfferService } from './commercial-offer.service';
import {
  evaluateOfferAsTerms,
  offerTermsDigest,
} from './commercial-offer-terms.helper';
import {
  APPROVER,
  AUTHOR,
  NOW,
  TENANT_A,
  TENANT_B,
  makeOfferDb,
  offerRow,
} from './testing/offer-db.fixture';

function verdictFor(
  over: Parameters<typeof offerRow>[0],
  ctx: Partial<Parameters<typeof evaluateOfferAsTerms>[1]> = {},
) {
  const offer = offerRow(over);
  return evaluateOfferAsTerms(offer, {
    tenantId: TENANT_A,
    countryCode: 'KE',
    currency: 'KES',
    now: NOW,
    latestApprovedVersion: offer.version,
    presented: {
      offer_version: offer.version,
      terms_digest: offerTermsDigest(offer),
    },
    ...ctx,
  });
}

describe('FR-008 versioned offers become terms only when approved, current and unaltered', () => {
  it('BP-SAAS-CATALOG-001 FR-008: accepts the one approved, current, addressed and unaltered offer', () => {
    expect(verdictFor({})).toMatchObject({ ok: true });
  });

  it.each([
    ['unapproved', { state: 'draft' }, {}],
    [
      'expired',
      {
        valid_to: new Date('2026-11-01T00:00:00Z'),
        valid_from: new Date('2026-10-01T00:00:00Z'),
      },
      {},
    ],
    ['not_yet_valid', { valid_from: new Date('2026-12-01T00:00:00Z') }, {}],
    ['stale', {}, { latestApprovedVersion: 2 }],
    ['wrong_tenant', { eligible_tenant_id: TENANT_B }, {}],
    ['wrong_cohort', { cohort: 'pilot-cohort' }, {}],
    ['wrong_country', { country_code: 'UG' }, {}],
    ['wrong_currency', { currency: 'USD' }, {}],
    ['unpriced', { price_amount: null }, {}],
  ] as const)(
    'BP-SAAS-CATALOG-001 FR-008: refuses an offer that is %s',
    (reason, over, ctx) => {
      expect(verdictFor(over as any, ctx as any)).toEqual({
        ok: false,
        reason,
      });
    },
  );

  it('BP-SAAS-CATALOG-001 FR-008: refuses a manipulated offer whose presented digest differs from the stored terms', () => {
    const offer = offerRow();
    const tampered = offerTermsDigest(
      offerRow({ price_amount: new Prisma.Decimal('1') }),
    );
    expect(
      evaluateOfferAsTerms(offer, {
        tenantId: TENANT_A,
        countryCode: 'KE',
        currency: 'KES',
        now: NOW,
        latestApprovedVersion: 1,
        presented: { offer_version: 1, terms_digest: tampered },
      }),
    ).toEqual({ ok: false, reason: 'manipulated' });
  });

  it('BP-SAAS-CATALOG-001 FR-008: refuses a presented version that is not the latest approved one', () => {
    expect(
      verdictFor(
        {},
        { presented: { offer_version: 2, terms_digest: 'x'.repeat(64) } },
      ),
    ).toEqual({ ok: false, reason: 'stale' });
  });

  it('BP-SAAS-CATALOG-001 FR-008: drafts are versioned per key and approval requires a different operator', async () => {
    const db = makeOfferDb([offerRow()]);
    const svc = new CommercialOfferService(db.prisma);
    const draft = await svc.createDraft(AUTHOR, {
      offer_key: 'pilot-agreement',
      plan_code: 'pilot',
      eligible_tenant_id: TENANT_A,
      country_code: 'KE',
      currency: 'KES',
      price_amount: '0',
      billing_period: 'agreement',
      tax_code: 'EXEMPT',
      tax_rate: '0',
      entitlements: { attendance: true },
      terms_ref: 'OWNER-COMMERCIAL-001#agreement-2',
      valid_from: '2026-11-01T00:00:00Z',
      valid_to: '2027-04-30T00:00:00Z',
      intent_id: 'draft-2',
    });
    expect(draft).toMatchObject({
      version: 2,
      state: 'draft',
      authored_by: AUTHOR,
    });
    await expect(svc.approve(AUTHOR, draft.id, NOW)).rejects.toMatchObject({
      code: ErrorCode.OFFER_APPROVAL_CONFLICT,
    });
    const approved = await svc.approve(APPROVER, draft.id, NOW);
    expect(approved).toMatchObject({
      state: 'approved',
      approved_by: APPROVER,
    });
    await expect(svc.approve(APPROVER, draft.id, NOW)).resolves.toMatchObject({
      state: 'approved',
    });
    expect(db.controls).toEqual([
      expect.objectContaining({
        action: 'saas.catalog.offer_draft',
        resource_id: draft.id,
        actor_id: AUTHOR,
        details: {},
      }),
      expect.objectContaining({
        action: 'saas.catalog.offer_approve',
        resource_id: draft.id,
        actor_id: APPROVER,
        details: {},
      }),
    ]);
  });

  it('rolls back the approval when the control audit fails', async () => {
    const row = offerRow({
      state: 'draft',
      approved_by: null,
      approved_at: null,
    });
    const db = makeOfferDb([row]);
    db.tx.control_plane_audit_facts.create.mockRejectedValueOnce(
      new Error('audit refused'),
    );
    await expect(
      new CommercialOfferService(db.prisma).approve(APPROVER, row.id, NOW),
    ).rejects.toThrow('audit refused');
    expect(db.offers[0].state).toBe('draft');
  });

  it('BP-SAAS-CATALOG-001 FR-008: a draft with a trial length but no conversion term is refused', async () => {
    const svc = new CommercialOfferService(makeOfferDb().prisma);
    await expect(
      svc.createDraft(AUTHOR, {
        offer_key: 'k',
        plan_code: 'p',
        eligible_tenant_id: TENANT_A,
        country_code: 'KE',
        currency: 'KES',
        price_amount: '10',
        billing_period: 'month',
        tax_code: 'VAT',
        tax_rate: '0.16',
        entitlements: {},
        terms_ref: 'ref',
        trial_days: 14,
        valid_from: '2026-11-01T00:00:00Z',
        valid_to: '2027-04-30T00:00:00Z',
        intent_id: 'd',
      }),
    ).rejects.toMatchObject({ code: ErrorCode.VALIDATION_FIELD_INVALID });
  });

  it('BP-SAAS-CATALOG-001 FR-008: operator listing is bounded to 100 rows per page', async () => {
    const db = makeOfferDb();
    db.prisma.commercial_offers.findMany = jest.fn().mockResolvedValue([]);
    await new CommercialOfferService(db.prisma).listForOperator({ limit: 500 });
    expect(db.prisma.commercial_offers.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ take: 101 }),
    );
  });
});
