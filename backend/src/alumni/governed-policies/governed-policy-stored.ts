/**
 * The stored shape of a governed policy receipt (feature 14 FR-008). Money is
 * in typed columns, never in the payload, and the instant a query reads is a
 * column. Every other value is one of the declared payload keys.
 */
import type { Prisma } from '@prisma/client';
import type { Receipt } from './governed-policy-helper';

export const POLICY_PAYLOAD_KEYS = [
  'audience',
  'budgetReference',
  'channel',
  'effectiveFrom',
  'effectiveUntil',
  'endMinute',
  'eventId',
  'expiresAt',
  'minCohort',
  'mode',
  'participantId',
  'proposalId',
  'purpose',
  'requestId',
  'startMinute',
  'timezone',
] as const;

const DECLARED: ReadonlySet<string> = new Set(POLICY_PAYLOAD_KEYS);

/** The columns one receipt writes from its values; null for an unknown value. */
export function storedReceiptColumns(values: Prisma.InputJsonObject) {
  const { amountMinor, currency, ...payload } = values;
  if (Object.keys(payload).some((key) => !DECLARED.has(key))) return null;
  const from = payload.effectiveFrom;
  return {
    payload,
    amount_minor: typeof amountMinor === 'string' ? BigInt(amountMinor) : null,
    currency: typeof currency === 'string' ? currency : null,
    effective_from: typeof from === 'string' ? new Date(from) : null,
  };
}

/** The values of a stored receipt: the payload with its money put back. */
export function receiptValues(
  row: Pick<Receipt, 'payload' | 'amount_minor' | 'currency'>,
): Prisma.JsonValue {
  const { payload, amount_minor: amount, currency } = row;
  if (amount === null || amount === undefined) return payload;
  if (!payload || typeof payload !== 'object' || Array.isArray(payload))
    return payload;
  return { ...payload, amountMinor: String(amount), currency };
}
