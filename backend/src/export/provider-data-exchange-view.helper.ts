/** Feature 74 response shapes. No payload, address or record value is ever echoed. */
import { Prisma } from '@prisma/client';
import type { ProviderDataExchangeCorrectionDto } from './dto/provider-data-exchange.dto';
import type { ExchangeCorrection } from './provider-data-exchange.helper';

export const SUBMISSION_SELECT = {
  id: true,
  intent_id: true,
  connection: true,
  requested_version: true,
  purpose: true,
  status: true,
  refusal_code: true,
  corrections: true,
  record_count: true,
  accepted_count: true,
  is_partial: true,
  payload_digest: true,
  corrects_submission_id: true,
  created_at: true,
} as const satisfies Prisma.exchange_submissionsSelect;

export type SubmissionRow = Prisma.exchange_submissionsGetPayload<{
  select: typeof SUBMISSION_SELECT;
}>;

export interface ReceiptRow {
  id: string;
  kind: string;
  external_reference: string | null;
  corrections: Prisma.JsonValue;
  received_at: Date;
  recorded_at: Date;
}

export function toReceiptView(r: ReceiptRow) {
  return {
    id: r.id,
    kind: r.kind,
    external_reference: r.external_reference,
    // JSONB written only from the validated receipt corrections array.
    corrections:
      r.corrections as unknown as ProviderDataExchangeCorrectionDto[],
    received_at: r.received_at.toISOString(),
    recorded_at: r.recorded_at.toISOString(),
  };
}

/**
 * The UI never says "submitted" for anything but a `sent` submission whose
 * chain holds an `accepted` receipt; `needs_correction` follows the latest
 * typed receipt, and an earlier "accepted" is never edited (FR-003).
 */
export function toSubmissionView(row: SubmissionRow, receipts: ReceiptRow[]) {
  const latest = receipts.length > 0 ? receipts[receipts.length - 1] : null;
  return {
    id: row.id,
    intent_id: row.intent_id,
    connection: row.connection,
    schema_version: row.requested_version,
    purpose: row.purpose,
    status: row.status,
    refusal_code: row.refusal_code,
    // JSONB written only from ExchangeCorrection[] (default '[]').
    corrections: row.corrections as unknown as ExchangeCorrection[],
    record_count: row.record_count,
    accepted_count: row.accepted_count,
    is_partial: row.is_partial,
    corrects_submission_id: row.corrects_submission_id,
    latest_receipt_kind: latest?.kind ?? null,
    receipts: receipts.map(toReceiptView),
    created_at: row.created_at.toISOString(),
  };
}
