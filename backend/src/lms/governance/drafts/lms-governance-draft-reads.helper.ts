import type { Prisma, lms_governance_drafts } from '@prisma/client';
import { writeAuditWithFact } from '../../../audit/integrity/audit-legacy-with-fact.helper';
import type { PrismaService } from '../../../prisma/prisma.service';
import type { LifecycleActor } from '../../lms-lifecycle-scope.service';
import {
  draftView,
  publishedVersion,
} from './lms-governance-draft-view.helper';
import type { DraftFamily } from './lms-governance-drafts.service';

const PAGE = 20;

export const draftScope = (actor: LifecycleActor) => ({
  tenant_id: actor.tenantId,
  organization_id: actor.schoolId,
});

/** The author's own drafts, newest first, with why one was returned. */
export async function myDrafts(
  prisma: PrismaService,
  actor: LifecycleActor,
  family: DraftFamily,
  before?: number,
) {
  const rows = await prisma.lms_governance_drafts.findMany({
    where: {
      ...draftScope(actor),
      family,
      author_id: actor.personId,
      ...(before === undefined ? {} : { draft_no: { lt: before } }),
    },
    orderBy: { draft_no: 'desc' },
    take: PAGE + 1,
  });
  const page = rows.slice(0, PAGE);
  const items = [];
  for (const row of page) items.push(await draftView(prisma, row));
  return {
    pagination: 'LIVE_KEYSET' as const,
    items,
    nextBefore: rows.length > PAGE ? page[PAGE - 1].draft_no : null,
    publishedVersion: await publishedVersion(prisma, actor, family),
  };
}

/** Only the newest draft, and only while it waits and is not one's own. */
export async function waitingDraft(
  prisma: PrismaService,
  actor: LifecycleActor,
  family: DraftFamily,
) {
  const newest = await prisma.lms_governance_drafts.findFirst({
    where: { ...draftScope(actor), family },
    orderBy: { draft_no: 'desc' },
  });
  const view = newest && (await draftView(prisma, newest));
  const own =
    newest &&
    (await prisma.lms_governance_drafts.findFirst({
      where: {
        ...draftScope(actor),
        family,
        base_version: newest.base_version,
        author_id: actor.personId,
      },
      select: { id: true },
    }));
  return {
    pagination: 'LIVE_KEYSET' as const,
    items: view && view.status === 'waiting' && !own ? [view] : [],
    nextBefore: null,
    publishedVersion: await publishedVersion(prisma, actor, family),
  };
}

export async function auditDraft(
  tx: Prisma.TransactionClient,
  actor: LifecycleActor,
  draft: lms_governance_drafts,
  act: 'draft' | 'return',
) {
  await writeAuditWithFact(tx, {
    data: {
      tenant_id: actor.tenantId,
      school_id: actor.schoolId,
      user_id: actor.personId,
      action: `lms.governance.${draft.family}.${act}`,
      resource_type: 'LmsGovernanceDraft',
      resource_id: draft.id,
      status: 'success',
    },
  });
}
