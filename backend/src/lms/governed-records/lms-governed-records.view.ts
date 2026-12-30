import type { GovernedPayload } from './lms-governed-projections.helper';
import type { GovernedRow } from './lms-governed-records.contract';

/** What a caller sees; the stored request text never leaves. */
export function governedView(row: GovernedRow) {
  return {
    ...(row.payload as GovernedPayload),
    id: row.id,
    chainId: row.chain_id,
    version: row.version_no,
    stage: row.stage,
    action: row.action,
    reason: row.reason,
    evidenceRef: row.evidence_ref,
    drafterId: row.drafter_id,
    publisherId: row.publisher_id ?? null,
    effectiveFrom: row.effective_from,
    effectiveUntil: row.effective_until ?? null,
  };
}
