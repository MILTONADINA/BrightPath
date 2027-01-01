/**
 * Client-side mirror of TenancyLifecycleCreateOfferDto for UX only (feature 36
 * FR-008). The backend is authoritative and re-validates every field.
 */
import { localInputToIso } from '../lifecycle-screen-shared';
import { UUID_PATTERN } from './platform-lifecycle-shared';

export const BILLING_PERIODS = ['agreement', 'month', 'year'] as const;

export interface OfferFormValues {
  offer_key: string;
  plan_code: string;
  eligible_tenant_id: string;
  country_code: string;
  currency: string;
  price_amount: string;
  billing_period: (typeof BILLING_PERIODS)[number];
  tax_code: string;
  tax_rate: string;
  entitlements: string;
  trial_days: string;
  terms_ref: string;
  valid_from: string;
  valid_to: string;
}

export function emptyOfferForm(tenantId = ''): OfferFormValues {
  return {
    offer_key: '',
    plan_code: '',
    eligible_tenant_id: tenantId,
    country_code: '',
    currency: '',
    price_amount: '',
    billing_period: 'month',
    tax_code: '',
    tax_rate: '',
    entitlements: '{}',
    trial_days: '',
    terms_ref: '',
    valid_from: '',
    valid_to: '',
  };
}

export type OfferFormErrors = Partial<Record<keyof OfferFormValues, string>>;

function parseEntitlements(raw: string): Record<string, unknown> | null {
  try {
    const value: unknown = JSON.parse(raw);
    return typeof value === 'object' && value !== null && !Array.isArray(value)
      ? (value as Record<string, unknown>)
      : null;
  } catch {
    return null;
  }
}

export function validateOfferForm(v: OfferFormValues): OfferFormErrors {
  const e: OfferFormErrors = {};
  if (!/^[a-z0-9][a-z0-9-]{1,62}$/.test(v.offer_key)) e.offer_key = 'Lowercase letters, digits and dashes (2 to 63).';
  if (v.plan_code.trim().length < 1 || v.plan_code.trim().length > 100) e.plan_code = 'Choose a published plan.';
  if (!UUID_PATTERN.test(v.eligible_tenant_id)) e.eligible_tenant_id = 'Enter the one eligible tenant id (a UUID).';
  if (!/^[A-Z]{2}$/.test(v.country_code)) e.country_code = 'Two capital letters, for example KE.';
  if (!/^[A-Z]{3}$/.test(v.currency)) e.currency = 'Three capital letters, for example KES.';
  if (!/^\d{1,12}(\.\d{1,2})?$/.test(v.price_amount)) e.price_amount = 'An exact amount with at most 2 decimals.';
  if (v.tax_code.trim().length < 1 || v.tax_code.trim().length > 50) e.tax_code = 'Enter the tax code.';
  if (!/^\d(\.\d{1,4})?$/.test(v.tax_rate)) e.tax_rate = 'A decimal rate, for example 0.16.';
  if (parseEntitlements(v.entitlements) === null) e.entitlements = 'A JSON object of operation entitlements.';
  if (v.trial_days !== '' && !(/^\d+$/.test(v.trial_days) && Number(v.trial_days) >= 1 && Number(v.trial_days) <= 366)) {
    e.trial_days = 'Leave empty for no trial, or 1 to 366 days.';
  }
  if (v.terms_ref.trim().length < 3 || v.terms_ref.trim().length > 200) e.terms_ref = 'The written-terms record this offer cites.';
  const from = localInputToIso(v.valid_from);
  const to = localInputToIso(v.valid_to);
  if (from === null) e.valid_from = 'Enter a start date and time.';
  if (to === null) e.valid_to = 'Enter an end date and time.';
  if (from !== null && to !== null && new Date(to).getTime() <= new Date(from).getTime()) {
    e.valid_to = 'The end must be after the start.';
  }
  return e;
}

/** Wire body (without intent_id). Trial days and conversion travel together. */
export function offerBody(v: OfferFormValues): Record<string, unknown> {
  const body: Record<string, unknown> = {
    offer_key: v.offer_key,
    plan_code: v.plan_code.trim(),
    eligible_tenant_id: v.eligible_tenant_id,
    country_code: v.country_code,
    currency: v.currency,
    price_amount: v.price_amount,
    billing_period: v.billing_period,
    tax_code: v.tax_code.trim(),
    tax_rate: v.tax_rate,
    entitlements: parseEntitlements(v.entitlements) ?? {},
    terms_ref: v.terms_ref.trim(),
    valid_from: localInputToIso(v.valid_from),
    valid_to: localInputToIso(v.valid_to),
  };
  if (v.trial_days !== '') {
    body.trial_days = Number(v.trial_days);
    body.trial_conversion = 'none';
  }
  return body;
}
