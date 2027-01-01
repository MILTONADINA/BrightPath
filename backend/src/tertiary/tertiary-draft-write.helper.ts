import { priorIntent, refuseIntent, sameContent } from './tertiary-act.helper';
import { beforeEffect } from './tertiary-authority.helper';
import type { TertiaryTx } from './tertiary-db.helper';
import type { TertiaryDraftPublicationDto } from './dto/tertiary-draft.dto';
import {
  applyDraft,
  requirePublishable,
} from './tertiary-draft-publish.helper';
import type { toJsonObject } from './tertiary-json.helper';
import {
  scopeWhere,
  tertiaryNotFound,
  type TertiaryCtx,
} from './tertiary-scope.helper';

/** The writing halves of a draft and its publication, inside the locked transaction. */

export type DraftSubject = 'policy' | 'offering';

type Recorder = (type: string, id: string) => Promise<unknown>;

export interface DraftInput {
  subjectKey: string;
  content: object;
  check?: (tx: TertiaryTx, ctx: TertiaryCtx) => Promise<void>;
}

export async function storeDraft(
  tx: TertiaryTx,
  ctx: TertiaryCtx,
  intentId: string,
  subject: DraftSubject,
  input: DraftInput,
  content: ReturnType<typeof toJsonObject>,
  record: Recorder,
) {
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
  await record(`tertiary_${subject}_draft`, created.id);
  return { id: created.id, version: created.version_no, replayed: false };
}

export async function publishDraft(
  tx: TertiaryTx,
  ctx: TertiaryCtx,
  subject: DraftSubject,
  draftId: string,
  dto: TertiaryDraftPublicationDto,
  record: Recorder,
) {
  const content = { draft_version: dto.draft_version };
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
  await record(`tertiary_${subject}_publication`, act.id);
  return {
    id: act.id,
    draft_id: draftId,
    result_id: result.id,
    replayed: false,
  };
}
