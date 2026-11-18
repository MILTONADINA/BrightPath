import { Prisma } from '@prisma/client';
import type { LmsResolvedPolicy } from './lms-assignment-policy.helper';
import { versionConflict } from './lms-assignment-model-access.helper';
import { policyVersionData } from './lms-policy-write.helper';
import { assertAccommodationPartition } from './lms-accommodation-partition.helper';

export interface LmsTransitionInput {
  tenantId: string;
  organizationId: string | null;
  assignmentId: string;
  userId: string;
  kind: 'publish' | 'extension' | 'correction';
  baseVersion: number;
  /** The policy version this transition creates. */
  policyVersion: number;
  reason: string | null;
  intentId: string;
  digest: string;
  authority: string;
  resolved: LmsResolvedPolicy;
}

/**
 * One transaction: compare-and-set the assignment version, append the immutable policy
 * version and the transition event, and write the audit fact. A failure in any step rolls
 * all of them back (BP-AUDIT-ATOMICITY-001).
 */
export async function writePolicyTransition(
  tx: Prisma.TransactionClient,
  input: LmsTransitionInput,
): Promise<void> {
  const publishing = input.kind === 'publish';
  const changed = await tx.lms_assignments.updateMany({
    where: {
      id: input.assignmentId,
      tenant_id: input.tenantId,
      lifecycle_state: publishing ? 'draft' : 'published',
      assignment_version: input.baseVersion,
    },
    data: {
      lifecycle_state: 'published',
      policy_version: input.policyVersion,
      assignment_version: { increment: 1 },
      updated_at: new Date(),
      ...(publishing
        ? {
            submission_format: input.resolved.submission_format,
            due_date: input.resolved.due_instant,
          }
        : {}),
    },
  });
  if (changed.count !== 1) {
    throw versionConflict(
      input.tenantId,
      input.assignmentId,
      input.baseVersion,
    );
  }
  await assertAccommodationPartition(
    tx,
    input.tenantId,
    input.organizationId,
    input.resolved.accommodation_rule_ref,
  );
  await tx.lms_assignment_policy_versions.create({
    data: policyVersionData(
      input.tenantId,
      input.assignmentId,
      input.userId,
      input.resolved,
      {
        version: input.policyVersion,
        kind: input.kind,
        reason: input.reason,
      },
    ),
  });
  await tx.lms_assignment_transitions.create({
    data: {
      tenant_id: input.tenantId,
      assignment_id: input.assignmentId,
      kind: input.kind,
      base_version: input.baseVersion,
      to_policy_version: input.policyVersion,
      actor_id: input.userId,
      authority: input.authority,
      reason: input.reason,
      intent_id: input.intentId,
      request_digest: input.digest,
    },
  });
  await tx.audit_logs.create({
    data: {
      tenant_id: input.tenantId,
      user_id: input.userId,
      school_id: input.organizationId,
      action: `LMS_ASSIGNMENT_${input.kind.toUpperCase()}`,
      resource_type: 'LmsAssignment',
      resource_id: input.assignmentId,
      changes: {
        base_version: input.baseVersion,
        policy_version: input.policyVersion,
      },
      status: 'success',
    },
  });
}
