/**
 * FR-005 copy and purpose labels for the audit evidence download confirmation.
 * Machine purpose codes stay as-is; labels are display text only.
 */
export const AUDIT_EVIDENCE_PURPOSE_LABELS: Record<string, string> = {
  RETENTION: 'Retention',
  LEGAL_HOLD: 'Legal hold',
};

export const AUDIT_EVIDENCE_ACK_TEXT =
  'I understand this audit evidence file cannot be recalled once downloaded.';

export function auditEvidencePurposeLabel(purpose: string): string {
  return AUDIT_EVIDENCE_PURPOSE_LABELS[purpose] ?? 'Unrecognised purpose';
}
