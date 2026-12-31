import { BadRequestException } from '@nestjs/common';

/** FR-033: grouping, punctuation and alternate decimal scripts do not
 * turn an account number into a reference. Never echo the rejected value. */
export function requireConnectorText(...values: unknown[]): void {
  for (const value of values) {
    if (Array.isArray(value))
      value.forEach((item: unknown) => requireConnectorText(item));
    if (
      typeof value === 'string' &&
      (value.normalize('NFKC').match(/\p{Nd}/gu)?.length ?? 0) >= 8
    ) {
      throw new BadRequestException('Use a reference without account numbers');
    }
  }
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
