import { Prisma } from '@prisma/client';

/**
 * Feature 96 audit events (Security: "Audit events (same transaction)"):
 * learner_batch.validated | committed_item | completed_with_failures |
 * committed | cancelled | item_superseded. Ids and classes only — never a
 * learner name or learner number (child data, Observability rule).
 */
export type LearnerBatchAuditAction =
  | 'learner_batch.validated'
  | 'learner_batch.committed_item'
  | 'learner_batch.committed'
  | 'learner_batch.completed_with_failures'
  | 'learner_batch.cancelled'
  | 'learner_batch.item_superseded';

export interface LearnerBatchAuditEntry {
  tenantId: string;
  organizationId: string;
  actorId: string;
  batchId: string;
  action: LearnerBatchAuditAction;
  details: Record<string, string | number | null>;
}

/** Keys an audit `details` map may carry; anything else is dropped. */
const ALLOWED_DETAIL_KEYS = new Set([
  'item_index',
  'outcome',
  'error_code',
  'effect_id',
  'state',
  'total_items',
  'committed',
  'rejected',
  'conflicted',
  'indeterminate',
  'skipped_duplicate',
  'kind',
  'reason_class',
  'prior_outcome',
  'sequence',
  'enrollment_id',
]);

export function redactLearnerBatchAuditDetails(
  details: Record<string, string | number | null>,
): Record<string, string | number | null> {
  return Object.fromEntries(
    Object.entries(details).filter(([key]) => ALLOWED_DETAIL_KEYS.has(key)),
  );
}

export async function writeLearnerBatchAudit(
  tx: Pick<Prisma.TransactionClient, 'audit_logs'>,
  entry: LearnerBatchAuditEntry,
): Promise<void> {
  await tx.audit_logs.create({
    data: {
      tenant_id: entry.tenantId,
      school_id: entry.organizationId,
      user_id: entry.actorId,
      action: entry.action,
      resource_type: 'learner_batch',
      resource_id: entry.batchId,
      status: 'success',
      changes: redactLearnerBatchAuditDetails(entry.details),
    },
  });
}
