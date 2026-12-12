import { DomainException } from '../common/errors/domain.exception';
import { persistAuditWrite } from '../audit/integrity/audit-dual-write.helper';
import { ErrorCode } from '../common/errors/error-codes';
import { WORKFLOW_TRANSITION_IDS } from '../common/workflow-contract/workflow-contract.registry';
import {
  committedTransitionAuditNames,
  recordWorkflowTransition,
} from '../common/workflow-contract/workflow-transition-record.helper';
import type { WorkflowTransitionService } from '../common/workflow-contract/workflow-transition.service';
import { PrismaService } from '../prisma/prisma.service';
import type {
  AttendancePolicyView,
  PolicyRow,
} from './attendance-policy.helper';
import { publishReplayOrRefuse } from './attendance-policy-replay.helper';
import { PublishPolicyDto } from './dto/attendance-policy.dto';
import { attendanceAuditSchoolId } from './attendance-audit-scope.helper';
import { attendanceMutationFact } from './attendance-audit-fact.helper';

export interface PolicyPublishTransitionInput {
  readonly actorId: string;
  readonly tenantId: string;
  /** Server-derived leaf school (ADR-006); never read from the request. */
  readonly organizationId: string;
  /** The version row already read under the tenant AND school predicates. */
  readonly row: PolicyRow;
  readonly dto: PublishPolicyDto;
}

/**
 * Feature 94 US-94.3 / FR-007 on the attendance policy publish path.
 *
 * 1. Service-time admission against the AUTHORITATIVE row: its status column is
 *    the aggregate state and its version_no the aggregate version. The contract
 *    entry is report_only, so a stale/missing base_version or a disallowed state
 *    is logged; an unknown transition or contract version always throws, before
 *    any write.
 * 2. The publish database function and the TransitionRecord commit in ONE
 *    transaction; a refusal from either rolls both back.
 *
 * Returns the replayed view when a concurrent same-intent publish won the race,
 * otherwise null (the caller re-reads the published version).
 */
export async function publishPolicyTransition(
  prisma: PrismaService,
  transitions: WorkflowTransitionService,
  input: PolicyPublishTransitionInput,
): Promise<AttendancePolicyView | null> {
  const { actorId, tenantId, organizationId, row, dto } = input;
  const transitionId = WORKFLOW_TRANSITION_IDS.ATTENDANCE_POLICY_PUBLISH;
  // Throws WORKFLOW.TRANSITION.UNKNOWN / WORKFLOW.VERSION.UNKNOWN; report-only otherwise.
  transitions.admit({
    transition_id: transitionId,
    current_state: row.status,
    current_version: row.version_no,
    base_version: dto.base_version ?? null,
  });
  // The bound entry supplies aggregate type and transition id for the record.
  const entry = transitions.assertBound(transitionId);
  // INV-TRUTH-036: the searchable fact carries the names this entry registers
  // (audit_event / aggregate_id); resolved before any write, so a contract
  // without them refuses the publication instead of writing an unfindable row.
  const auditNames = committedTransitionAuditNames(entry);
  if (row.status !== entry.from_state) {
    throw new DomainException(
      ErrorCode.ATTENDANCE_POLICY_NOT_DRAFT,
      'Only a draft attendance policy can be published',
    );
  }
  try {
    await prisma.$transaction(async (tx) => {
      // The database function validates the configuration and supersedes the
      // previous published version in the same transaction.
      await tx.$executeRaw`SELECT public.attendance_policy_publish(${tenantId}::uuid, ${organizationId}::uuid, ${row.id}::uuid, ${actorId}::uuid, ${dto.intent_id}::uuid)`;
      await recordWorkflowTransition(tx, {
        tenantId,
        organizationId,
        entry,
        aggregateId: row.id,
        baseVersion: row.version_no,
        resultVersion: row.version_no + 1,
        intentId: dto.intent_id,
        actorId,
      });
      await persistAuditWrite(
        prisma,
        {
          tenantId,
          schoolId: await attendanceAuditSchoolId(tx, tenantId, organizationId),
          userId: actorId,
          action: auditNames.action,
          resourceType: auditNames.resourceType,
          resourceId: row.id,
        },
        {
          tx,
          fact: attendanceMutationFact({
            tenantId,
            organizationId,
            operation: 'attendance.policy.publish',
            actorId,
            intentId: dto.intent_id,
            outcomeVersion: row.version_no + 1,
            targetRef: `attendance_policy_versions:${row.id}`,
          }),
        },
      );
    });
  } catch (error) {
    // WORKFLOW.* conflicts and other DomainExceptions are already typed.
    if (error instanceof DomainException) throw error;
    return publishReplayOrRefuse(
      prisma,
      error,
      tenantId,
      organizationId,
      row.id,
      dto,
    );
  }
  return null;
}
