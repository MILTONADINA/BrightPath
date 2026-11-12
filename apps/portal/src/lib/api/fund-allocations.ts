// Feature 48 (US-48.3 / FR-005, FR-006): restricted-fund allocation of settled
// money. Backend: backend/src/finance/restricted-fund-allocations.controller.ts.
//
// Money rules (INV-MONEY-002): amounts are exact decimal STRINGS in the UI and
// exact integer minor units as STRINGS on the wire. No value ever passes
// through a JS number, and amounts of different currencies are never combined.
// There is no read route for funds, settlements or headroom in this release;
// callers supply what they already hold and the server decides headroom.

import { backendApi } from './backendApi';
import type { AlumniMutationIdentity } from './alumni-onboarding';

/** ISO 4217 minor-unit digits, from the platform's CLDR currency data. */
export function currencyMinorDigits(currency: string): number | null {
  if (!/^[A-Z]{3}$/.test(currency)) return null;
  try {
    const digits = new Intl.NumberFormat('en', { style: 'currency', currency }).resolvedOptions()
      .maximumFractionDigits;
    return typeof digits === 'number' && digits >= 0 && digits <= 4 ? digits : null;
  } catch {
    return null;
  }
}

const MAX_MINOR_DIGITS = 16; // DTO: ^-?[1-9][0-9]{0,15}$

/**
 * Exact decimal text ("4000.5", "4,000.50" refused) to signed minor units text.
 * Returns null for anything that is not exact in the currency's minor unit.
 */
export function decimalToMinorUnits(
  value: string,
  currency: string,
  options: { allowNegative?: boolean } = {},
): string | null {
  const digits = currencyMinorDigits(currency);
  if (digits === null) return null;
  const text = value.trim();
  const pattern = options.allowNegative ? /^(-?)(\d+)(?:\.(\d+))?$/ : /^()(\d+)(?:\.(\d+))?$/;
  const match = pattern.exec(text);
  if (!match) return null;
  const [, sign, whole, fraction = ''] = match;
  if (fraction.length > digits) return null;
  const minor = (whole + fraction.padEnd(digits, '0')).replace(/^0+/, '');
  if (minor === '' || minor.length > MAX_MINOR_DIGITS) return null;
  return `${sign}${minor}`;
}

/** Signed minor units text to exact decimal text in the currency's unit. */
export function minorUnitsToDecimal(minor: string, currency: string): string | null {
  const digits = currencyMinorDigits(currency);
  const match = /^(-?)(\d+)$/.exec(minor);
  if (digits === null || !match) return null;
  const [, sign, body] = match;
  if (digits === 0) return `${sign}${body.replace(/^0+(?=\d)/, '')}`;
  const padded = body.padStart(digits + 1, '0');
  const whole = padded.slice(0, -digits).replace(/^0+(?=\d)/, '');
  return `${sign}${whole}.${padded.slice(-digits)}`;
}

/** Display form: exact decimal plus the currency code, always shown. */
export function formatAllocationMoney(minor: string, currency: string): string {
  const decimal = minorUnitsToDecimal(minor, currency);
  return decimal === null ? `Amount unavailable (${currency})` : `${decimal} ${currency}`;
}

export interface RestrictedFundAllocationInput {
  organizationId: string;
  settlementId: string;
  contributionFamilyId: string;
  fundId: string;
  /** Fund version the approver saw; a stale one is denied by the server. */
  fundVersion: string;
  purposeRef: string;
  currency: string;
  amountMinor: string;
}

/** Projection returned by both allocation and correction (restricted-fund-allocation.helper.ts). */
export interface RestrictedFundAllocation {
  id: string;
  fund_id: string;
  corrects_id: string | null;
  currency: string;
  amount_minor: string;
  created_at: string;
}

export async function allocateRestrictedFund(
  input: RestrictedFundAllocationInput,
  identity: AlumniMutationIdentity,
): Promise<RestrictedFundAllocation> {
  const { data } = await backendApi.post<RestrictedFundAllocation>(
    '/finance/fund-allocations',
    {
      intent_id: identity.intentId,
      organization_id: input.organizationId,
      settlement_id: input.settlementId,
      contribution_family_id: input.contributionFamilyId,
      fund_id: input.fundId,
      fund_version: input.fundVersion,
      purpose_ref: input.purposeRef,
      currency: input.currency,
      amount_minor: input.amountMinor,
    },
    { headers: { 'Idempotency-Key': identity.idempotencyKey } },
  );
  return data;
}

export interface RestrictedFundCorrectionInput {
  organizationId: string;
  allocationId: string;
  /** Signed, non-zero minor units. */
  deltaMinor: string;
  reason: string;
}

export async function correctRestrictedFundAllocation(
  input: RestrictedFundCorrectionInput,
  identity: AlumniMutationIdentity,
): Promise<RestrictedFundAllocation> {
  const { data } = await backendApi.post<RestrictedFundAllocation>(
    `/finance/fund-allocations/${encodeURIComponent(input.allocationId)}/corrections`,
    {
      intent_id: identity.intentId,
      organization_id: input.organizationId,
      delta_minor: input.deltaMinor,
      reason: input.reason,
    },
    { headers: { 'Idempotency-Key': identity.idempotencyKey } },
  );
  return data;
}
