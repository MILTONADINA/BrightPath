import { Injectable } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { AuditService } from '../audit/audit.service';
import { PrismaService } from '../prisma/prisma.service';
import type {
  CorrectRecruitmentApplicationDto,
  WithdrawRecruitmentApplicationDto,
} from './recruitment-application.dto';
import { assertFileReferencesUsable } from './recruitment-application-file.helper';
import { runApplicationIntent } from './recruitment-application-intent.helper';
import {
  APPLICATION_STATUS,
  applicationContactHash,
  type ApplicationRow,
} from './recruitment-application-model.helper';
import { reloadApplication } from './recruitment-application-write.helper';
import { RecruitmentFileContract } from './recruitment-file-contract';
import {
  appendCorrectionVersion,
  RECRUITMENT_REFUSAL,
  screenApplicationFields,
} from './recruitment-policy.helper';
import { recruitmentRefusal } from './recruitment-refusal.helper';
import {
  intentDigest,
  type RequisitionActor,
} from './recruitment-requisition-model.helper';

/**
 * BPA-RECRUITMENT application versions (features/feature-32-recruitment.md
 * FR-011, FR-013). A correction appends a version over the exact version the
 * actor saw: the superseded version is kept in the append-only history, so the
 * original evidence is retained. A withdrawal stops processing and deletes
 * nothing. Both are idempotent by intent_id and write their audit row in the
 * same transaction. Neither creates an account, offer, role or message.
 */
@Injectable()
export class RecruitmentApplicationVersionsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly files: RecruitmentFileContract,
  ) {}

  correct(
    actor: RequisitionActor,
    applicationId: string,
    dto: CorrectRecruitmentApplicationDto,
  ) {
    const digest = intentDigest('application.correct', applicationId, {
      expected_version: dto.expected_version,
      fields: dto.fields,
    });
    return runApplicationIntent(
      this.prisma,
      this.audit,
      actor,
      {
        intentId: dto.intent_id,
        operation: 'application.correct',
        applicationId,
        digest,
      },
      (tx) => this.appendVersion(tx, actor, applicationId, dto),
    );
  }

  withdraw(
    actor: RequisitionActor,
    applicationId: string,
    dto: WithdrawRecruitmentApplicationDto,
  ) {
    const digest = intentDigest('application.withdraw', applicationId, {});
    return runApplicationIntent(
      this.prisma,
      this.audit,
      actor,
      {
        intentId: dto.intent_id,
        operation: 'application.withdraw',
        applicationId,
        digest,
      },
      async (tx) => {
        const current = await reloadApplication(tx, actor, applicationId);
        await this.moveFrom(tx, actor, current, {
          status: APPLICATION_STATUS.WITHDRAWN,
          withdrawn_at: new Date(),
        });
        return reloadApplication(tx, actor, applicationId);
      },
    );
  }

  private async appendVersion(
    tx: Prisma.TransactionClient,
    actor: RequisitionActor,
    applicationId: string,
    dto: CorrectRecruitmentApplicationDto,
  ): Promise<ApplicationRow> {
    const current = await reloadApplication(tx, actor, applicationId);
    if (current.status === APPLICATION_STATUS.WITHDRAWN) {
      throw recruitmentRefusal({
        ok: false,
        reason: RECRUITMENT_REFUSAL.APPLICATION_WITHDRAWN,
      });
    }
    if (dto.expected_version !== current.version) {
      throw recruitmentRefusal({
        ok: false,
        reason: RECRUITMENT_REFUSAL.APPLICATION_VERSION_CONFLICT,
      });
    }
    const screen = screenApplicationFields(dto.fields);
    if (!screen.verdict.ok) throw recruitmentRefusal(screen.verdict);
    await assertFileReferencesUsable(
      this.files,
      actor,
      current.organization_id,
      screen.accepted,
    );
    const next = appendCorrectionVersion(current);
    await tx.recruitment_application_versions.create({
      data: {
        tenant_id: actor.tenantId,
        organization_id: current.organization_id,
        application_id: current.id,
        version: current.version,
        fields: current.fields as Prisma.InputJsonObject,
        superseded_by_user_id: actor.userId,
      },
    });
    await this.moveFrom(tx, actor, current, {
      version: next.version,
      fields: screen.accepted as Prisma.InputJsonObject,
      contact_hash: applicationContactHash(screen.accepted),
      status: APPLICATION_STATUS.CORRECTED,
    });
    return reloadApplication(tx, actor, applicationId);
  }

  /** Compare-and-set on the version the caller read: a concurrent change makes the loser refuse. */
  private async moveFrom(
    tx: Prisma.TransactionClient,
    actor: RequisitionActor,
    current: ApplicationRow,
    data: Prisma.recruitment_applicationsUpdateManyMutationInput,
  ): Promise<void> {
    const moved = await tx.recruitment_applications.updateMany({
      where: {
        id: current.id,
        tenant_id: actor.tenantId,
        organization_id: current.organization_id,
        version: current.version,
        status: { not: APPLICATION_STATUS.WITHDRAWN },
      },
      data,
    });
    if (moved.count !== 1) {
      throw recruitmentRefusal({
        ok: false,
        reason:
          current.status === APPLICATION_STATUS.WITHDRAWN
            ? RECRUITMENT_REFUSAL.APPLICATION_WITHDRAWN
            : RECRUITMENT_REFUSAL.APPLICATION_VERSION_CONFLICT,
      });
    }
  }
}
