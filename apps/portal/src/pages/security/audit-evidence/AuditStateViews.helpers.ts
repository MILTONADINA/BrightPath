import type { AuditEvidenceError } from '@/lib/api/auditEvidence';

/** Kinds that replace the whole panel instead of showing an inline alert. */
export function isTerminalAuditError(error: AuditEvidenceError | null): boolean {
  return error?.kind === 'release-disabled' || error?.kind === 'denied';
}
