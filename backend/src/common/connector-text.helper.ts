import { BadRequestException } from '@nestjs/common';

export const PROTECTED_REFERENCE = 'Protected reference';

/** A calendar date, or a year with a running number of at most six digits
 * (INV-2026-000123), standing alone: no digit group before or after it. */
const DATED =
  /(?<!\p{Nd}[\s./-]?)(?:19|20)\p{Nd}{2}(?:-(?:0[1-9]|1[0-2])-(?:0[1-9]|[12]\p{Nd}|3[01])|[-/]\p{Nd}{1,6})(?![\s./-]?\p{Nd})/gu;

/** FR-033: grouping, punctuation and alternate decimal scripts do not
 * turn an account number into a reference. */
export function holdsAccountNumber(value: string): boolean {
  const text = value.normalize('NFKC').replace(DATED, '');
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
