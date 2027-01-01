import type { Prisma } from '@prisma/client';
import { isReleaseRestrictedRuntime } from '../common/guards/release-admission.guard';
import { PUBLISHED_WORKFLOW_CONTRACT } from '../common/workflow-contract/workflow-contract.registry';
import { WORKFLOW_APPROVED_ATOMIC_ROWS } from '../common/workflow-contract/workflow-contract.approved-rows';
import { withNaturalKeyLock } from '../common/natural-key-lock.helper';
import { PrismaService } from '../prisma/prisma.service';
import type { WorkflowAdmissionViewDto } from './dto/workflow-outcome-admission.dto';
import {
  ADMISSION_SELECT,
  replayOrConflict,
  toAdmissionView,
} from './workflow-admission-record.helper';
import {
  decideWorkflowOutcomeReachability,
  evaluateWorkflowOutcomeAdmission,
  type WorkflowOutcomeDeclaration,
} from './workflow-outcome-admission.helper';

export interface WorkflowAdmissionWrite {
  tenantId: string;
  organizationId: string;
  actorId: string;
  intentId: string;
  subjectKind: 'declaration' | 'contract_entry';
  declaration: WorkflowOutcomeDeclaration;
  requestDigest: string;
}

/**
 * The record this intent already wrote. An intent is bound to one person, one
 * school and one content: any other use of it is a conflict, never a replay.
 */
export async function admissionByIntent(
  tx: Pick<Prisma.TransactionClient, 'workflow_outcome_admissions'>,
  input: WorkflowAdmissionWrite,
) {
  const row = await tx.workflow_outcome_admissions.findFirst({
    where: { intent_id: input.intentId },
    select: { ...ADMISSION_SELECT, tenant_id: true, evaluated_by: true },
  });
  if (!row) return null;
  const same =
    row.tenant_id === input.tenantId &&
    row.organization_id === input.organizationId &&
    row.evaluated_by === input.actorId;
  return replayOrConflict(
    same ? row : { ...row, request_digest: '' },
    input.requestDigest,
  );
}

/**
 * Evaluate the declaration against the approved atomic rows and persist the
 * result with its audit row in ONE transaction. The evaluation is specification
 * only: it never enables an outcome, and release authority stays an additional
 * admission condition (FR-003) recorded as the reachability reason.
 */
export async function persistWorkflowAdmission(
  prisma: PrismaService,
  input: WorkflowAdmissionWrite,
  /** The live duty and second factor, read after the lock. */
  confirm: (tx: Prisma.TransactionClient) => Promise<void>,
): Promise<WorkflowAdmissionViewDto> {
  const admission = evaluateWorkflowOutcomeAdmission(
    input.declaration,
    WORKFLOW_APPROVED_ATOMIC_ROWS,
  );
  const reachability = decideWorkflowOutcomeReachability({
    admission,
    releaseRestrictedRuntime: isReleaseRestrictedRuntime(process.env),
  });
  const contractVersion = PUBLISHED_WORKFLOW_CONTRACT.contract_version;
  return withNaturalKeyLock(
    prisma,
    'workflow-outcome-admission',
    [input.intentId],
    async (tx) => {
      await confirm(tx);
      const replay = await admissionByIntent(tx, input);
      if (replay) return replay;
      const created = await tx.workflow_outcome_admissions.create({
        data: {
          tenant_id: input.tenantId,
          organization_id: input.organizationId,
          intent_id: input.intentId,
          request_digest: input.requestDigest,
          subject_kind: input.subjectKind,
          declaration_id: admission.declaration_id,
          owning_requirement_id: admission.owning_requirement_id,
          verdict: admission.verdict,
          missing_owning_row: admission.missing_owning_row,
          unapproved_elements: admission.unapproved_elements.map((e) => ({
            kind: e.kind,
            name: e.name,
          })),
          reachable: reachability.reachable,
          reachability_reason: reachability.reason,
          contract_version: contractVersion,
          contract_digest: PUBLISHED_WORKFLOW_CONTRACT.digest,
          evaluated_by: input.actorId,
        },
        select: ADMISSION_SELECT,
      });
      // Same transaction as the record; ids and counts only, never the declaration.
      await tx.audit_logs.create({
        data: {
          tenant_id: input.tenantId,
          school_id: input.organizationId,
          user_id: input.actorId,
          action: 'workflow.outcome_admission.evaluated',
          resource_type: 'WorkflowOutcomeAdmission',
          resource_id: created.id,
          changes: {
            subject_kind: input.subjectKind,
            verdict: admission.verdict,
            missing_owning_row: admission.missing_owning_row,
            unapproved_count: admission.unapproved_elements.length,
            reachability_reason: reachability.reason,
            contract_version: contractVersion,
          },
          status: 'success',
        },
      });
      return toAdmissionView(created);
    },
  );
}
