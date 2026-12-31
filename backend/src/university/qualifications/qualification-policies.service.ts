import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import { NAMED_APPROVER } from '../../approver-grants/named-approver.service';
import { PrismaService } from '../../prisma/prisma.service';
import type {
  QualificationPolicyDraftDto,
  QualificationPolicyPublishDto,
} from '../dto/university-qualification.dto';
import {
  canonical,
  conflict,
  refuse,
  type QualificationFamily,
} from './qualification-contract';
import {
  qualificationAudit,
  qualificationTransaction,
  requireProgramme,
  requireQualificationApprover,
  scopeOf,
  type QualificationActor,
  type QualificationApprovers,
} from './qualification-scope.helper';

/** A vocabulary policy: one named person drafts it, another publishes it. */
@Injectable()
export class QualificationPoliciesService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(NAMED_APPROVER)
    private readonly approvers: QualificationApprovers,
  ) {}

  draft(
    actor: QualificationActor,
    family: QualificationFamily,
    dto: QualificationPolicyDraftDto,
  ) {
    const scope = scopeOf(actor);
    const request = canonical({ ...dto, family, actor: actor.userId });
    return qualificationTransaction(this.prisma, async (tx) => {
      await requireQualificationApprover(tx, this.approvers, actor, family);
      await requireProgramme(tx, scope, dto.programme_id);
      const replay = await tx.university_qualification_policy_drafts.findFirst({
        where: { ...scope, intent_id: dto.intent_id },
      });
      if (replay) return replay.request === request ? replay : conflict();
      const now = new Date();
      if (dto.effective_to <= now || dto.effective_to <= dto.effective_from)
        refuse('QUALIFICATION_WINDOW_INVALID');
      const head = await tx.university_qualification_policies.findFirst({
        where: { ...scope, family, programme_id: dto.programme_id },
        orderBy: { version: 'desc' },
      });
      if ((dto.base_id ?? null) !== (head?.id ?? null)) conflict();
      const row = await tx.university_qualification_policy_drafts.create({
        data: {
          ...scope,
          family,
          programme_id: dto.programme_id,
          version: (head?.version ?? 0) + 1,
          supersedes_id: head?.id ?? null,
          codes: dto.codes,
          effective_from: dto.effective_from,
          effective_to: dto.effective_to,
          reason: dto.reason,
          evidence_references: dto.evidence,
          actor_id: actor.userId,
          intent_id: dto.intent_id,
          request,
        },
      });
      await qualificationAudit(tx, actor, row.id, 'policy_drafted');
      return row;
    });
  }

  publish(
    actor: QualificationActor,
    family: QualificationFamily,
    dto: QualificationPolicyPublishDto,
  ) {
    const scope = scopeOf(actor);
    const request = canonical({ ...dto, family, actor: actor.userId });
    return qualificationTransaction(this.prisma, async (tx) => {
      await requireQualificationApprover(tx, this.approvers, actor, family);
      const replay = await tx.university_qualification_policies.findFirst({
        where: { ...scope, intent_id: dto.intent_id },
      });
      if (replay) return replay.request === request ? replay : conflict();
      const draft = await tx.university_qualification_policy_drafts.findFirst({
        where: { ...scope, family, id: dto.draft_id },
      });
      if (!draft?.actor_id) refuse('QUALIFICATION_DRAFT_REQUIRED');
      if (draft.actor_id === actor.userId)
        refuse('QUALIFICATION_SELF_APPROVAL_REFUSED');
      await requireProgramme(tx, scope, draft.programme_id);
      const head = await tx.university_qualification_policies.findFirst({
        where: { ...scope, family, programme_id: draft.programme_id },
        orderBy: { version: 'desc' },
      });
      if (draft.supersedes_id !== (head?.id ?? null)) conflict();
      const newest = await tx.university_qualification_policy_drafts.findFirst({
        where: { ...scope, family, programme_id: draft.programme_id },
        orderBy: [{ created_at: 'desc' }, { id: 'asc' }],
        select: { id: true },
      });
      if (newest?.id !== draft.id) conflict();
      const now = new Date();
      if (draft.effective_to <= now) refuse('QUALIFICATION_WINDOW_INVALID');
      const row = await tx.university_qualification_policies.create({
        data: {
          ...scope,
          family,
          programme_id: draft.programme_id,
          version: draft.version,
          supersedes_id: draft.supersedes_id,
          codes: draft.codes,
          // Never retroactive: a late publication starts now.
          effective_from:
            draft.effective_from > now ? draft.effective_from : now,
          effective_to: draft.effective_to,
          reason: dto.reason,
          evidence_references: dto.evidence,
          actor_id: actor.userId,
          intent_id: dto.intent_id,
          request,
          draft_id: draft.id,
        },
      });
      await qualificationAudit(tx, actor, row.id, 'policy_published');
      return row;
    });
  }

  current(
    actor: QualificationActor,
    family: QualificationFamily,
    programmeId: string,
  ) {
    return qualificationTransaction(this.prisma, async (tx) => {
      await requireQualificationApprover(tx, this.approvers, actor, family);
      const row = await tx.university_qualification_policies.findFirst({
        where: {
          ...scopeOf(actor),
          family,
          programme_id: programmeId,
          effective_from: { lte: new Date() },
        },
        orderBy: { version: 'desc' },
      });
      if (!row || row.effective_to <= new Date()) {
        throw new NotFoundException({ code: 'QUALIFICATION_POLICY_NOT_FOUND' });
      }
      return row;
    });
  }

  /** Newest drafts first, with the head a new draft must name. */
  drafts(
    actor: QualificationActor,
    family: QualificationFamily,
    programmeId: string,
    limit: number,
    cursor?: string,
  ) {
    const where = { ...scopeOf(actor), family, programme_id: programmeId };
    return qualificationTransaction(this.prisma, async (tx) => {
      await requireQualificationApprover(tx, this.approvers, actor, family);
      const rows = await tx.university_qualification_policy_drafts.findMany({
        where,
        orderBy: [{ created_at: 'desc' }, { id: 'asc' }],
        take: limit + 1,
        ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
      });
      const head = await tx.university_qualification_policies.findFirst({
        where,
        orderBy: { version: 'desc' },
        select: { id: true },
      });
      const page = rows.slice(0, limit);
      return {
        rows: page,
        head_id: head?.id ?? null,
        next_cursor: rows.length > limit ? page[page.length - 1].id : null,
      };
    });
  }
}
