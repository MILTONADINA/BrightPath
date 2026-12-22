/** Candidate contracts only; no HTTP DTO or release admission is created. */
export type PricingKind = 'price_list' | 'region_map' | 'trial_terms';
export type PricingRegion = 'KENYA' | 'AFRICA' | 'WORLD';
export interface RegionPrice {
  currency: 'KES' | 'USD';
  period: 'term' | 'month';
  unit_minor: string;
  minimum_minor: string;
  prepaid: true;
  all_modules: true;
  setup_fee_minor: '0';
  sms_pricing: 'at_cost';
}
export interface PricingVersion {
  id: string;
  version: number;
  effective_at: string;
  tax: null;
}
export interface PublicPrices {
  price_list:
    (PricingVersion & { prices: Record<PricingRegion, RegionPrice> }) | null;
  region_map:
    (PricingVersion & { countries: Record<string, PricingRegion> }) | null;
  trial_terms:
    | (PricingVersion & {
        terms: { length_days: number; sms_allowance: number };
      })
    | null;
}
export interface PricingQuote extends RegionPrice {
  country: string;
  active_students: string;
  region: PricingRegion;
  period_starts_at: string;
  subtotal_minor: string;
  amount_minor: string;
  minimum_applied: boolean;
  tax: null;
  price_list_version_id: string;
  region_map_version_id: string;
  trial_terms_version_id: string;
}
export interface AcceptedQuote {
  id: string;
  tenant_id: string;
  school_id: string;
  period_starts_at: string;
  period_ends_at: string;
  accepted_by: string;
  accepted_at: string;
  quote: PricingQuote;
}
export interface PublishedVersion {
  id: string;
  version: number;
  effective_at: string;
}
