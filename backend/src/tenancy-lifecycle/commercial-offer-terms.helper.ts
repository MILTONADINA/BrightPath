import { createHash } from 'crypto';
import type { commercial_offers } from '@prisma/client';

export type CommercialOfferRow = commercial_offers;

export type OfferRefusal =
  | 'missing'
  | 'unapproved'
  | 'not_yet_valid'
  | 'expired'
  | 'stale'
  | 'wrong_tenant'
  | 'wrong_cohort'
  | 'wrong_country'
  | 'wrong_currency'
  | 'unpriced'
  | 'manipulated';

export type OfferVerdict =
  { ok: true; offer: CommercialOfferRow } | { ok: false; reason: OfferRefusal };

/**
 * Digest of every term a tenant is bound by. A presented digest that differs
 * from the stored one means the presented terms were altered (manipulated).
 */
export function offerTermsDigest(offer: CommercialOfferRow): string {
  const terms = [
    offer.id,
    offer.offer_key,
    offer.version,
    offer.plan_code,
    offer.eligible_tenant_id,
    offer.cohort,
    offer.country_code,
    offer.currency,
    offer.price_amount === null ? null : offer.price_amount.toString(),
    offer.billing_period,
    offer.tax_code,
    offer.tax_rate.toString(),
    offer.entitlements,
    offer.trial_days,
    offer.trial_conversion,
    offer.terms_ref,
    offer.valid_from.toISOString(),
    offer.valid_to.toISOString(),
    // BP-SAAS-ACTIVATE-001: the entitlement end the tenant is bound by.
    offer.entitlement_ends_at === null
      ? null
      : offer.entitlement_ends_at.toISOString(),
  ];
  return createHash('sha256').update(JSON.stringify(terms)).digest('hex');
}

/** Approved and inside its validity window at `now` (server clock only). */
export function isOfferLive(offer: CommercialOfferRow, now: Date): boolean {
  return (
    offer.state === 'approved' &&
    offer.valid_from.getTime() <= now.getTime() &&
    now.getTime() < offer.valid_to.getTime()
  );
}

/**
 * BP-SAAS-CATALOG-001 / FR-008: only one approved, current, unaltered offer
 * addressed to this tenant, in its country and currency, becomes terms. A
 * cohort-addressed offer is refused while no cohort source exists (an omitted
 * cohort is never a wildcard), and a null price is unavailable, never free.
 */
export function evaluateOfferAsTerms(
  offer: CommercialOfferRow | null,
  ctx: {
    tenantId: string;
    countryCode: string;
    currency: string;
    now: Date;
    latestApprovedVersion: number | null;
    presented: { offer_version: number; terms_digest: string };
  },
): OfferVerdict {
  if (!offer) return { ok: false, reason: 'missing' };
  if (offer.state !== 'approved') return { ok: false, reason: 'unapproved' };
  if (offer.valid_from.getTime() > ctx.now.getTime()) {
    return { ok: false, reason: 'not_yet_valid' };
  }
  if (ctx.now.getTime() >= offer.valid_to.getTime()) {
    return { ok: false, reason: 'expired' };
  }
  if (
    offer.version !== ctx.presented.offer_version ||
    offer.version !== ctx.latestApprovedVersion
  ) {
    return { ok: false, reason: 'stale' };
  }
  if (offer.eligible_tenant_id !== ctx.tenantId) {
    return { ok: false, reason: 'wrong_tenant' };
  }
  if (offer.cohort !== null) return { ok: false, reason: 'wrong_cohort' };
  if (offer.country_code !== ctx.countryCode) {
    return { ok: false, reason: 'wrong_country' };
  }
  if (offer.currency !== ctx.currency) {
    return { ok: false, reason: 'wrong_currency' };
  }
  if (offer.price_amount === null) return { ok: false, reason: 'unpriced' };
  if (offerTermsDigest(offer) !== ctx.presented.terms_digest) {
    return { ok: false, reason: 'manipulated' };
  }
  return { ok: true, offer };
}
