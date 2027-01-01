import { Injectable } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { AuditService } from '../audit/audit.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { PrismaService } from '../prisma/prisma.service';
import type { RecordRecruitmentAppealDto } from './recruitment-appeal.dto';
import {
  DEFAULT_RECRUITMENT_PAGE,
  type RecruitmentPageQueryDto,
} from './recruitment-page.dto';
import { appealRetainsOriginal } from './recruitment-policy.helper';
import {
  intentDigest,
  type RequisitionActor,
} from './recruitment-requisition-model.helper';
import { callerCursorArgs } from '../common/keyset-pagination.helper';

const APPEAL_OPERATION = 'appeal.record';

interface AppealRow {
  id: string;
  decision_id: string;
  application_id: string;
  kind: string;
  statement: string;
  original_evidence_digest: string;
  original_outcome: string;
  digest: string;
  recorded_at: Date;
}

function projectAppeal(row: AppealRow) {
  const retained = appealRetainsOriginal({
    decisionId: row.decision_id,
    evidenceDigest: row.original_evidence_digest,
  });
  return {
    id: row.id,
    application_id: row.application_id,
    decision_id: retained.decisionId,
    kind: row.kind,
    statement: row.statement,
    original_retained: retained.originalRetained,
    original_evidence_digest: retained.evidenceDigest,
    original_outcome: row.original_outcome,
    recorded_at: row.recorded_at.toISOString(),
  };
}

/**
 * BPA-RECRUITMENT appeal and correction requests on a decision
 * (features/feature-32-recruitment.md FR-018). The appeal is appended beside the
 * decision and copies its outcome and evidence digest, so the original decision
 * and evidence are retained and never replaced. Recording an appeal issues no
 * offer, converts no employment, creates no grant and sends no notification.
 */
@Injectable()
export class RecruitmentAppealsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async record(
    actor: RequisitionActor,
    decisionId: string,
    dto: RecordRecruitmentAppealDto,
  ) {
    const digest = intentDigest(APPEAL_OPERATION, decisionId, {
      kind: dto.kind,
      statement: dto.statement,
    });
    try {
      const row = await this.prisma.$transaction((tx) =>
        this.write(tx, actor, decisionId, dto, digest),
      );
      return projectAppeal(row);
    } catch (error) {
      if ((error as { code?: string }).code !== 'P2002') throw error;
      const winner = await this.prisma.recruitment_appeals.findFirst({
        where: { tenant_id: actor.tenantId, intent_id: dto.intent_id },
      });
      if (!winner) throw error;
      return projectAppeal(this.replayOf(winner, decisionId, digest));
    }
  }

  async list(
    actor: RequisitionActor,
    decisionId: string,
    query: RecruitmentPageQueryDto,
  ) {
    const decision = await this.scopedDecision(this.prisma, actor, decisionId);
    const limit = Math.min(query.limit ?? DEFAULT_RECRUITMENT_PAGE, 100);
    const rows = await this.prisma.recruitment_appeals.findMany({
      where: {
        tenant_id: actor.tenantId,
        organization_id: decision.organization_id,
        decision_id: decision.id,
      },
      orderBy: { id: 'asc' },
      take: limit + 1,
      ...callerCursorArgs(query.after),
    });
    const page = rows.slice(0, limit);
    return {
      data: page.map(projectAppeal),
      pagination: 'LIVE_KEYSET' as const,
      has_more: rows.length > limit,
      next_after: rows.length > limit ? page[page.length - 1].id : null,
    };
  }

  private replayOf(row: AppealRow, decisionId: string, digest: string) {
    if (row.digest !== digest || row.decision_id !== decisionId) {
      throw new DomainException(
        ErrorCode.RECRUITMENT_INTENT_CONFLICT,
        'This intent was already used for a different appeal',
      );
    }
    return row;
  }

  private async scopedDecision(
    db: Pick<Prisma.TransactionClient, 'recruitment_decisions'>,
    actor: RequisitionActor,
    decisionId: string,
  ) {
    const decision = await db.recruitment_decisions.findFirst({
      where: {
        id: decisionId,
        tenant_id: actor.tenantId,
        ...(actor.scope.tenantWide
          ? {}
          : { organization_id: { in: actor.scope.organizationIds } }),
      },
    });
    if (!decision) {
      throw new DomainException(
        ErrorCode.RESOURCE_NOT_FOUND,
        'Decision not found',
      );
    }
    return decision;
  }

  private async write(
    tx: Prisma.TransactionClient,
    actor: RequisitionActor,
    decisionId: string,
    dto: RecordRecruitmentAppealDto,
    digest: string,
  ): Promise<AppealRow> {
    const prior = await tx.recruitment_appeals.findFirst({
      where: { tenant_id: actor.tenantId, intent_id: dto.intent_id },
    });
    if (prior) return this.replayOf(prior, decisionId, digest);
    const decision = await this.scopedDecision(tx, actor, decisionId);
    const retained = appealRetainsOriginal({
      decisionId: decision.id,
      evidenceDigest: decision.evidence_digest,
    });
    const created = await tx.recruitment_appeals.create({
      data: {
        tenant_id: actor.tenantId,
        organization_id: decision.organization_id,
        application_id: decision.application_id,
        decision_id: retained.decisionId,
        kind: dto.kind,
        statement: dto.statement,
        original_evidence_digest: retained.evidenceDigest,
        original_outcome: decision.outcome,
        intent_id: dto.intent_id,
        digest,
        recorded_by_user_id: actor.userId,
      },
    });
    await this.audit.logAwait(
      {
        tenantId: actor.tenantId,
        userId: actor.userId,
        action: 'CREATE',
        resourceType: 'recruitment_appeal',
        resourceId: created.id,
        schoolId: decision.organization_id,
      },
      { tx },
    );
    return created;
  }
}
