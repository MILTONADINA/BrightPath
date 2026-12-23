import type { Prisma } from '@prisma/client';
import { unavailable, type Receipt } from './governed-policy-helper';
import type { QuietValues } from './governed-policy.ports';
import { policyWindow } from './policy-window-helper';
import { receiptValues } from './governed-policy-stored';

export function quietValues(value: Prisma.JsonValue): QuietValues {
  if (
    !value ||
    typeof value !== 'object' ||
    Array.isArray(value) ||
    typeof value.timezone !== 'string' ||
    typeof value.startMinute !== 'number' ||
    typeof value.endMinute !== 'number' ||
    typeof value.effectiveFrom !== 'string' ||
    (value.effectiveUntil !== null && typeof value.effectiveUntil !== 'string')
  )
    unavailable('ALUMNI_POLICY_VALUES_INVALID');
  return {
    timezone: value.timezone,
    startMinute: value.startMinute,
    endMinute: value.endMinute,
    effectiveFrom: value.effectiveFrom,
    effectiveUntil: value.effectiveUntil,
  };
}

export function validateQuiet(input: QuietValues): QuietValues {
  try {
    new Intl.DateTimeFormat('en', { timeZone: input.timezone }).format();
  } catch {
    unavailable('ALUMNI_POLICY_TIMEZONE_INVALID');
  }
  if (
    !input.timezone.trim() ||
    !Number.isInteger(input.startMinute) ||
    !Number.isInteger(input.endMinute) ||
    input.startMinute < 0 ||
    input.startMinute > 1439 ||
    input.endMinute < 0 ||
    input.endMinute > 1439 ||
    input.startMinute === input.endMinute
  )
    unavailable('ALUMNI_POLICY_VALUES_INVALID');
  return {
    ...input,
    ...policyWindow(input.effectiveFrom, input.effectiveUntil),
  };
}

/** The exact published version a reader or in-flight evaluation is bound to. */
export function publishedView(receipt: Receipt) {
  return {
    policyId: receipt.target_id,
    version: receipt.version_no,
    receiptId: receipt.id,
    ...quietValues(receiptValues(receipt)),
  };
}
