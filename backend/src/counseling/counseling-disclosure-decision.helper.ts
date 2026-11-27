import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { CounselingActor } from './counseling-actor';
import {
  COUNSELING_CAPABILITY,
  CounselingCapabilityService,
} from './counseling-capability.service';
import { requireCaseAccess } from './counseling-case-access.helper';
import { intentConflict } from './counseling-case-notes.helper';
import {
  activePolicy,
  decisionDigest,
  disclosureAlreadyDecided,
  disclosureNotFound,
  policyAbsent,
  separationOfDutyViolated,
  toDecisionDto,
} from './counseling-disclosure.helper';
import {
  DecideDisclosureDto,
  DisclosureDecisionDto,
} from './dto/disclosure.dto';
import { counselingAuditFact } from './counseling-audit-fact.helper';

const RESOURCE = 'CounselingDisclosure';

/** The collaborators a disclosure decision needs. */
export interface DisclosureDecisionDeps {
  prisma: PrismaService;
  audit: AuditService;
  capability: CounselingCapabilityService;
}

/**
 * Decides one PENDING disclosure (FR-003). Needs the separate authorize
 * capability, not a case assignment. A replayed decision intent returns the
 * stored decision; a decided row is immutable (409); a requester cannot decide
 * when the policy requires separation of duty (403). The state change is a
 * guarded updateMany, so a racing second decision changes nothing.
 */
export function decideDisclosureRecord(
  deps: DisclosureDecisionDeps,
  actor: CounselingActor,
  caseId: string,
  disclosureId: string,
  dto: DecideDisclosureDto,
): Promise<DisclosureDecisionDto> {
  const digest = decisionDigest(disclosureId, dto);
  return deps.prisma.$transaction(async (tx) => {
    const found = await requireCaseAccess(
      tx,
      { capability: deps.capability, audit: deps.audit },
      {
        tenantId: actor.tenantId,
        actorId: actor.actorId,
        caseId,
        capability: COUNSELING_CAPABILITY.DISCLOSE_AUTHORIZE,
        operation: 'counseling.disclosure.decide',
        requireAssignment: false,
      },
    );
    const row = await tx.counseling_disclosures.findFirst({
      where: {
        tenant_id: actor.tenantId,
        organization_id: found.organization_id,
        case_id: found.id,
        id: disclosureId,
      },
    });
    if (!row) throw disclosureNotFound();
    if (row.decision_intent_id === dto.intent_id) {
      if (row.decision_digest !== digest) throw intentConflict();
      return toDecisionDto(row);
    }
    if (row.state !== 'PENDING') throw disclosureAlreadyDecided();
    const policy = await activePolicy(
      tx,
      actor.tenantId,
      found.organization_id,
    );
    if (!policy) throw policyAbsent();
    if (
      policy.separation_of_duty_required &&
      row.requested_by === actor.actorId
    ) {
      throw separationOfDutyViolated();
    }
    const state = dto.decision === 'APPROVE' ? 'APPROVED' : 'REJECTED';
    const decidedAt = new Date();
    const updated = await tx.counseling_disclosures.updateMany({
      where: {
        tenant_id: actor.tenantId,
        organization_id: found.organization_id,
        case_id: found.id,
        id: disclosureId,
        state: 'PENDING',
      },
      data: {
        state,
        decided_by: actor.actorId,
        decision_reason_code: dto.policy_reason_code,
        decision_intent_id: dto.intent_id,
        decision_digest: digest,
        decided_at: decidedAt,
      },
    });
    if (updated.count !== 1) throw disclosureAlreadyDecided();
    await deps.audit.logAwait(
      {
        tenantId: actor.tenantId,
        userId: actor.actorId,
        action: 'UPDATE',
        resourceType: RESOURCE,
        changes: counselingAuditFact({
          category: 'disclosure',
          scope: 'disclosure.decided',
          purpose: COUNSELING_CAPABILITY.DISCLOSE_AUTHORIZE,
          extra: { state },
        }),
      },
      { tx },
    );
    return { id: row.id, state, decided_at: decidedAt.toISOString() };
  });
}
