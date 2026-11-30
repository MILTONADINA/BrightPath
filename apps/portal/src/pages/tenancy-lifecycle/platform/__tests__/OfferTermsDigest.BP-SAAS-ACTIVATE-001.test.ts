/**
 * BP-SAAS-ACTIVATE-001 (feature 36 FR-006): the portal's terms digest mirrors
 * backend/src/tenancy-lifecycle/commercial-offer-terms.helper.ts
 * `offerTermsDigest`, which now binds the offer's explicit entitlement term
 * (`entitlement_ends_at`, OWNER_DECISIONS_2026-10-07.md:2541). The expected
 * values were computed by the backend helper over the same row.
 */
import { describe, expect, it } from 'vitest';
import { offerTermsDigest, type CommercialOffer } from '../platform-lifecycle-shared';

const row = (entitlement_ends_at: string | null): CommercialOffer => ({
  id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
  offer_key: 'pilot-agreement',
  version: 1,
  plan_code: 'pilot',
  eligible_tenant_id: '11111111-1111-4111-8111-111111111111',
  cohort: null,
  country_code: 'KE',
  currency: 'KES',
  price_amount: '0',
  billing_period: 'agreement',
  tax_code: 'EXEMPT',
  tax_rate: '0',
  entitlements: {},
  trial_days: null,
  trial_conversion: null,
  terms_ref: 'OWNER-COMMERCIAL-001#agreement-1',
  valid_from: '2026-11-01T00:00:00.000Z',
  valid_to: '2027-04-30T00:00:00.000Z',
  entitlement_ends_at,
  state: 'approved',
  authored_by: 'x',
  approved_by: 'y',
  approved_at: '2026-11-01T00:00:00.000Z',
});

describe('BP-SAAS-ACTIVATE-001 offer terms digest parity', () => {
  it('BP-SAAS-ACTIVATE-001 FR-006: binds the entitlement term exactly as the backend does', async () => {
    await expect(offerTermsDigest(row('2027-06-30T00:00:00.000Z'))).resolves.toBe(
      '91c99526a0b4f80c89f012342d8b1c398e24b03f0d412551cf605bd970c55247'
    );
  });

  it('BP-SAAS-ACTIVATE-001 FR-006: an offer without a term digests as the backend null term, never as a default date', async () => {
    await expect(offerTermsDigest(row(null))).resolves.toBe(
      'bd20f32f91732f1caa26d9e5119bd9e19168b3fadf01011983e4fc84de222a3b'
    );
  });
});
