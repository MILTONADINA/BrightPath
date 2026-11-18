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
import { safetyDigest, toSafetyDto } from './counseling-support-plan.helper';
import { SafetyActionDto, SafetyActionRecordDto } from './dto/support-plan.dto';
import { counselingAuditFact } from './counseling-audit-fact.helper';

const RESOURCE = 'CounselingSafetyAction';

/**
 * Authorized safety action (FR-006). Needs the safety capability and a current
 * assignment. It reads no share row, so a withdrawn or revoked share never
 * suppresses it; it is audited in the same transaction.
 */
@Injectable()
export class CounselingSafetyActionService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly capability: CounselingCapabilityService,
  ) {}

  async record(
    actor: CounselingActor,
    caseId: string,
    dto: SafetyActionDto,
  ): Promise<SafetyActionRecordDto> {
    const digest = safetyDigest(caseId, dto);
    try {
      return await this.write(actor, caseId, dto, digest);
    } catch (err) {
      if (!isUniqueViolation(err)) throw err;
      // A concurrent record committed first: replay it, or refuse a different one.
      return this.write(actor, caseId, dto, digest).catch((retry) => {
        if (isUniqueViolation(retry)) throw intentConflict();
        throw retry;
      });
    }
  }

  private write(
    actor: CounselingActor,
    caseId: string,
    dto: SafetyActionDto,
    digest: string,
  ): Promise<SafetyActionRecordDto> {
    return this.prisma.$transaction(async (tx) => {
      const found = await requireCaseAccess(
        tx,
        { capability: this.capability, audit: this.audit },
        {
          tenantId: actor.tenantId,
          actorId: actor.actorId,
          caseId,
          capability: COUNSELING_CAPABILITY.SAFETY_ACT,
          operation: 'counseling.safety.act',
        },
      );
      const prior = await tx.counseling_safety_actions.findFirst({
        where: { tenant_id: actor.tenantId, intent_id: dto.intent_id },
      });
      if (prior) {
        if (prior.request_digest !== digest) throw intentConflict();
        return toSafetyDto(prior);
      }
      const row = await tx.counseling_safety_actions.create({
        data: {
          tenant_id: actor.tenantId,
          organization_id: found.organization_id,
          case_id: found.id,
          action_code: dto.action_code,
          recipient_principal_id: dto.recipient_principal_id,
          performed_by: actor.actorId,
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
          changes: counselingAuditFact({
            category: 'safety_action',
            scope: 'safety_action.recorded',
            purpose: COUNSELING_CAPABILITY.SAFETY_ACT,
          }),
        },
        { tx },
      );
      return toSafetyDto(row);
    });
  }
}
