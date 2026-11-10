/**
 * FR-008 (BP-SAAS-CATALOG-001): an offer is one approved, versioned
 * plan/price/currency/tax/eligibility record. This evaluator decides whether a
 * stored offer may be presented to a tenant. It is pure: the caller supplies the
 * tenant scope and the clock, so stale, wrong-country, wrong-currency,
 * wrong-cohort, expired, unapproved and self-approved (manipulated) rows are all
 * refused the same way wherever they are read.
 */
export interface CommercialOfferRecord {
  id: string;
  plan_id: string;
  version: number;
  country_code: string;
  currency: string;
  price_minor: number;
  tax_code: string;
  cohort: string;
  author_id: string;
  approved_by: string | null;
  approved_at: Date | null;
  valid_from: Date;
  valid_to: Date;
}

export interface TenantOfferScope {
  country_code: string;
  currency: string;
  /**
   * The tenant's eligibility cohort. The tenants table carries no cohort
   * column, so this is null until one is modelled; a null cohort matches no
   * offer (fail closed).
   */
  cohort: string | null;
}

export type OfferRefusal =
  | 'UNAPPROVED'
  | 'SELF_APPROVED'
  | 'NOT_YET_VALID'
  | 'EXPIRED'
  | 'WRONG_COUNTRY'
  | 'WRONG_CURRENCY'
  | 'WRONG_COHORT';

/** Returns the first refusal reason, or null when the offer is eligible. */
export function offerRefusal(
  offer: CommercialOfferRecord,
  scope: TenantOfferScope,
  now: Date,
): OfferRefusal | null {
  if (!offer.approved_at || !offer.approved_by) return 'UNAPPROVED';
  if (offer.approved_by === offer.author_id) return 'SELF_APPROVED';
  if (now.getTime() < offer.valid_from.getTime()) return 'NOT_YET_VALID';
  if (now.getTime() >= offer.valid_to.getTime()) return 'EXPIRED';
  if (offer.country_code !== scope.country_code) return 'WRONG_COUNTRY';
  if (offer.currency !== scope.currency) return 'WRONG_CURRENCY';
  if (scope.cohort === null || offer.cohort !== scope.cohort) {
    return 'WRONG_COHORT';
  }
  return null;
}

export function isOfferEligible(
  offer: CommercialOfferRecord,
  scope: TenantOfferScope,
  now: Date,
): boolean {
  return offerRefusal(offer, scope, now) === null;
}
