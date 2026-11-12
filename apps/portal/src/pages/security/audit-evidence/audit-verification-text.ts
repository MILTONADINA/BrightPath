import type { AuditVerification } from '@/lib/api/auditEvidence';
import { AUDIT_BREAK_TEXT, AUDIT_EVIDENCE_COPY } from './audit-evidence-copy';

const V = AUDIT_EVIDENCE_COPY.verify;

/**
 * FR-006 result in plain language: "Verified", or the first break location
 * and class ("Verification failed at record <n>: a record was changed.").
 * Checkpoint and manifest breaks carry no record number. The class code is
 * appended unlocalised so the machine term survives translation.
 */
export function describeVerification(result: AuditVerification): string {
  if (result.status === 'VERIFIED') return V.verified;
  const what = `${AUDIT_BREAK_TEXT[result.break_class] ?? result.break_class} (${result.break_class})`;
  return typeof result.sequence === 'number' ? V.failedAt(result.sequence, what) : V.failed(what);
}
