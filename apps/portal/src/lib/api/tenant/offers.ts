/**
 * Tenant API - approved commercial offers (feature 36 FR-009, FR-011, FR-012).
 *
 * Read-only. The backend (GET /entitlements/offers) derives the tenant from
 * the verified session and returns only live, approved offers addressed to
 * that tenant, or `{ status: "unavailable" }`. The portal never invents a
 * free, default or trial plan: anything that is not a well-formed
 * "available" answer with at least one offer reads as unavailable.
 *
 * There is deliberately no activation, subscribe or trial-start call here;
 * activation happens only server-side from approved terms (BP-SAAS-ACTIVATE-001).
 */

import { backendApi } from '../backendApi';

/** One approved, versioned offer exactly as the backend serialises it. */
export interface TenantApprovedOffer {
  id: string;
  offer_key: string;
  version: number;
  plan_code: string;
  country_code: string;
  currency: string;
  /** Exact decimal string (Prisma Decimal); never parsed to a float. */
  price_amount: string | null;
  billing_period: string;
  tax_code: string;
  /** Exact decimal rate string, e.g. "0.1600". */
  tax_rate: string;
  entitlements: Record<string, unknown>;
  /** Present only when the approved terms include a trial. */
  trial_days: number | null;
  trial_conversion: string | null;
  terms_ref: string;
  valid_from: string;
  valid_to: string;
}

export interface TenantOfferEntry {
  offer: TenantApprovedOffer;
  terms_digest: string;
}

export type TenantOffersResult =
  | { kind: 'offers'; offers: TenantOfferEntry[] }
  | { kind: 'unavailable' };

const UNAVAILABLE: TenantOffersResult = { kind: 'unavailable' };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function asString(value: unknown): string | null {
  return typeof value === 'string' && value.trim() !== '' ? value : null;
}

function asDecimalString(value: unknown): string | null {
  if (typeof value === 'string' && /^\d{1,12}(\.\d{1,4})?$/.test(value)) return value;
  return null;
}

/** Parse one entry; a malformed entry is dropped, never repaired or defaulted. */
export function parseTenantOfferEntry(raw: unknown): TenantOfferEntry | null {
  if (!isRecord(raw) || !isRecord(raw.offer)) return null;
  const o = raw.offer;
  const terms_digest = asString(raw.terms_digest);
  const id = asString(o.id);
  const offer_key = asString(o.offer_key);
  const plan_code = asString(o.plan_code);
  const country_code = asString(o.country_code);
  const currency = asString(o.currency);
  const billing_period = asString(o.billing_period);
  const tax_code = asString(o.tax_code);
  const tax_rate = asDecimalString(o.tax_rate);
  const terms_ref = asString(o.terms_ref);
  const valid_from = asString(o.valid_from);
  const valid_to = asString(o.valid_to);
  const price_amount = asDecimalString(o.price_amount);
  if (
    !terms_digest || !id || !offer_key || !plan_code || !country_code || !currency ||
    !billing_period || !tax_code || !tax_rate || !terms_ref || !valid_from || !valid_to ||
    typeof o.version !== 'number' || !Number.isInteger(o.version) ||
    // The backend only serves offers with a price; a priceless row is not terms.
    price_amount === null
  ) {
    return null;
  }
  const trialDays =
    typeof o.trial_days === 'number' && Number.isInteger(o.trial_days) && o.trial_days > 0
      ? o.trial_days
      : null;
  return {
    terms_digest,
    offer: {
      id,
      offer_key,
      version: o.version,
      plan_code,
      country_code,
      currency,
      price_amount,
      billing_period,
      tax_code,
      tax_rate,
      entitlements: isRecord(o.entitlements) ? o.entitlements : {},
      trial_days: trialDays,
      trial_conversion: trialDays === null ? null : asString(o.trial_conversion),
      terms_ref,
      valid_from,
      valid_to,
    },
  };
}

/** Map the raw wire answer to the typed result; fail closed to "unavailable". */
export function parseTenantOffersResponse(raw: unknown): TenantOffersResult {
  if (!isRecord(raw) || raw.status !== 'available' || !Array.isArray(raw.offers)) {
    return UNAVAILABLE;
  }
  const offers = raw.offers
    .slice(0, 100)
    .map(parseTenantOfferEntry)
    .filter((entry): entry is TenantOfferEntry => entry !== null);
  return offers.length > 0 ? { kind: 'offers', offers } : UNAVAILABLE;
}

/** GET /entitlements/offers for the caller's own (server-derived) tenant. */
export async function fetchTenantOffers(): Promise<TenantOffersResult> {
  const { data } = await backendApi.get<unknown>('/entitlements/offers');
  return parseTenantOffersResponse(data);
}
