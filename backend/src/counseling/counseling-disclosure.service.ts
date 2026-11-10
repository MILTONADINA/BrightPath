import { Injectable } from '@nestjs/common';
import { AuditService } from '../audit/audit.service';
import { PrismaService } from '../prisma/prisma.service';
import { CounselingActor } from './counseling-actor';
import {
  COUNSELING_CAPABILITY,
  CounselingCapabilityService,
} from './counseling-capability.service';
import { requireCaseAccess } from './counseling-case-access.helper';
import {
  intentConflict,
  isUniqueViolation,
} from './counseling-case-notes.helper';
import {
  activePolicy,
  completeRequest,
  decisionDigest,
  disclosureAlreadyDecided,
  disclosureNotFound,
  disclosureRequestDigest,
  lawfulBasisUnlisted,
  policyAbsent,
  separationOfDutyViolated,
  toDecisionDto,
  toRequestDto,
} from './counseling-disclosure.helper';
import {
  DecideDisclosureDto,
  DisclosureDecisionDto,
  DisclosureRequestDto,
  RequestDisclosureDto,
} from './dto/disclosure.dto';

const RESOURCE = 'CounselingDisclosure';

/**
 * Authorized minimum disclosure (FR-003). Requesting needs the request
 * capability and a current case assignment; deciding needs the separate
 * authorize capability. Nothing is released by a request: a disclosure stays
 * PENDING until a decider approves it, and a rejected one leaves the case as it
 * was. The policy value (LB-08) is read at call time and absent means refused.
 */
@Injectable()
export class CounselingDisclosureService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly capability: CounselingCapabilityService,
  ) {}

  async requestDisclosure(
    actor: CounselingActor,
    caseId: string,
    dto: RequestDisclosureDto,
  ): Promise<DisclosureRequestDto> {
    const digest = disclosureRequestDigest(caseId, dto);
    try {
      return await this.writeRequest(actor, caseId, dto, digest);
    } catch (err) {
      if (!isUniqueViolation(err)) throw err;
      // A concurrent replay committed first: return it, or 409 if different.
      return this.writeRequest(actor, caseId, dto, digest);
    }
  }

  private writeRequest(
    actor: CounselingActor,
    caseId: string,
    dto: RequestDisclosureDto,
    digest: string,
  ): Promise<DisclosureRequestDto> {
    return this.prisma.$transaction(async (tx) => {
      const found = await requireCaseAccess(
        tx,
        { capability: this.capability, audit: this.audit },
        {
          tenantId: actor.tenantId,
          actorId: actor.actorId,
          caseId,
          capability: COUNSELING_CAPABILITY.DISCLOSE_REQUEST,
          operation: 'counseling.disclosure.request',
        },
      );
      const prior = await tx.counseling_disclosures.findFirst({
        where: { tenant_id: actor.tenantId, intent_id: dto.intent_id },
      });
      if (prior) {
        if (prior.request_digest !== digest || prior.case_id !== found.id) {
          throw intentConflict();
        }
        return toRequestDto(prior);
      }
      const policy = await activePolicy(
        tx,
        actor.tenantId,
        found.organization_id,
      );
      if (!policy) throw policyAbsent();
      const complete = completeRequest(dto);
      if (!policy.lawful_bases.includes(complete.lawful_basis_code)) {
        throw lawfulBasisUnlisted();
      }
      const row = await tx.counseling_disclosures.create({
        data: {
          tenant_id: actor.tenantId,
          organization_id: found.organization_id,
          case_id: found.id,
          reason: complete.reason,
          recipient: complete.recipient,
          lawful_basis_code: complete.lawful_basis_code,
          fields: complete.fields,
          urgency: dto.urgency ?? 'ROUTINE',
          policy_version: policy.version,
          requested_by: actor.actorId,
          intent_id: dto.intent_id,
          request_digest: digest,
        },
      });
      await this.audit.logAwait(
        {
          tenantId: actor.tenantId,
          userId: actor.actorId,
          action: 'CREATE',
          resourceType: RESOURCE,
          changes: { scope: 'disclosure.requested', state: row.state },
        },
        { tx },
      );
      return toRequestDto(row);
    });
  }

  async decideDisclosure(
    actor: CounselingActor,
    caseId: string,
    disclosureId: string,
    dto: DecideDisclosureDto,
  ): Promise<DisclosureDecisionDto> {
    const digest = decisionDigest(disclosureId, dto);
    return this.prisma.$transaction(async (tx) => {
      const found = await requireCaseAccess(
        tx,
        { capability: this.capability, audit: this.audit },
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
      await this.audit.logAwait(
        {
          tenantId: actor.tenantId,
          userId: actor.actorId,
          action: 'UPDATE',
          resourceType: RESOURCE,
          changes: { scope: 'disclosure.decided', state },
        },
        { tx },
      );
      return { id: row.id, state, decided_at: decidedAt.toISOString() };
    });
  }
}
