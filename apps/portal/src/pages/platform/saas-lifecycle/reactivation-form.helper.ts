/**
 * Feature 93 reactivation form rules (UX only; the backend DTO is authoritative).
 */
import { isExactDecimalString, wallTimeToIsoWithOffset, type ReactivationRequest } from '@/lib/api/saas-lifecycle';

export interface ReactivationFormValues {
  new_terms_ref: string;
  starts_at: string;
  ends_at: string;
  plan_version_id: string;
  price_version_id: string;
  currency: string;
  amount: string;
}

export const EMPTY_REACTIVATION_FORM: ReactivationFormValues = {
  new_terms_ref: '',
  starts_at: '',
  ends_at: '',
  plan_version_id: '',
  price_version_id: '',
  currency: '',
  amount: '',
};

/** Same bound as the backend DTO (EXACT_DECIMAL in saas-lifecycle.dto.ts). */
const AMOUNT = /^\d{1,14}(\.\d{1,6})?$/;

export type ReactivationFormErrors = Partial<Record<keyof ReactivationFormValues, string>>;

/** Client-side UX validation only; the backend DTO and service are authoritative. */
export function buildReactivationRequest(
  values: ReactivationFormValues,
  baseVersion: number,
  timeZone: string,
): { request?: ReactivationRequest; errors: ReactivationFormErrors } {
  let errors: ReactivationFormErrors = {};
  const required: (keyof ReactivationFormValues)[] = ['new_terms_ref', 'plan_version_id', 'price_version_id'];
  for (const field of required) {
    if (!values[field].trim()) errors = { ...errors, [field]: 'Required.' };
    else if (values[field].length > 128)
      errors = { ...errors, [field]: 'Use 128 characters or fewer.' };
  }
  const startsAt = wallTimeToIsoWithOffset(values.starts_at, timeZone);
  const endsAt = wallTimeToIsoWithOffset(values.ends_at, timeZone);
  if (!startsAt) errors.starts_at = 'Choose the start of the new term.';
  if (!endsAt) errors.ends_at = 'Choose the end of the new term.';
  if (startsAt && endsAt && new Date(endsAt).getTime() <= new Date(startsAt).getTime())
    errors.ends_at = 'The end must be after the start.';
  if (!/^[A-Z]{3}$/.test(values.currency)) errors.currency = 'Use a three-letter ISO 4217 code, for example KES.';
  if (!AMOUNT.test(values.amount) || !isExactDecimalString(values.amount))
    errors.amount = 'Enter an exact amount, for example 1500.00.';
  if (Object.keys(errors).length > 0 || !startsAt || !endsAt) return { errors };
  return {
    errors,
    request: {
      base_version: baseVersion,
      new_terms_ref: values.new_terms_ref.trim(),
      starts_at: startsAt,
      ends_at: endsAt,
      plan_version_id: values.plan_version_id.trim(),
      price_version_id: values.price_version_id.trim(),
      currency: values.currency,
      amount: values.amount,
    },
  };
}
