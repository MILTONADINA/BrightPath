import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { AuditService } from '../audit/audit.service';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { RECRUITMENT_REFUSAL } from './recruitment-policy.helper';
import { ErrorCode } from '../common/errors/error-codes';
import {
  assertCompensationOrder,
  contentOf,
  intentDigest,
  mergeContent,
  projectRequisition,
  type RequisitionActor,
  type RequisitionRow,
} from './recruitment-requisition-model.helper';
import {
  approvedPolicyVersion,
  createDraftRow,
  editDraftRow,
  findIntentReplay,
  markPublished,
  publicationVerdict,
  recordIntent,
  refusalException,
  reloadScoped,
} from './recruitment-requisition-write.helper';
import type {
  CreateRecruitmentRequisitionDto,
  EditRecruitmentRequisitionDto,
  PublishRecruitmentRequisitionDto,
} from './recruitment-requisition.dto';

/**
 * BPA-RECRUITMENT requisition versions (features/feature-32-recruitment.md
 * FR-007..FR-009). Every mutation runs in one transaction with its durable
 * intent and its audit row; a refused verdict writes nothing.
 */
@Injectable()
export class RecruitmentRequisitionsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async create(actor: RequisitionActor, dto: CreateRecruitmentRequisitionDto) {
    const { intent_id, organization_id, ...body } = dto;
    const content = mergeContent({}, body);
    assertCompensationOrder(content);
    const payload = { organization_id, ...content };
    const row = await this.runIntent(
      actor,
      { intentId: intent_id, operation: 'requisition.create', payload },
      async (tx) => {
        const policy = await approvedPolicyVersion(
          tx,
          actor.tenantId,
          organization_id,
        );
        const created = await createDraftRow(
          tx,
          actor,
          organization_id,
          content,
          policy,
        );
        await this.auditRow(tx, actor, 'CREATE', created);
        return created;
      },
    );
    return projectRequisition(row);
  }

  async edit(
    actor: RequisitionActor,
    id: string,
    dto: EditRecruitmentRequisitionDto,
  ) {
    const { intent_id, expected_revision, ...body } = dto;
    const payload = { expected_revision, ...body };
    const row = await this.runIntent(
      actor,
      {
        intentId: intent_id,
        operation: 'requisition.edit',
        payload,
        requisitionId: id,
      },
      async (tx) => {
        const current = await reloadScoped(tx, actor, id);
        const content = mergeContent(contentOf(current), body);
        assertCompensationOrder(content);
        const policy = await approvedPolicyVersion(
          tx,
          actor.tenantId,
          current.organization_id,
        );
        const edited = await editDraftRow(
          tx,
          actor,
          current,
          expected_revision,
          content,
          policy,
        );
        await this.auditRow(tx, actor, 'UPDATE', edited);
        return edited;
      },
    );
    return projectRequisition(row);
  }

  async publish(
    actor: RequisitionActor,
    id: string,
    dto: PublishRecruitmentRequisitionDto,
  ) {
    const { intent_id, reviewed_revision } = dto;
    const row = await this.runIntent(
      actor,
      {
        intentId: intent_id,
        operation: 'requisition.publish',
        payload: { reviewed_revision },
        requisitionId: id,
      },
      async (tx) => {
        const current = await reloadScoped(tx, actor, id);
        if (current.status !== 'draft') {
          throw refusalException({
            ok: false,
            reason: RECRUITMENT_REFUSAL.REQUISITION_NOT_DRAFT,
          });
        }
        const policy = await approvedPolicyVersion(
          tx,
          actor.tenantId,
          current.organization_id,
        );
        const verdict = publicationVerdict(
          actor,
          current,
          contentOf(current),
          reviewed_revision,
          policy,
        );
        if (!verdict.ok || policy === null) {
          throw refusalException(
            verdict.ok
              ? {
                  ok: false,
                  reason: RECRUITMENT_REFUSAL.REQUISITION_POLICY_NOT_CONFIGURED,
                }
              : verdict,
          );
        }
        const published = await markPublished(
          tx,
          actor,
          current,
          reviewed_revision,
          policy,
        );
        await this.auditRow(tx, actor, 'UPDATE', published);
        return published;
      },
    );
    return projectRequisition(row);
  }

  /**
   * Durable intent wrapper: a replay returns the requisition the intent wrote
   * (same operation and digest); a race loser re-reads the winner's result.
   */
  private async runIntent(
    actor: RequisitionActor,
    intent: {
      intentId: string;
      operation: string;
      payload: unknown;
      requisitionId?: string;
    },
    write: (tx: Prisma.TransactionClient) => Promise<RequisitionRow>,
  ): Promise<RequisitionRow> {
    const digest = intentDigest(
      intent.operation,
      intent.requisitionId ?? null,
      intent.payload,
    );
    try {
      return await this.prisma.$transaction(async (tx) => {
        const replayId = await findIntentReplay(
          tx,
          actor.tenantId,
          intent.intentId,
          intent.operation,
          digest,
        );
        if (replayId) return reloadScoped(tx, actor, replayId);
        const row = await write(tx);
        await recordIntent(tx, actor, intent, row);
        return row;
      });
    } catch (error) {
      if ((error as { code?: string }).code !== 'P2002') throw error;
      const winnerId = await findIntentReplay(
        this.prisma,
        actor.tenantId,
        intent.intentId,
        intent.operation,
        digest,
      );
      if (!winnerId) {
        throw new DomainException(
          ErrorCode.RECRUITMENT_REQUISITION_STALE_DRAFT,
          'The requisition changed while it was being written',
        );
      }
      return reloadScoped(this.prisma, actor, winnerId);
    }
  }

  private auditRow(
    tx: Prisma.TransactionClient,
    actor: RequisitionActor,
    action: 'CREATE' | 'UPDATE',
    row: RequisitionRow,
  ) {
    return this.audit.logAwait(
      {
        tenantId: actor.tenantId,
        userId: actor.userId,
        action,
        resourceType: 'recruitment_requisition',
        resourceId: row.id,
      },
      { tx },
    );
  }
}
