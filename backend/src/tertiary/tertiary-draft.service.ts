import { Injectable } from '@nestjs/common';
import { AuditService } from '../audit/audit.service';
import { isUniqueViolation } from '../attendance/attendance-intent.helper';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { PrismaService } from '../prisma/prisma.service';
import type {
  TertiaryDraftPublicationDto,
  TertiaryOfferingDraftDto,
  TertiaryPolicyDraftDto,
} from './dto/tertiary-draft.dto';
import type { TertiaryPageQueryDto } from './dto/tertiary-base.dto';
import { beforeEffect, requireTertiaryDuty } from './tertiary-authority.helper';
import {
  auditTertiary,
  stateConflict,
  type TertiaryTx,
} from './tertiary-db.helper';
import {
  publishDraft,
  storeDraft,
  type DraftInput,
  type DraftSubject,
} from './tertiary-draft-write.helper';
import { listDrafts } from './tertiary-draft-list.helper';
import { toJsonObject } from './tertiary-json.helper';
import { policyBodyValid } from './tertiary-policy-bodies.helper';
import { requireSchoolProgramme } from './tertiary-school-programme.helper';
import {
  resolveTertiaryCtx,
  type TertiaryActor,
  type TertiaryCtx,
} from './tertiary-scope.helper';

export type { DraftSubject };

export const DRAFT_DUTY = {
  policy: 'tertiary.policy.publish',
  offering: 'tertiary.programme.publish',
} as const;

/** Two people: one drafts, another publishes. Both tables are append-only. */
@Injectable()
export class TertiaryDraftService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  draftPolicy(actor: TertiaryActor, dto: TertiaryPolicyDraftDto) {
    const { organization_id, intent_id, policy_kind, body } = dto;
    if (!policyBodyValid(policy_kind, body))
      throw beforeEffect(
        new DomainException(
          ErrorCode.TERTIARY_POLICY_INVALID,
          `The ${policy_kind} policy values are incomplete`,
          { policy: policy_kind },
        ),
      );
    return this.draft(actor, organization_id, intent_id, 'policy', {
      subjectKey: policy_kind,
      content: { policy_kind, body },
    });
  }

  draftOffering(actor: TertiaryActor, dto: TertiaryOfferingDraftDto) {
    const { organization_id, intent_id, ...content } = dto;
    if (content.published_to && content.published_to <= content.published_from)
      throw beforeEffect(
        stateConflict('The offering must close after it opens.'),
      );
    return this.draft(actor, organization_id, intent_id, 'offering', {
      subjectKey: content.programme_ref,
      content,
      check: (tx, ctx) =>
        requireSchoolProgramme(tx, ctx, content.programme_ref),
    });
  }

  private async draft(
    actor: TertiaryActor,
    organizationId: string,
    intentId: string,
    subject: DraftSubject,
    input: DraftInput,
  ) {
    const ctx = await resolveTertiaryCtx(this.prisma, actor, organizationId);
    const content = toJsonObject(
      JSON.parse(JSON.stringify(input.content)) as Record<string, unknown>,
    );
    return this.write(ctx, DRAFT_DUTY[subject], async (tx) => {
      return storeDraft(
        tx,
        ctx,
        intentId,
        subject,
        input,
        content,
        (type, id) => this.record(tx, ctx, type, id),
      );
    });
  }

  async publish(
    actor: TertiaryActor,
    subject: DraftSubject,
    draftId: string,
    dto: TertiaryDraftPublicationDto,
  ) {
    const ctx = await resolveTertiaryCtx(
      this.prisma,
      actor,
      dto.organization_id,
    );
    return this.write(ctx, DRAFT_DUTY[subject], async (tx) =>
      publishDraft(tx, ctx, subject, draftId, dto, (type, id) =>
        this.record(tx, ctx, type, id),
      ),
    );
  }

  async list(
    actor: TertiaryActor,
    subject: DraftSubject,
    query: TertiaryPageQueryDto,
  ) {
    const ctx = await resolveTertiaryCtx(
      this.prisma,
      actor,
      query.organization_id,
    );
    return listDrafts(this.prisma, ctx, subject, query);
  }

  private record(tx: TertiaryTx, ctx: TertiaryCtx, type: string, id: string) {
    return auditTertiary(this.audit, ctx, tx, type, id);
  }

  /** Live duty and second factor are read after the lock, before any write. */
  private async write<T>(
    ctx: TertiaryCtx,
    duty: string,
    work: (tx: TertiaryTx) => Promise<T>,
  ): Promise<T> {
    try {
      return await this.prisma.$transaction(
        async (tx) => {
          await requireTertiaryDuty(tx, ctx, duty);
          return work(tx);
        },
        { isolationLevel: 'ReadCommitted' },
      );
    } catch (error) {
      if (!isUniqueViolation(error)) throw error;
      throw beforeEffect(
        stateConflict('The record changed concurrently; reload and retry'),
      );
    }
  }
}
