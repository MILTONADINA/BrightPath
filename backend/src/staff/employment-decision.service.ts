import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { loadScopedStaff, type Tx } from './employment-appeal.helper';
import { loadDecisionGateContext } from './employment-decision-gates.helper';
import { requireReplayCaseRole } from './employment-case-effect.helper';
import {
  recordWaiverInTransaction,
  submitResponseInTransaction,
} from './employment-response.helper';
import {
  assertDecisionGatesSatisfied,
  assertExactlyOneMatter,
  assertMatterFitsKind,
  EMPLOYMENT_DECISION_EFFECT,
  employmentRecordNotFound,
  intentConflict,
  missingDecisionGates,
} from './employment-decision.rules';
import {
  EmploymentDecisionCommitDto,
  EmploymentResponseSubmitDto,
  EmploymentResponseWaiverDto,
} from './dto/employment-decision.dto';

const SERIALIZABLE = {
  isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
};

/**
 * feature-16 FR-006 and US-16.3: commit a high-impact decision only through the
 * approved human process. Every gate is evaluated at effect time inside one
 * serializable transaction; an unmet gate refuses with 422 and the unmet gates
 * enumerated, before any write, so case evidence is preserved. A committed decision
 * advances exactly one state (FR-021) and ends no employment (FR-007).
 */
@Injectable()
export class EmploymentDecisionService {
  constructor(private prisma: PrismaService) {}

  commit(
    staffId: string,
    tenantId: string,
    scope: ActorOrganizationScope,
    dto: EmploymentDecisionCommitDto,
    actorUserId: string,
  ) {
    assertExactlyOneMatter(dto.finding_id, dto.redundancy_proposal_id);
    assertMatterFitsKind(dto.decision_kind, dto.redundancy_proposal_id);
    return this.run((tx) =>
      this.commitInTransaction(tx, staffId, tenantId, scope, dto, actorUserId),
    );
  }

  submitResponse(
    staffId: string,
    tenantId: string,
    dto: EmploymentResponseSubmitDto,
    actorUserId: string,
  ) {
    assertExactlyOneMatter(dto.finding_id, dto.redundancy_proposal_id);
    return this.run((tx) =>
      submitResponseInTransaction(tx, staffId, tenantId, dto, actorUserId),
    );
  }

  recordWaiver(
    staffId: string,
    tenantId: string,
    scope: ActorOrganizationScope,
    dto: EmploymentResponseWaiverDto,
    actorUserId: string,
  ) {
    assertExactlyOneMatter(dto.finding_id, dto.redundancy_proposal_id);
    return this.run((tx) =>
      recordWaiverInTransaction(tx, staffId, tenantId, scope, dto, actorUserId),
    );
  }

  private async commitInTransaction(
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
      where: { tenant_id: tenantId, organization_id: staff.organization_id, intent_id: dto.intent_id },
    });
    if (replay) {
      const same =
        replay.staff_id === staff.id &&
        replay.decision_kind === dto.decision_kind &&
        replay.finding_id === (dto.finding_id ?? null) &&
        replay.redundancy_proposal_id === (dto.redundancy_proposal_id ?? null);
      if (!same) intentConflict('employment decision'); // FR-020: role re-checked on replay
      await requireReplayCaseRole(tx, tenantId, staff.organization_id, replay.complaint_id, actorUserId, 'decision_maker');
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

  private async run<T>(work: (tx: Tx) => Promise<T>): Promise<T> {
    try {
      return await this.prisma.$transaction(work, SERIALIZABLE);
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new DomainException(
          ErrorCode.EMPLOYMENT_INTENT_CONFLICT,
          'This intent or case state was already recorded',
        );
      }
      throw error;
    }
  }
}
