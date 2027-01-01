import type { GovernedRow } from './lms-governed-records.contract';
import { subjectOf } from './lms-governed-records.store';

/** What a caller sees; the intent fingerprint never leaves. */
export function governedView(row: GovernedRow) {
  return {
    ...subjectOf(row),
    id: row.id,
    chainId: row.chain_id,
    version: row.version_no,
    stage: row.stage,
    action: row.action,
    reason: row.reason,
    drafterId: row.drafter_id,
    publisherId: row.publisher_id,
    createdAt: row.created_at,
  };
}
