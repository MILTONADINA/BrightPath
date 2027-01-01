import { Prisma } from '@prisma/client';
import type { LearnerMembershipScope } from './learner-membership-scope.service';

/** Audit event names of feature 22 (Security, Privacy & Offline). */
export const LEARNER_MEMBERSHIP_AUDIT_EVENTS = [
  'progression.policy.drafted',
  'progression.policy.approved',
  'progression.policy.reference.added',
  'progression.policy.approver.issued',
  'progression.decision.recorded',
  'progression.decision.corrected',
  'progression.batch.item.applied',
  'progression.batch.item.failed',
  'progression.batch.item.skipped',
  'membership.reentered',
  'transfer.stage.advanced',
  'transfer.stage.failed',
  'transfer.stage.compensated',
  'transfer.handover.issued',
  'transfer.in.staged',
  'transfer.in.admitted',
  'transfer.in.rejected',
] as const;

export type LearnerMembershipAuditEvent =
  (typeof LEARNER_MEMBERSHIP_AUDIT_EVENTS)[number];

/** Only opaque identifiers and closed-vocabulary values may enter an audit fact. */
export type OpaqueAuditFacts = Record<string, string | number | boolean | null>;

/**
 * Writes the audit fact inside the effect's transaction (FR-004,
 * BP-AUDIT-ATOMICITY-001): a failed audit insert rolls the effect back. The
 * decision reason, evidence payloads and learner names are never written here.
 */
export async function writeLearnerMembershipAudit(
  tx: Prisma.TransactionClient,
  scope: Pick<
    LearnerMembershipScope,
    'tenantId' | 'organizationId' | 'actorId'
  >,
  event: LearnerMembershipAuditEvent,
  resourceType: string,
  resourceId: string,
  facts: OpaqueAuditFacts,
): Promise<void> {
  await tx.audit_logs.create({
    data: {
      tenant_id: scope.tenantId,
      school_id: scope.organizationId,
      user_id: scope.actorId,
      action: event,
      resource_type: resourceType,
      resource_id: resourceId,
      changes: facts,
      status: 'success',
    },
  });
}
