import { Injectable } from '@nestjs/common';
import { AuditService } from '../audit/audit.service';
import { EncryptionService } from '../common/encryption.service';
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
  versionConflict,
} from './counseling-case-notes.helper';
import { planDigest, toPlanDto } from './counseling-support-plan.helper';
import { SupportPlanDto, UpsertSupportPlanDto } from './dto/support-plan.dto';
import { counselingAuditFact } from './counseling-audit-fact.helper';

const RESOURCE = 'CounselingSupportPlan';

/**
 * Support plan versions (FR-006). Saving a plan needs the plan capability and a
 * current assignment; the plan is append-only, so each save is a new version
 * against the base the caller edited. Goals are encrypted at rest.
 */
@Injectable()
export class CounselingSupportPlanService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly encryption: EncryptionService,
    private readonly audit: AuditService,
    private readonly capability: CounselingCapabilityService,
  ) {}

  async upsertPlan(
    actor: CounselingActor,
    caseId: string,
    dto: UpsertSupportPlanDto,
  ): Promise<SupportPlanDto> {
    const digest = planDigest(caseId, dto);
    try {
      return await this.writePlan(actor, caseId, dto, digest);
    } catch (err) {
      if (!isUniqueViolation(err)) throw err;
      // A concurrent save took the next version: replay this intent, or 409.
      return this.writePlan(actor, caseId, dto, digest).catch((retry) => {
        if (isUniqueViolation(retry)) throw versionConflict();
        throw retry;
      });
    }
  }

  private writePlan(
    actor: CounselingActor,
    caseId: string,
    dto: UpsertSupportPlanDto,
    digest: string,
  ): Promise<SupportPlanDto> {
    return this.prisma.$transaction(async (tx) => {
      const found = await requireCaseAccess(
        tx,
        { capability: this.capability, audit: this.audit },
        {
          tenantId: actor.tenantId,
          actorId: actor.actorId,
          caseId,
          capability: COUNSELING_CAPABILITY.PLAN_WRITE,
          operation: 'counseling.plan.upsert',
        },
      );
      const prior = await tx.counseling_support_plans.findFirst({
        where: { tenant_id: actor.tenantId, intent_id: dto.intent_id },
      });
      if (prior) {
        if (prior.request_digest !== digest) throw intentConflict();
        const goals: unknown = JSON.parse(
          this.encryption.decrypt(prior.goals_encrypted),
        );
        return toPlanDto(found.id, prior.version, goals as string[]);
      }
      const latest = await tx.counseling_support_plans.findFirst({
        where: { tenant_id: actor.tenantId, case_id: found.id },
        orderBy: { version: 'desc' },
      });
      const current = latest?.version ?? 0;
      if (dto.base_version !== undefined && dto.base_version !== current) {
        throw versionConflict();
      }
      const row = await tx.counseling_support_plans.create({
        data: {
          tenant_id: actor.tenantId,
          organization_id: found.organization_id,
          case_id: found.id,
          version: current + 1,
          goals_encrypted: this.encryption.encrypt(JSON.stringify(dto.goals)),
          authored_by: actor.actorId,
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
            category: 'support_plan',
            scope: 'support_plan.version.saved',
            purpose: COUNSELING_CAPABILITY.PLAN_WRITE,
            extra: { version: row.version },
          }),
        },
        { tx },
      );
      return toPlanDto(found.id, row.version, dto.goals);
    });
  }
}
