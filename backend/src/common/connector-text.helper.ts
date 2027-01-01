import { BadRequestException } from '@nestjs/common';

export const PROTECTED_REFERENCE = 'Protected reference';

/** FR-033: grouping, punctuation and alternate decimal scripts do not
 * turn an account number into a reference. Eight digits or more are an account
 * number, unless the text holds one calendar date (2026-12-31) or one document
 * number (INV-2026-000123) that stands alone. */
const DATE = /((?:19|20)[0-9]{2})-([0-9]{2})-([0-9]{2})/gu;
const NUMBERED = /\p{L}{2,12}[-/](?:19|20)[0-9]{2}[-/][0-9]{1,6}/gu;
/** Other digits that may stand beside the reference (a build, a page). */
const BESIDE = 3;

const digits = (text: string): number => (text.match(/\p{Nd}/gu) ?? []).length;

function realDate(text: string): boolean {
  const date = new Date(`${text}T00:00:00Z`);
  return (
    !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === text
  );
}

/** A reference stands alone when a letter separates it from every other digit. */
function standsAlone(before: string, after: string): boolean {
  return (
    !/\p{Nd}[^\p{L}]*$/u.test(before) &&
    !/^[^\p{L}]*\p{Nd}/u.test(after) &&
    digits(before + after) <= BESIDE
  );
}

function isReference(text: string): boolean {
  const dates = [...text.matchAll(DATE)].filter(([day]) => realDate(day));
  return [...dates, ...text.matchAll(NUMBERED)].some((found) =>
    standsAlone(
      text.slice(0, found.index),
      text.slice(found.index + found[0].length),
    ),
  );
}

export function holdsAccountNumber(value: string): boolean {
  const text = value.normalize('NFKC');
  return digits(text) >= 8 && !isReference(text);
}

/** New text only: refuses before a write and never echoes the value. */
export function requireConnectorText(...values: unknown[]): void {
  for (const value of values) {
    if (Array.isArray(value))
      value.forEach((item: unknown) => requireConnectorText(item));
    if (typeof value === 'string' && holdsAccountNumber(value)) {
      throw new BadRequestException('Use a reference without account numbers');
    }
  }
}

/** Stored text: an older record is shown with the value hidden. It never
 * fails, so it cannot stop a revocation or hide the rest of a list. */
export function shownConnectorText<T>(value: T): T {
  if (Array.isArray(value))
    return value.map((item: unknown) => shownConnectorText(item)) as T;
  return typeof value === 'string' && holdsAccountNumber(value)
    ? (PROTECTED_REFERENCE as T)
    : value;
}

export function checkWebhookText(row: {
  event_type: string;
  schema_version?: string;
  payload_contract_ref?: string;
  allowed_fields?: unknown;
  data_classes?: unknown;
  provenance_ref?: string;
  review_ref?: string;
  reason?: string;
  withdrawal_reason?: string | null;
}) {
  requireConnectorText(
    row.event_type,
    row.schema_version,
    row.payload_contract_ref,
    row.allowed_fields,
    row.data_classes,
    row.provenance_ref,
    row.review_ref,
    row.reason,
    row.withdrawal_reason,
  );
}
