import priceList from '../../data/price-list-v1.json';
import { findUnsupportedClaims, type ClaimMatch } from '../../lib/public-claims';

/** Server/build-time port only. Never bind this from a request or browser flag. */
export type PublicClaimsCheck = (copy: string) => readonly ClaimMatch[];

function money(currency: string, amount: string): string {
  return new Intl.NumberFormat('en', {
    style: 'currency', currency, currencyDisplay: 'code',
    minimumFractionDigits: currency === 'KES' ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(Number(amount)).replace(/\s/g, ' ');
}

/** All publishable copy is derived here, then checked as one indivisible offer. */
export function pricingContent() {
  return {
    version: `Price list version ${priceList.version}`,
    basis: `Billed per ${priceList.quantityBasis.replace('-', ' ')}; ${priceList.paymentTiming}.`,
    regions: priceList.regions.map((region) => ({
      id: region.id,
      label: region.label,
      price: `${money(region.currency, region.perStudent)} per active student per ${region.period}`,
      minimum: `Minimum ${money(region.currency, region.minimum)} per ${region.period}`,
    })),
    terms: [
      ...(priceList.moduleCoverage === 'all' ? ['All modules included.'] : []),
      ...(priceList.setupFee === 'none' ? ['No setup fee.'] : []),
      ...(priceList.sms.charging === 'at-cost' ? ['SMS at cost.'] : []),
      `${priceList.trial.days}-day free trial.`,
      ...(!priceList.trial.paymentDetailsRequired ? ['No payment details required.'] : []),
      ...(priceList.tax.rate === null ? ['Tax rate not specified.'] : []),
    ],
  };
}

export type PricingContent = ReturnType<typeof pricingContent>;

export function publicPricingContent(
  check: PublicClaimsCheck = findUnsupportedClaims,
): PricingContent | null {
  const content = pricingContent();
  const copy = [content.version, content.basis,
    ...content.regions.flatMap((region) => [region.label, region.price, region.minimum]),
    ...content.terms].join('\n');
  // INV-TRUTH-028: even one unsupported claim withholds the entire offer.
  // Today's rule cannot evidence price/trial claims; no launch flag bypasses it.
  try {
    return check(copy).length === 0 ? content : null;
  } catch {
    return null;
  }
}
