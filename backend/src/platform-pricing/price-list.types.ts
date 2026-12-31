import type {
  PricingKind,
  PricingVersion,
  PublicPrices,
} from './platform-pricing.types';

/** Money and counts stay decimal strings from the database to the wire. */
export interface PriceListVersionView {
  id: string;
  kind: PricingKind;
  state: 'draft' | 'approved' | 'superseded' | 'unapproved';
  effective_at: string;
  payload: object;
  drafted_by: string | null;
  drafted_at: string;
  approved_by: string | null;
  approved_at: string | null;
  version_id: string | null;
}

export interface PriceListPage {
  pagination: 'LIVE_KEYSET';
  items: PriceListVersionView[];
  next_cursor: string | null;
}

/** FR-033: every part approved and in force; there is no partial answer. */
export interface ApprovedPrices {
  price_list: NonNullable<PublicPrices['price_list']>;
  region_map: NonNullable<PublicPrices['region_map']>;
  trial_terms: NonNullable<PublicPrices['trial_terms']>;
}

export type PriceListInForce =
  | ({ status: 'available' } & ApprovedPrices)
  | {
      status: 'unavailable';
      price_list: PricingVersion | null;
      region_map: PricingVersion | null;
      trial_terms: PricingVersion | null;
    };

export interface SchoolOfferView {
  offer_id: string;
  offer_key: string;
  version: number;
  state: string;
  tenant_id: string;
  school_id: string;
  country_code: string;
  currency: string;
  price_amount: string;
  amount_minor: string;
  billing_period: string;
  active_students: string;
  price_list_version_id: string;
  region_map_version_id: string;
  trial_terms_version_id: string;
}
