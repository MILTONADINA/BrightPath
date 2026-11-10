import { Injectable } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { AuditService } from '../audit/audit.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { PrismaService } from '../prisma/prisma.service';
import type { RecordRecruitmentAccommodationDto } from './recruitment-assessment.dto';
import { reloadApplication } from './recruitment-application-write.helper';
import {
  intentDigest,
  type RequisitionActor,
} from './recruitment-requisition-model.helper';

export const ACCOMMODATION_OPERATION = 'accommodation.record';

/**
 * BPA-RECRUITMENT reasonable accommodation for an application (FR-005). The
 * record lives in its own table with its own audience. The response carries the
 * reference only, never the note, so the text is not echoed into other views.
 */
@Injectable()
export class RecruitmentAccommodationsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async record(
    actor: RequisitionActor,
    applicationId: string,
    dto: RecordRecruitmentAccommodationDto,
  ) {
    const digest = intentDigest(ACCOMMODATION_OPERATION, applicationId, {
      note: dto.note,
    });
    try {
      const row = await this.prisma.$transaction((tx) =>
        this.write(tx, actor, applicationId, dto, digest),
      );
      return projectReference(row);
    } catch (error) {
      if ((error as { code?: string }).code !== 'P2002') throw error;
      const winner = await this.prisma.recruitment_accommodations.findFirst({
        where: { tenant_id: actor.tenantId, intent_id: dto.intent_id },
      });
      if (
        !winner ||
        winner.digest !== digest ||
        winner.application_id !== applicationId
      ) {
        throw new DomainException(
          ErrorCode.RECRUITMENT_INTENT_CONFLICT,
          'This intent was already used for a different accommodation',
        );
      }
      return projectReference(winner);
    }
  }

  private async write(
    tx: Prisma.TransactionClient,
    actor: RequisitionActor,
    applicationId: string,
    dto: RecordRecruitmentAccommodationDto,
    digest: string,
  ) {
    const prior = await tx.recruitment_accommodations.findFirst({
      where: { tenant_id: actor.tenantId, intent_id: dto.intent_id },
    });
    if (prior) {
      if (prior.digest === digest && prior.application_id === applicationId) {
        return prior;
      }
      throw new DomainException(
        ErrorCode.RECRUITMENT_INTENT_CONFLICT,
        'This intent was already used for a different accommodation',
      );
    }
    const application = await reloadApplication(tx, actor, applicationId);
    const created = await tx.recruitment_accommodations.create({
      data: {
        tenant_id: actor.tenantId,
        organization_id: application.organization_id,
        application_id: applicationId,
        note: dto.note,
        recorded_by_user_id: actor.userId,
        intent_id: dto.intent_id,
        digest,
      },
    });
    await this.audit.logAwait(
      {
        tenantId: actor.tenantId,
        userId: actor.userId,
        action: 'CREATE',
        resourceType: 'recruitment_accommodation',
        resourceId: created.id,
      },
      { tx },
    );
    return created;
  }
}

function projectReference(row: {
  id: string;
  application_id: string;
  recorded_at: Date;
}) {
  return {
    id: row.id,
    application_id: row.application_id,
    recorded_at: row.recorded_at.toISOString(),
  };
}
