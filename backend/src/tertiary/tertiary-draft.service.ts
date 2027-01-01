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
import { priorIntent, refuseIntent, sameContent } from './tertiary-act.helper';
import { beforeEffect, requireTertiaryDuty } from './tertiary-authority.helper';
import {
  auditTertiary,
  stateConflict,
  type TertiaryTx,
} from './tertiary-db.helper';
import {
  applyDraft,
  requirePublishable,
} from './tertiary-draft-publish.helper';
import { listDrafts } from './tertiary-draft-list.helper';
import { toJsonObject } from './tertiary-json.helper';
import { policyBodyValid } from './tertiary-policy-bodies.helper';
import { requireSchoolProgramme } from './tertiary-school-programme.helper';
import {
  resolveTertiaryCtx,
  scopeWhere,
  tertiaryNotFound,
  type TertiaryActor,
  type TertiaryCtx,
} from './tertiary-scope.helper';

export type DraftSubject = 'policy' | 'offering';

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
    input: {
      subjectKey: string;
      content: object;
      check?: (tx: TertiaryTx, ctx: TertiaryCtx) => Promise<void>;
    },
  ) {
    const ctx = await resolveTertiaryCtx(this.prisma, actor, organizationId);
    const content = toJsonObject(
      JSON.parse(JSON.stringify(input.content)) as Record<string, unknown>,
    );
    return this.write(ctx, DRAFT_DUTY[subject], async (tx) => {
      const prior = await priorIntent(tx, ctx, intentId);
      if (prior.draft || prior.act) {
        const d = prior.draft;
        if (
          !d ||
          d.organization_id !== ctx.organizationId ||
          d.author_id !== ctx.actorId ||
          d.subject !== subject ||
          !sameContent(d.content, content)
        )
          refuseIntent();
        return { id: d.id, version: d.version_no, replayed: true };
      }
      await input.check?.(tx, ctx);
      const where = {
        ...scopeWhere(ctx),
        subject,
        subject_key: input.subjectKey,
      };
      const latest = await tx.tertiary_publication_drafts.findFirst({
        where,
        orderBy: { version_no: 'desc' },
        select: { version_no: true },
      });
      const created = await tx.tertiary_publication_drafts.create({
        data: {
          ...where,
          version_no: (latest?.version_no ?? 0) + 1,
          content,
          author_id: ctx.actorId,
          intent_id: intentId,
        },
      });
      await this.record(tx, ctx, `tertiary_${subject}_draft`, created.id);
      return { id: created.id, version: created.version_no, replayed: false };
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
    const content = { draft_version: dto.draft_version };
    return this.write(ctx, DRAFT_DUTY[subject], async (tx) => {
      const prior = await priorIntent(tx, ctx, dto.intent_id);
      if (prior.draft || prior.act) {
        const a = prior.act;
        if (
          !a ||
          a.organization_id !== ctx.organizationId ||
          a.actor_id !== ctx.actorId ||
          a.act !== 'publish' ||
          a.draft_id !== draftId ||
          !sameContent(a.content, content)
        )
          refuseIntent();
        return {
          id: a.id,
          draft_id: draftId,
          result_id: a.result_id,
          replayed: true,
        };
      }
      const draft = await tx.tertiary_publication_drafts.findFirst({
        where: { id: draftId, ...scopeWhere(ctx), subject },
      });
      if (!draft) throw beforeEffect(tertiaryNotFound('Draft'));
      await requirePublishable(tx, ctx, draft, dto.draft_version);
      const result = await applyDraft(tx, ctx, draft, dto.intent_id);
      const act = await tx.tertiary_publication_acts.create({
        data: {
          ...scopeWhere(ctx),
          act: 'publish',
          draft_id: draftId,
          result_id: result.id,
          actor_id: ctx.actorId,
          intent_id: dto.intent_id,
          content,
        },
      });
      await this.record(tx, ctx, `tertiary_${subject}_publication`, act.id);
      return {
        id: act.id,
        draft_id: draftId,
        result_id: result.id,
        replayed: false,
      };
    });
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
