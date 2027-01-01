import { Injectable } from '@nestjs/common';
import { AuditService } from '../audit/audit.service';
import { PrismaService } from '../prisma/prisma.service';
import { reloadApplication } from './recruitment-application-write.helper';
import { APPLICATION_STATUS } from './recruitment-application-model.helper';
import { runCheckIntent } from './recruitment-check-intent.helper';
import { moveCheckDispute } from './recruitment-check-dispute.helper';
import {
  CHECK_OPERATION,
  checkIntentDigest,
  DISPUTE_STATE,
  projectCheck,
} from './recruitment-check-model.helper';
import type {
  DisputeRecruitmentCheckDto,
  RecordRecruitmentCheckDto,
  ResolveRecruitmentCheckDisputeDto,
} from './recruitment-check.dto';
import {
  DEFAULT_RECRUITMENT_PAGE,
  type RecruitmentPageQueryDto,
} from './recruitment-page.dto';
import { RECRUITMENT_REFUSAL } from './recruitment-policy.helper';
import { recruitmentRefusal } from './recruitment-refusal.helper';
import type { RequisitionActor } from './recruitment-requisition-model.helper';
import { callerCursorArgs } from '../common/keyset-pagination.helper';

/**
 * BPA-RECRUITMENT reference, background and safeguarding checks
 * (features/feature-32-recruitment.md FR-006). A check needs a legal basis,
 * carries a verified-source flag and recorded relevance, and sits in a
 * restricted audience. A disputed source is excluded from the decision evidence
 * until the dispute process allows it again. Every mutation is idempotent by
 * intent_id with its audit row in the same transaction.
 */
@Injectable()
export class RecruitmentChecksService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async record(
    actor: RequisitionActor,
    applicationId: string,
    dto: RecordRecruitmentCheckDto,
  ) {
    const { intent_id, ...payload } = dto;
    const row = await runCheckIntent(
      this.prisma,
      this.audit,
      actor,
      {
        intentId: intent_id,
        operation: CHECK_OPERATION.RECORD,
        digest: checkIntentDigest(
          CHECK_OPERATION.RECORD,
          applicationId,
          payload,
        ),
      },
      async (tx, authorize) => {
        await authorize(
          (await reloadApplication(tx, actor, applicationId)).organization_id,
        );
        const application = await reloadApplication(tx, actor, applicationId);
        if (application.status === APPLICATION_STATUS.WITHDRAWN) {
          throw recruitmentRefusal({
            ok: false,
            reason: RECRUITMENT_REFUSAL.APPLICATION_WITHDRAWN,
          });
        }
        if (!dto.basis) {
          throw recruitmentRefusal({
            ok: false,
            reason: RECRUITMENT_REFUSAL.CHECK_BASIS_REQUIRED,
          });
        }
        return tx.recruitment_checks.create({
          data: {
            tenant_id: actor.tenantId,
            organization_id: application.organization_id,
            application_id: application.id,
            kind: dto.kind,
            basis: dto.basis,
            source_ref: dto.source_ref,
            verified_source: dto.verified_source,
            relevance_note: dto.relevance_note,
            recorded_by_user_id: actor.userId,
          },
        });
      },
    );
    return projectCheck(row);
  }

  async dispute(
    actor: RequisitionActor,
    applicationId: string,
    checkId: string,
    dto: DisputeRecruitmentCheckDto,
  ) {
    const row = await runCheckIntent(
      this.prisma,
      this.audit,
      actor,
      {
        intentId: dto.intent_id,
        operation: CHECK_OPERATION.DISPUTE,
        digest: checkIntentDigest(CHECK_OPERATION.DISPUTE, checkId, {}),
      },
      (tx, authorize) =>
        moveCheckDispute(
          tx,
          actor,
          applicationId,
          checkId,
          [DISPUTE_STATE.NONE, DISPUTE_STATE.RESOLVED_ALLOWED],
          DISPUTE_STATE.OPEN,
          authorize,
        ),
    );
    return projectCheck(row);
  }

  async resolve(
    actor: RequisitionActor,
    applicationId: string,
    checkId: string,
    dto: ResolveRecruitmentCheckDisputeDto,
  ) {
    const row = await runCheckIntent(
      this.prisma,
      this.audit,
      actor,
      {
        intentId: dto.intent_id,
        operation: CHECK_OPERATION.RESOLVE,
        digest: checkIntentDigest(CHECK_OPERATION.RESOLVE, checkId, {
          outcome: dto.outcome,
        }),
      },
      (tx, authorize) =>
        moveCheckDispute(
          tx,
          actor,
          applicationId,
          checkId,
          [DISPUTE_STATE.OPEN],
          dto.outcome === 'allow'
            ? DISPUTE_STATE.RESOLVED_ALLOWED
            : DISPUTE_STATE.UPHELD,
          authorize,
        ),
    );
    return projectCheck(row);
  }

  async list(
    actor: RequisitionActor,
    applicationId: string,
    query: RecruitmentPageQueryDto,
  ) {
    const application = await reloadApplication(
      this.prisma,
      actor,
      applicationId,
    );
    const limit = Math.min(query.limit ?? DEFAULT_RECRUITMENT_PAGE, 100);
    const rows = await this.prisma.recruitment_checks.findMany({
      where: {
        tenant_id: actor.tenantId,
        organization_id: application.organization_id,
        application_id: application.id,
      },
      orderBy: { id: 'asc' },
      take: limit + 1,
      ...callerCursorArgs(query.after),
    });
    const page = rows.slice(0, limit);
    return {
      data: page.map(projectCheck),
      pagination: 'LIVE_KEYSET' as const,
      has_more: rows.length > limit,
      next_after: rows.length > limit ? page[page.length - 1].id : null,
    };
  }
}
