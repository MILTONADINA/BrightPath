import {
  CommercialOfferRow,
  evaluateOfferAsTerms,
  offerTermsDigest,
} from './commercial-offer-terms.helper';
import { mixesCurrencies, type CatalogueReader } from './offer-currency.helper';
import { activationEntitlementEnd } from './subscription-entitlement.helper';

/**
 * J111: the offers activation would accept unaltered, by its own rules. `rows`
 * are the tenant's approved versions, newest first within each key, so
 * "superseded" is decided against the same rows activation reads. Every offer
 * list shows these and no other.
 */
export async function acceptableOffers(
  db: CatalogueReader,
  rows: CommercialOfferRow[],
  tenant: { id: string; country_code: string; currency: string },
  now: Date,
  /** What the act needs beyond the shared rule; activation's by default. */
  keep: (offer: CommercialOfferRow, now: Date) => boolean = (offer, at) =>
    activationEntitlementEnd(offer, at).ok,
): Promise<CommercialOfferRow[]> {
  const accepted: CommercialOfferRow[] = [];
  for (const [index, offer] of rows.entries()) {
    if (index > 0 && rows[index - 1].offer_key === offer.offer_key) continue;
    const verdict = evaluateOfferAsTerms(offer, {
      tenantId: tenant.id,
      countryCode: tenant.country_code,
      currency: tenant.currency,
      now,
      latestApprovedVersion: offer.version,
      presented: {
        offer_version: offer.version,
        terms_digest: offerTermsDigest(offer),
      },
    });
    if (
      verdict.ok &&
      keep(offer, now) &&
      !(await mixesCurrencies(db, offer))
    )
      accepted.push(offer);
  }
  return accepted;
}
