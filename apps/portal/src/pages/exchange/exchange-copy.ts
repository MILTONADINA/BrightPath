/**
 * Feature 74 plain-language copy (UX Content section). Status words never say
 * "submitted" or "success" unless a success receipt exists.
 */
import type {
  ExchangeCorrection,
  ExchangeProblem,
  ExchangeSubmissionSummary,
  ReceiptKind,
} from '@/lib/api/provider-data-exchange';

export const IRREVERSIBILITY_COPY =
  'This file will leave BrightPath. Once delivered it cannot be recalled: bytes already delivered cannot be recalled.';

const CORRECTION_COPY: Record<string, string> = {
  'EXCHANGE.SCHEMA.VERSION_EXPIRED':
    'The format this submission uses is no longer accepted by the recipient. Update the submission to the current format and try again.',
  'EXCHANGE.IDENTITY.AMBIGUOUS':
    'We could not match these records to official identifiers. Review the highlighted rows.',
  'EXCHANGE.IDENTITY.MAPPING_REQUIRED':
    'Some records have no official identifier. Add the verified identifier and try again.',
  'EXCHANGE.IDENTIFIER_MAPPING.NOT_EFFECTIVE':
    'Some records have no official identifier for their date. Review the highlighted rows.',
  'EXCHANGE.RECIPIENT.NOT_VERIFIED':
    'This recipient is not verified for the purpose you chose. Choose a verified recipient.',
  'EXCHANGE.RECIPIENT.NOT_FOUND': 'That recipient is no longer available. Choose another recipient.',
  'EXPORT.PURPOSE.NOT_AUTHORIZED':
    'This purpose is not approved for exports yet. Nothing was generated.',
  'EXPORT.IRREVERSIBILITY.NOT_ACKNOWLEDGED':
    'Confirm that you understand the file cannot be recalled once delivered.',
  'EXCHANGE.CONNECTION.NOT_ADMITTED':
    'This connection is not approved yet. Nothing was sent.',
  IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST:
    'This request was already used with different details. Start a new export or submission.',
};

/** The typed correction, in plain language; the server message is shown as detail only. */
export function correctionCopy(code: string): string {
  return CORRECTION_COPY[code] ?? 'The request was refused. Nothing was sent.';
}

export function correctionLine(c: ExchangeCorrection): string {
  const version = c.schemaVersion ?? c.schema_version;
  const field = c.field.replace(/_/g, ' ');
  const reason = c.reason.replace(/_/g, ' ');
  return version ? `${field} (version ${version}): ${reason}` : `${field}: ${reason}`;
}

export function problemTitle(problem: ExchangeProblem): string {
  switch (problem.kind) {
    case 'denied':
      return 'You do not have access to this';
    case 'disabled':
      return 'Not available in this release';
    case 'offline':
      return 'You are offline';
    case 'refused':
      return 'This needs a correction';
    default:
      return 'Something went wrong';
  }
}

export const RECEIPT_LABEL: Record<ReceiptKind, string> = {
  accepted: 'Accepted',
  rejected: 'Rejected',
  correction_required: 'Correction needed',
};

/** Submission status text; "Submitted" appears only with a latest accepted receipt. */
export function submissionStatusLabel(
  s: Pick<ExchangeSubmissionSummary, 'status'> & { latest_receipt_kind?: ReceiptKind | null },
): string {
  if (s.status === 'refused') return 'Refused before sending';
  if (s.status === 'pending') return 'Not sent yet';
  if (s.status === 'indeterminate') return 'Outcome unknown — check with the recipient';
  if (s.latest_receipt_kind === 'accepted') return 'Submitted — accepted by the recipient';
  if (s.latest_receipt_kind === 'rejected') return 'Rejected by the recipient';
  if (s.latest_receipt_kind === 'correction_required') return 'Correction needed';
  return 'Sent — awaiting a receipt';
}

export function purposeLabel(purpose: string): string {
  return purpose.replace(/[_.-]/g, ' ');
}

export function formatSnapshotTime(iso: string): string {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleString();
}

export function completenessLabel(s: { is_partial: boolean; row_count: number; partial_reason: string | null }): string {
  if (!s.is_partial) return `Complete — ${s.row_count} rows`;
  const reason = s.partial_reason ? `, ${s.partial_reason.replace(/_/g, ' ')}` : '';
  return `Partial — ${s.row_count} rows${reason}`;
}
