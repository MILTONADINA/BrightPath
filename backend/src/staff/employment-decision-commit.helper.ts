import { Prisma } from '@prisma/client';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { loadScopedStaff, type Tx } from './employment-appeal.helper';
import { loadDecisionGateContext } from './employment-decision-gates.helper';
import { requireReplayCaseRole } from './employment-case-effect.helper';
import {
  assertDecisionGatesSatisfied,
  EMPLOYMENT_DECISION_EFFECT,
  employmentRecordNotFound,
  intentConflict,
  missingDecisionGates,
} from './employment-decision.rules';
import { EmploymentDecisionCommitDto } from './dto/employment-decision.dto';

/** EmploymentDecisionService.commit, run inside its serializable transaction. */
export async function commitDecisionInTransaction(
  tx: Tx,
  staffId: string,
  tenantId: string,
  scope: ActorOrganizationScope,
  dto: EmploymentDecisionCommitDto,
  actorUserId: string,
) {
  const staff = await loadScopedStaff(tx, tenantId, scope, staffId);
  if (!staff) employmentRecordNotFound('Staff member');

  const replay = await tx.employment_decisions.findFirst({
    where: {
      tenant_id: tenantId,
      organization_id: staff.organization_id,
      intent_id: dto.intent_id,
    },
  });
  if (replay) {
    const same =
      replay.staff_id === staff.id &&
      replay.decision_kind === dto.decision_kind &&
      replay.finding_id === (dto.finding_id ?? null) &&
      replay.redundancy_proposal_id === (dto.redundancy_proposal_id ?? null);
    if (!same) intentConflict('employment decision'); // FR-020: role re-checked on replay
    await requireReplayCaseRole(
      tx,
      tenantId,
      staff.organization_id,
      replay.complaint_id,
      actorUserId,
      'decision_maker',
    );
    return { decision: replay, effect: EMPLOYMENT_DECISION_EFFECT };
  }

  const gate = await loadDecisionGateContext(
    tx,
    { tenantId, organizationId: staff.organization_id, staffId: staff.id },
    dto,
    actorUserId,
  );
  assertDecisionGatesSatisfied(missingDecisionGates(gate.facts));

  const gates: Prisma.InputJsonObject = {
    policy_version_id: gate.policyVersionId!,
    authority_checked_at: new Date().toISOString(),
    ...(dto.finding_id ? { finding_id: dto.finding_id } : {}),
    ...(dto.redundancy_proposal_id
      ? { redundancy_proposal_id: dto.redundancy_proposal_id }
      : {}),
    ...(gate.responseId ? { response_id: gate.responseId } : {}),
    ...(gate.waiverId ? { waiver_id: gate.waiverId } : {}),
    reviews: (dto.reviews ?? []).map((r) => ({
      review_kind: r.review_kind,
      review_ref: r.review_ref,
    })),
  };
  const decision = await tx.employment_decisions.create({
    data: {
      tenant_id: tenantId,
      organization_id: staff.organization_id,
      staff_id: staff.id,
      complaint_id: gate.complaintId,
      finding_id: dto.finding_id ?? null,
      redundancy_proposal_id: dto.redundancy_proposal_id ?? null,
      response_id: gate.responseId,
      waiver_id: gate.waiverId,
      intent_id: dto.intent_id,
      decision_kind: dto.decision_kind,
      gates,
      reasons_ref: dto.reasons_ref,
      policy_version_id: gate.policyVersionId!,
      effective_at: new Date(dto.effective_at),
      decided_by: actorUserId,
    },
  });
  // The linked case records the same single state (decision), never a second one.
  if (gate.complaintId) {
    await tx.employment_complaint_events.create({
      data: {
        tenant_id: tenantId,
        organization_id: staff.organization_id,
        complaint_id: gate.complaintId,
        intent_id: dto.intent_id,
        event_kind: 'decision_recorded',
        actor_user_id: actorUserId,
      },
    });
  }
  // Value-free audit: kind and policy only; no reasons, evidence or review text.
  await tx.audit_logs.create({
    data: {
      tenant_id: tenantId,
      user_id: actorUserId,
      action: 'employment_decision.committed',
      resource_type: 'staff',
      resource_id: staff.id,
      school_id: staff.organization_id,
      changes: {
        decision_kind: dto.decision_kind,
        policy_version_id: gate.policyVersionId!,
      },
      status: 'success',
    },
  });
  return { decision, effect: EMPLOYMENT_DECISION_EFFECT };
}
