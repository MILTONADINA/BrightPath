// Feature 48 (US-48.3 / FR-005, FR-006): restricted-fund allocation of settled
// money. Backend: backend/src/finance/restricted-fund-allocations.controller.ts.
//
// Money rules (INV-MONEY-002): amounts are exact decimal STRINGS in the UI and
// exact integer minor units as STRINGS on the wire. No value ever passes
// through a JS number, and amounts of different currencies are never combined.
// The settlements and funds to pick from are read from the server; the server
// decides the remaining amount again when the allocation is written.

import { backendApi } from './backendApi';
import type { AlumniMutationIdentity } from './alumni-onboarding';
import { LEDGER_MINOR_EXPONENT } from './financial/finance-adjustments/money';

/** Minor digits from the finance ledger's table; an unlisted currency has none. */
export function currencyMinorDigits(currency: string): number | null {
  return Object.prototype.hasOwnProperty.call(LEDGER_MINOR_EXPONENT, currency)
    ? LEDGER_MINOR_EXPONENT[currency]
    : null;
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

// The shared transport asks for the second factor and sends the same request
// once more with the same key (INV-AUTHZ-610); nothing here repeats it.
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

/** One row of GET /finance/fund-allocations/settlements (feature 48 SL-1). */
export interface AllocatableSettlement {
  settlement_id: string;
  contribution_family_id: string;
  receipt_number: string;
  payment_date: string;
  currency: string;
  /** Minor units; null when the settlement is blocked. */
  settled_minor: string | null;
  remaining_minor: string | null;
  blocked: string | null;
}

export async function listAllocatableSettlements(organizationId: string, after?: string) {
  const { data } = await backendApi.get<{ data: AllocatableSettlement[]; next_cursor: string | null }>(
    '/finance/fund-allocations/settlements',
    { params: { organization_id: organizationId, limit: 100, ...(after ? { after } : {}) } },
  );
  return data;
}

export interface RestrictedFund {
  name: string;
  created_by: string;
  id: string;
  purpose_ref: string;
  currency: string;
  status: string;
  version: number;
}

export async function allocationHistory(school: string, fundId: string, after?: string) {
  const { data } = await backendApi.get<{
    allocations: { data: RestrictedFundAllocation[]; next_cursor: string | null };
  }>(`/finance/restricted-funds/${encodeURIComponent(fundId)}`, {
    params: { organization_id: school, history: 'allocations', limit: 25, ...(after && { after }) },
  });
  if (!data.allocations) throw new Error('Allocation history unavailable');
  return data.allocations;
}

const MAX_FUND_PAGES = 10;

/** Every approved fund of the school; more than the page bound is a failed read, not a short list. */
export async function listActiveRestrictedFunds(organizationId: string): Promise<RestrictedFund[]> {
  const funds: RestrictedFund[] = [];
  let after: string | null = null;
  for (let page = 0; page < MAX_FUND_PAGES; page += 1) {
    const { data }: { data: { data: RestrictedFund[]; next_cursor: string | null } } = await backendApi.get(
      '/finance/restricted-funds',
      { params: { organization_id: organizationId, limit: 100, ...(after ? { after } : {}) } },
    );
    funds.push(...data.data.filter((fund) => fund.status === 'ACTIVE'));
    after = data.next_cursor;
    if (!after) return funds;
  }
  throw new Error('Too many restricted funds to list');
}

export type FundAct =
  | { kind: 'draft'; name: string; purpose_ref: string; currency: string }
  | { kind: 'approve' | 'close'; fund: RestrictedFund };

export async function listFunds(organization_id: string, after?: string) {
  const { data } = await backendApi.get<{ data: RestrictedFund[]; next_cursor: string | null }>(
    '/finance/restricted-funds', { params: { organization_id, limit: 25, ...(after && { after }) } },
  );
  return data;
}

export function saveFund(organization_id: string, act: FundAct, identity: AlumniMutationIdentity) {
  const suffix = act.kind === 'draft' ? '' : `/${encodeURIComponent(act.fund.id)}/${act.kind}`;
  const body = act.kind === 'draft'
    ? { organization_id, intent_id: identity.intentId, name: act.name, purpose_ref: act.purpose_ref, currency: act.currency }
    : { organization_id, expected_version: act.fund.version };
  return backendApi.post(`/finance/restricted-funds${suffix}`, body, {
    headers: { 'Idempotency-Key': identity.idempotencyKey },
  });
}
