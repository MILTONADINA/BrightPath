import { Injectable } from '@nestjs/common';
import { AuditService } from '../audit/audit.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { PrismaService } from '../prisma/prisma.service';
import { recordAdmissionFact } from './admissions-fact.helper';
import { FileAppealDto, ResolveAppealDto } from './dto/appeal.dto';
import {
  admissionsNotFound,
  AdmissionsSchoolScope,
} from './admissions-school-scope.helper';
import {
  appealConflict,
  appealFileReplayOrConflict,
  appealResolveReplayOrConflict,
  AppealView,
  reviewerConflicted,
  toAppealView,
} from './admissions-appeal-helper';
import { isUniqueViolation } from './admissions-write-error.helper';

/**
 * BP-APPLICATION-APPEAL-001 (FR-011). An appeal is a separate record against one
 * decision. Filing it writes no admission, rejection, offer or enrolment, and
 * resolving it cannot rewrite the decision (immutable). The resolver must be a
 * different person from the decision-maker and from whoever filed the appeal.
 */
@Injectable()
export class AdmissionsAppealService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly scope: AdmissionsSchoolScope,
  ) {}

  async fileAppeal(
    tenantId: string,
    decisionId: string,
    dto: FileAppealDto,
    actorId: string,
  ): Promise<AppealView> {
    await this.scope.assert(
      tenantId,
      actorId,
      dto.organization_id,
      'admissions.appeal_file',
      'Decision not found.',
    );
    const replay = await this.findByIntent(tenantId, dto.intent_id);
    if (replay) return appealFileReplayOrConflict(replay, decisionId, dto);

    const decision = await this.prisma.admission_decisions.findFirst({
      where: {
        id: decisionId,
        tenant_id: tenantId,
        organization_id: dto.organization_id,
      },
      select: { id: true, application_id: true },
    });
    if (!decision) throw admissionsNotFound('Decision not found.');

    try {
      return await this.prisma.$transaction(async (tx) => {
        const row = await tx.admission_appeals.create({
          data: {
            tenant_id: tenantId,
            organization_id: dto.organization_id,
            application_id: decision.application_id,
            decision_id: decision.id,
            filed_by: actorId,
            filed_reason: dto.reason,
            intent_id: dto.intent_id,
          },
        });
        await recordAdmissionFact(
          tx,
          this.audit,
          {
            tenantId,
            userId: actorId,
            action: 'CREATE',
            resourceType: 'AdmissionAppeal',
            resourceId: row.id,
            schoolId: dto.organization_id,
            changes: { appeal_state: 'PENDING' },
          },
          'ADMISSION_APPEAL_FILED',
        );
        return toAppealView(row);
      });
    } catch (error) {
      if (isUniqueViolation(error)) {
        const winner = await this.findByIntent(tenantId, dto.intent_id);
        if (winner) return appealFileReplayOrConflict(winner, decisionId, dto);
        throw new DomainException(
          ErrorCode.ADMISSIONS_APPEAL_DUPLICATE,
          'A pending appeal already exists for this decision.',
        );
      }
      throw error;
    }
  }

  async resolveAppeal(
    tenantId: string,
    appealId: string,
    dto: ResolveAppealDto,
    resolverId: string,
  ): Promise<AppealView> {
    await this.scope.assert(
      tenantId,
      resolverId,
      dto.organization_id,
      'admissions.appeal_resolve',
      'Appeal not found.',
    );
    const replay = await this.findByIntent(tenantId, dto.intent_id);
    if (replay) return appealResolveReplayOrConflict(replay, appealId, dto);

    const appeal = await this.prisma.admission_appeals.findFirst({
      where: {
        id: appealId,
        tenant_id: tenantId,
        organization_id: dto.organization_id,
      },
    });
    if (!appeal) throw admissionsNotFound('Appeal not found.');
    const decision = await this.prisma.admission_decisions.findFirst({
      where: { id: appeal.decision_id, tenant_id: tenantId },
      select: { decided_by: true },
    });
    if (!decision) throw admissionsNotFound('Appeal not found.');
    if (resolverId === decision.decided_by || resolverId === appeal.filed_by) {
      throw reviewerConflicted();
    }
    if (appeal.appeal_state !== 'PENDING') {
      throw appealConflict('The appeal is already resolved.');
    }

    return this.prisma.$transaction(async (tx) => {
      const moved = await tx.admission_appeals.updateMany({
        where: {
          id: appealId,
          tenant_id: tenantId,
          organization_id: dto.organization_id,
          appeal_state: 'PENDING',
        },
        data: {
          appeal_state: 'RESOLVED',
          resolution: dto.resolution,
          resolution_reason: dto.reason,
          resolved_by: resolverId,
          resolved_at: new Date(),
        },
      });
      if (moved.count !== 1) {
        throw appealConflict('The appeal changed while it was being resolved.');
      }
      await recordAdmissionFact(
        tx,
        this.audit,
        {
          tenantId,
          userId: resolverId,
          action: 'UPDATE',
          resourceType: 'AdmissionAppeal',
          resourceId: appealId,
          schoolId: dto.organization_id,
          changes: { appeal_state: 'RESOLVED', resolution: dto.resolution },
        },
        'ADMISSION_APPEAL_RESOLVED',
      );
      const current = await tx.admission_appeals.findFirst({
        where: { id: appealId, tenant_id: tenantId },
      });
      if (!current) throw admissionsNotFound('Appeal not found.');
      return toAppealView(current);
    });
  }

  private findByIntent(tenantId: string, intentId: string) {
    return this.prisma.admission_appeals.findFirst({
      where: { tenant_id: tenantId, intent_id: intentId },
    });
  }
}
