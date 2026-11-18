import type { AuditBreakClass, AuditVerification } from '@/lib/api/auditEvidence';
import { AUDIT_BREAK_TEXT, AUDIT_EVIDENCE_COPY } from './audit-evidence-copy';

const V = AUDIT_EVIDENCE_COPY.verify;

export interface AuditVerificationText {
  /** The plain-language sentence, verbatim spec copy for the record break. */
  sentence: string;
  /** The unlocalised machine class code, rendered separately; null when verified. */
  breakClass: AuditBreakClass | null;
}

/**
 * FR-006 result in plain language: "Verified", or the first break location
 * and class ("Verification failed at record <n>: a record was changed.").
 * Checkpoint and manifest breaks carry no record number.
 */
export function describeVerification(result: AuditVerification): AuditVerificationText {
  if (result.status === 'VERIFIED') return { sentence: V.verified, breakClass: null };
  const what = AUDIT_BREAK_TEXT[result.break_class] ?? result.break_class;
  return {
    sentence:
      typeof result.sequence === 'number' ? V.failedAt(result.sequence, what) : V.failed(what),
    breakClass: result.break_class,
  };
}
