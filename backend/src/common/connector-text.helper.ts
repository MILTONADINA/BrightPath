import { BadRequestException } from '@nestjs/common';

export const PROTECTED_REFERENCE = 'Protected reference';

/** One calendar date (2026-12-31), standing alone. */
const DATE =
  /(?<!\p{Nd}[\s./-]?)((?:19|20)[0-9]{2})-([0-9]{2})-([0-9]{2})(?![\s./-]?\p{Nd})/u;
/** One document number: letters, a year and a running number (INV-2026-000123). */
const NUMBERED =
  /(?<![\p{L}\p{Nd}])(?<!\p{Nd}[\s./-])\p{L}{2,12}[-/](?:19|20)[0-9]{2}[-/][0-9]{1,6}(?![\s./-]?\p{Nd})/u;

function realDate([, year, month, day]: RegExpExecArray): boolean {
  const date = new Date(`${year}-${month}-${day}T00:00:00Z`);
  return (
    !Number.isNaN(date.getTime()) &&
    date.toISOString().slice(0, 10) === `${year}-${month}-${day}`
  );
}

/** The text without the one date or document number it may hold. */
function withoutReference(text: string): string {
  const date = DATE.exec(text);
  if (date && realDate(date)) return text.replace(date[0], '');
  return text.replace(NUMBERED, '');
}

/** FR-033: grouping, punctuation and alternate decimal scripts do not
 * turn an account number into a reference; one date or one document number
 * is left out of the count, never more than one. */
export function holdsAccountNumber(value: string): boolean {
  const text = withoutReference(value.normalize('NFKC'));
  return (text.match(/\p{Nd}/gu)?.length ?? 0) >= 8;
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
