import { Injectable } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { AuditService } from '../audit/audit.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { PrismaService } from '../prisma/prisma.service';
import type { SubmitRecruitmentApplicationDto } from './recruitment-application.dto';
import { assertFileReferencesUsable } from './recruitment-application-file.helper';
import { RecruitmentFileContract } from './recruitment-file-contract';
import {
  APPLICATION_OPERATION,
  applicationContactHash,
  applicationIntentDigest,
  projectApplication,
  type ApplicationRow,
} from './recruitment-application-model.helper';
import {
  reloadApplication,
  replayApplicationIntent,
} from './recruitment-application-write.helper';
import {
  scopedRequisitionWhere,
  type RequisitionActor,
} from './recruitment-requisition-model.helper';
import {
  decideSubmission,
  RECRUITMENT_REFUSAL,
  screenApplicationFields,
} from './recruitment-policy.helper';

/**
 * BPA-RECRUITMENT application submission (features/feature-32-recruitment.md
 * FR-011, FR-012, FR-014). Staff record an application against the exact
 * PUBLISHED requisition. The write creates the application, its intent row and
 * its audit row only: no account, employee, offer, payee, role or message
 * (SUBMISSION_SIDE_EFFECTS). Matching contacts raise a duplicate-review flag and
 * never merge applicants.
 */
@Injectable()
export class RecruitmentApplicationsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly files: RecruitmentFileContract,
  ) {}

  async submit(
    actor: RequisitionActor,
    requisitionId: string,
    dto: SubmitRecruitmentApplicationDto,
  ) {
    const digest = applicationIntentDigest(requisitionId, dto.fields);
    try {
      const row = await this.prisma.$transaction((tx) =>
        this.write(tx, actor, requisitionId, dto, digest),
      );
      return projectApplication(row);
    } catch (error) {
      if ((error as { code?: string }).code !== 'P2002') throw error;
      const row = await replayApplicationIntent(
        this.prisma,
        actor,
        dto.intent_id,
        digest,
      );
      return projectApplication(row);
    }
  }

  private async write(
    tx: Prisma.TransactionClient,
    actor: RequisitionActor,
    requisitionId: string,
    dto: SubmitRecruitmentApplicationDto,
    digest: string,
  ): Promise<ApplicationRow> {
    const prior = await tx.recruitment_application_intents.findFirst({
      where: { tenant_id: actor.tenantId, intent_id: dto.intent_id },
      select: { intent_id: true, digest: true, application_id: true },
    });
    if (prior) {
      const replay = decideSubmission({
        intentId: dto.intent_id,
        digest,
        prior: [
          {
            intentId: prior.intent_id,
            digest: prior.digest,
            applicationId: prior.application_id,
          },
        ],
        contactMatchCount: 0,
      });
      if (replay.kind === 'mismatch') {
        throw new DomainException(
          ErrorCode.RECRUITMENT_APPLICATION_REPLAY_MISMATCH,
          'This intent was already used for a different application',
        );
      }
      if (replay.kind === 'replay') {
        return reloadApplication(tx, actor, replay.applicationId);
      }
    }

    const requisition = await tx.recruitment_requisitions.findFirst({
      where: scopedRequisitionWhere(actor, requisitionId),
      select: { organization_id: true, status: true, revision: true },
    });
    if (!requisition) {
      throw new DomainException(
        ErrorCode.RESOURCE_NOT_FOUND,
        'Requisition not found',
      );
    }
    if (requisition.status !== 'published') {
      throw new DomainException(
        ErrorCode.RECRUITMENT_REQUISITION_NOT_PUBLISHED,
        'The requisition is not published',
      );
    }
    const screen = screenApplicationFields(dto.fields);
    if (!screen.verdict.ok) {
      throw new DomainException(
        ErrorCode.RECRUITMENT_APPLICATION_FIELD_NOT_PERMITTED,
        RECRUITMENT_REFUSAL.APPLICATION_FIELD_NOT_PERMITTED,
      );
    }
    await assertFileReferencesUsable(
      this.files,
      actor,
      requisition.organization_id,
      screen.accepted,
    );
    const contactHash = applicationContactHash(screen.accepted);
    const contactMatchCount = contactHash
      ? await tx.recruitment_applications.count({
          where: {
            tenant_id: actor.tenantId,
            requisition_id: requisitionId,
            contact_hash: contactHash,
          },
        })
      : 0;
    const decision = decideSubmission({
      intentId: dto.intent_id,
      digest,
      prior: [],
      contactMatchCount,
    });
    if (decision.kind !== 'create') {
      throw new DomainException(
        ErrorCode.RECRUITMENT_APPLICATION_REPLAY_MISMATCH,
        'The application could not be created',
      );
    }

    const created = await tx.recruitment_applications.create({
      data: {
        tenant_id: actor.tenantId,
        organization_id: requisition.organization_id,
        requisition_id: requisitionId,
        requisition_revision: requisition.revision,
        fields: screen.accepted as Prisma.InputJsonObject,
        contact_hash: contactHash,
        duplicate_review_flag: decision.duplicateReviewFlag,
        submitted_by_user_id: actor.userId,
      },
    });
    await tx.recruitment_application_intents.create({
      data: {
        tenant_id: actor.tenantId,
        organization_id: requisition.organization_id,
        intent_id: dto.intent_id,
        operation: APPLICATION_OPERATION,
        digest,
        application_id: created.id,
        actor_user_id: actor.userId,
      },
    });
    await this.audit.logAwait(
      {
        tenantId: actor.tenantId,
        userId: actor.userId,
        action: 'CREATE',
        resourceType: 'recruitment_application',
        resourceId: created.id,
      },
      { tx },
    );
    return created;
  }
}
