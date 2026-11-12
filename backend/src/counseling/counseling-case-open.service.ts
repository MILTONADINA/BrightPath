import { Injectable } from '@nestjs/common';
import { AuditService } from '../audit/audit.service';
import { PrismaService } from '../prisma/prisma.service';
import { CounselingActor } from './counseling-actor';
import {
  COUNSELING_CAPABILITY,
  CounselingCapabilityService,
} from './counseling-capability.service';
import {
  assigneeNotInSchool,
  caseOpenDenied,
  isStaffInSchool,
  openCaseDigest,
  toCaseSummary,
} from './counseling-case-open.helper';
import {
  intentConflict,
  isUniqueViolation,
  versionConflict,
} from './counseling-case-notes.helper';
import { referralNotFound } from './counseling-referral.helper';
import { CaseSummaryDto, OpenCaseDto } from './dto/case-open.dto';
import { counselingAuditFact } from './counseling-audit-fact.helper';

const RESOURCE = 'CounselingCase';

/**
 * Opens the one case of a referral (FR-004). Needs the open capability for the
 * referral's school and an assignee who is staff of that school. Intent-bound
 * and audited in the same transaction. A role label never opens a case.
 */
@Injectable()
export class CounselingCaseOpenService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly capability: CounselingCapabilityService,
  ) {}

  async openCase(
    actor: CounselingActor,
    referralId: string,
    dto: OpenCaseDto,
  ): Promise<CaseSummaryDto> {
    const digest = openCaseDigest(referralId, dto);
    try {
      return await this.writeOpen(actor, referralId, dto, digest);
    } catch (err) {
      if (!isUniqueViolation(err)) throw err;
      // A concurrent open committed first: replay it, or 409 for a second case.
      return this.writeOpen(actor, referralId, dto, digest).catch((retry) => {
        if (isUniqueViolation(retry)) throw versionConflict();
        throw retry;
      });
    }
  }

  private writeOpen(
    actor: CounselingActor,
    referralId: string,
    dto: OpenCaseDto,
    digest: string,
  ): Promise<CaseSummaryDto> {
    return this.prisma.$transaction(async (tx) => {
      const referral = await tx.counseling_referrals.findFirst({
        where: { tenant_id: actor.tenantId, id: referralId },
        select: { id: true, organization_id: true },
      });
      const granted = referral
        ? await this.capability.has(
            actor.tenantId,
            referral.organization_id,
            actor.actorId,
            COUNSELING_CAPABILITY.CASE_OPEN,
          )
        : false;
      if (!referral || !granted) {
        this.audit.log(caseOpenDenied(actor, 'counseling.case.open'));
        throw referralNotFound();
      }
      const prior = await tx.counseling_cases.findFirst({
        where: { tenant_id: actor.tenantId, intent_id: dto.intent_id },
      });
      if (prior) {
        if (prior.request_digest !== digest) throw intentConflict();
        return toCaseSummary(prior);
      }
      const existing = await tx.counseling_cases.findFirst({
        where: { tenant_id: actor.tenantId, referral_id: referral.id },
        select: { id: true },
      });
      if (existing) throw versionConflict();
      const inSchool = await isStaffInSchool(
        tx,
        actor.tenantId,
        referral.organization_id,
        dto.assignee_principal_id,
      );
      if (!inSchool) throw assigneeNotInSchool();
      const row = await tx.counseling_cases.create({
        data: {
          tenant_id: actor.tenantId,
          organization_id: referral.organization_id,
          referral_id: referral.id,
          lifecycle_state: 'open',
          intent_id: dto.intent_id,
          request_digest: digest,
        },
      });
      await tx.counseling_case_assignments.create({
        data: {
          tenant_id: actor.tenantId,
          organization_id: referral.organization_id,
          case_id: row.id,
          professional_principal_id: dto.assignee_principal_id,
          assigned_by: actor.actorId,
        },
      });
      await this.audit.logAwait(
        {
          tenantId: actor.tenantId,
          userId: actor.actorId,
          action: 'CREATE',
          resourceType: RESOURCE,
          changes: counselingAuditFact({
            category: 'case',
            scope: 'case.opened',
            purpose: COUNSELING_CAPABILITY.CASE_OPEN,
          }),
        },
        { tx },
      );
      return toCaseSummary(row);
    });
  }
}
