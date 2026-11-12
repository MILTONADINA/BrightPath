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
  assigneeNotInSchool,
  isStaffInSchool,
  reassignDigest,
  toAssignmentDto,
} from './counseling-case-open.helper';
import {
  intentConflict,
  isUniqueViolation,
  versionConflict,
} from './counseling-case-notes.helper';
import { CaseAssignmentDto, ReassignCaseDto } from './dto/case-open.dto';
import { withdrawSupportShares } from './counseling-support-plan.helper';
import { counselingAuditFact } from './counseling-audit-fact.helper';

const RESOURCE = 'CounselingCase';

/**
 * Reassigns a case (FR-007). The reassign capability is the authority, never an
 * assignment and never a role label. The current interval closes and the new one
 * opens in one transaction, with the base checked against the current assignee.
 */
@Injectable()
export class CounselingCaseReassignService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly capability: CounselingCapabilityService,
  ) {}

  async reassign(
    actor: CounselingActor,
    caseId: string,
    dto: ReassignCaseDto,
  ): Promise<CaseAssignmentDto> {
    const digest = reassignDigest(caseId, dto);
    try {
      return await this.writeReassign(actor, caseId, dto, digest);
    } catch (err) {
      if (!isUniqueViolation(err)) throw err;
      // A concurrent reassignment committed first: replay this exact intent,
      // otherwise the base is stale.
      return this.writeReassign(actor, caseId, dto, digest).catch((retry) => {
        if (isUniqueViolation(retry)) throw versionConflict();
        throw retry;
      });
    }
  }

  private writeReassign(
    actor: CounselingActor,
    caseId: string,
    dto: ReassignCaseDto,
    digest: string,
  ): Promise<CaseAssignmentDto> {
    return this.prisma.$transaction(async (tx) => {
      const found = await requireCaseAccess(
        tx,
        { capability: this.capability, audit: this.audit },
        {
          tenantId: actor.tenantId,
          actorId: actor.actorId,
          caseId,
          capability: COUNSELING_CAPABILITY.CASE_REASSIGN,
          operation: 'counseling.case.reassign',
          requireAssignment: false,
        },
      );
      const prior = await tx.counseling_case_assignments.findFirst({
        where: { tenant_id: actor.tenantId, intent_id: dto.intent_id },
      });
      if (prior) {
        if (prior.request_digest !== digest) throw intentConflict();
        return toAssignmentDto(prior);
      }
      const current = await tx.counseling_case_assignments.findFirst({
        where: {
          tenant_id: actor.tenantId,
          case_id: found.id,
          effective_to: null,
        },
      });
      if (
        !current ||
        current.professional_principal_id !== dto.from_principal_id
      ) {
        throw versionConflict();
      }
      const inSchool = await isStaffInSchool(
        tx,
        actor.tenantId,
        found.organization_id,
        dto.to_principal_id,
      );
      if (!inSchool) throw assigneeNotInSchool();
      const now = new Date();
      const closed = await tx.counseling_case_assignments.updateMany({
        where: {
          tenant_id: actor.tenantId,
          id: current.id,
          effective_to: null,
        },
        data: { effective_to: now },
      });
      if (closed.count !== 1) throw versionConflict();
      // The outgoing assignee's live shares end with their interval (FR-006).
      const withdrawn = await withdrawSupportShares(
        tx,
        actor.tenantId,
        found.id,
        dto.from_principal_id,
        now,
      );
      const row = await tx.counseling_case_assignments.create({
        data: {
          tenant_id: actor.tenantId,
          organization_id: found.organization_id,
          case_id: found.id,
          professional_principal_id: dto.to_principal_id,
          effective_from: now,
          assigned_by: actor.actorId,
          intent_id: dto.intent_id,
          request_digest: digest,
        },
      });
      await this.audit.logAwait(
        {
          tenantId: actor.tenantId,
          userId: actor.actorId,
          action: 'UPDATE',
          resourceType: RESOURCE,
          changes: counselingAuditFact({
            category: 'case',
            scope: 'case.reassigned',
            purpose: COUNSELING_CAPABILITY.CASE_REASSIGN,
            extra: {
              reason_code: dto.reason_code,
              shares_withdrawn: withdrawn,
            },
          }),
        },
        { tx },
      );
      return toAssignmentDto(row);
    });
  }
}
