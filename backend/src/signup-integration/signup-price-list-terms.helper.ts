import { Prisma } from '@prisma/client';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import type { ApprovedPriceReader } from '../platform-pricing/approved-price.reader';
import type { ApprovedPrices } from '../platform-pricing/price-list.types';
import type { SignupTrialTermsSource } from './signup-trial-terms.port';

/** The price list region of a country; a country it does not map has none. */
export function pricedRegion(prices: ApprovedPrices, country: string) {
  const { countries } = prices.region_map;
  if (!Object.hasOwn(countries, country)) return null;
  const region = countries[country];
  return Object.hasOwn(prices.price_list.prices, region) ? region : null;
}

/**
 * INV-AUTHZ-554: sign-up's trial terms are the approved versions of the platform
 * price list in force, read on the caller's connection. Only the reader's own
 * "no approved version" refusal means nothing is published; any other failure
 * propagates.
 */
export function priceListSignupTrialTerms(
  reader: Pick<ApprovedPriceReader, 'require'>,
): SignupTrialTermsSource {
  return {
    async read(connection, country) {
      let approved: ApprovedPrices;
      try {
        approved = await reader.require(connection);
      } catch (error) {
        if (
          error instanceof DomainException &&
          error.code === ErrorCode.OFFER_UNAVAILABLE
        )
          return null;
        throw error;
      }
      if (!pricedRegion(approved, country)) return null;
      const { trial_terms: terms, price_list: prices } = approved;
      const publications = await connection.$queryRaw<
        Array<{ id: string; recorded_at: Date }>
      >(Prisma.sql`SELECT id::text AS id, recorded_at
        FROM public.platform_pricing_publications
        WHERE kind = 'trial_terms' AND version_id = ${terms.id}::uuid`);
      if (publications.length !== 1) return null;
      return {
        terms_id: terms.id,
        version: terms.version,
        length_days: terms.terms.length_days,
        sms_allowance: terms.terms.sms_allowance,
        effective_at: new Date(terms.effective_at),
        publication_id: publications[0].id,
        recorded_at: publications[0].recorded_at,
        price_list_id: prices.id,
      };
    },
  };
}
