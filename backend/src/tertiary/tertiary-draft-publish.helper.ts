import { ForbiddenException } from '@nestjs/common';
import type { tertiary_publication_drafts } from '@prisma/client';
import { beforeEffect } from './tertiary-authority.helper';
import { stateConflict, type TertiaryTx } from './tertiary-db.helper';
import { toJsonObject } from './tertiary-json.helper';
import { requireSchoolProgramme } from './tertiary-school-programme.helper';
import { scopeWhere, type TertiaryCtx } from './tertiary-scope.helper';

/** Editors looked back over; a longer unpublished run refuses. */
const EDITOR_BOUND = 100;

/**
 * Only the newest draft of its subject is published, in the version read, by a
 * person who wrote none of the drafts since the last publication.
 */
export async function requirePublishable(
  tx: TertiaryTx,
  ctx: TertiaryCtx,
  draft: tertiary_publication_drafts,
  versionRead: number,
) {
  const drafts = await tx.tertiary_publication_drafts.findMany({
    where: {
      ...scopeWhere(ctx),
      subject: draft.subject,
      subject_key: draft.subject_key,
    },
    orderBy: { version_no: 'desc' },
    take: EDITOR_BOUND,
  });
  if (drafts[0]?.id !== draft.id || draft.version_no !== versionRead)
    throw beforeEffect(
      stateConflict('Review the newest draft before publishing.'),
    );
  const published = await tx.tertiary_publication_acts.findMany({
    where: {
      ...scopeWhere(ctx),
      act: 'publish',
      draft_id: { in: drafts.map((row) => row.id) },
    },
    select: { draft_id: true },
    take: EDITOR_BOUND,
  });
  const done = new Set(published.map((row) => row.draft_id));
  if (done.has(draft.id))
    throw beforeEffect(stateConflict('This draft is already published.'));
  const last = drafts.findIndex((row) => done.has(row.id));
  if (last < 0 && drafts.length === EDITOR_BOUND)
    throw beforeEffect(
      stateConflict('Too many unpublished drafts to check their authors.'),
    );
  const open = last < 0 ? drafts : drafts.slice(0, last);
  if (open.some((row) => row.author_id === ctx.actorId))
    throw beforeEffect(
      new ForbiddenException('A different person must publish the draft.'),
    );
}

type Content = Record<string, unknown>;

/** Write the official record a published draft becomes. */
export async function applyDraft(
  tx: TertiaryTx,
  ctx: TertiaryCtx,
  draft: tertiary_publication_drafts,
  intentId: string,
): Promise<{ id: string }> {
  const content = draft.content as Content;
  const scope = scopeWhere(ctx);
  if (draft.subject === 'offering') {
    const text = (key: string) => String(content[key]);
    await requireSchoolProgramme(tx, ctx, text('programme_ref'));
    return tx.tertiary_programme_offerings.create({
      data: {
        ...scope,
        programme_ref: text('programme_ref'),
        title: text('title'),
        audience: text('audience'),
        published_from: new Date(text('published_from')),
        published_to: content.published_to
          ? new Date(text('published_to'))
          : null,
        status: 'published',
        published_by: ctx.actorId,
        intent_id: intentId,
      },
      select: { id: true },
    });
  }
  const where = { ...scope, policy_kind: draft.subject_key };
  const latest = await tx.tertiary_policy_versions.findFirst({
    where,
    orderBy: { version_no: 'desc' },
    select: { id: true, version_no: true, status: true },
  });
  if (latest?.status === 'published')
    await tx.tertiary_policy_versions.update({
      where: { id: latest.id, ...scope },
      data: { status: 'superseded' },
    });
  return tx.tertiary_policy_versions.create({
    data: {
      ...where,
      version_no: (latest?.version_no ?? 0) + 1,
      status: 'published',
      body: toJsonObject(content.body as Content),
      published_by: ctx.actorId,
      intent_id: intentId,
    },
    select: { id: true },
  });
}
