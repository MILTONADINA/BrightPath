/** Feature 96 FR-013: the two writes of a link, inside the cohort's lock. */
import { NotFoundException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { mapConcurrentWriteError } from '../enrolment-create/enrolment-create-transaction.helper';
import {
  LINK_VIEW,
  mapTargetError,
  refused,
} from './cohort-section-link-view.helper';
import { linkOfIntent, recordIntent } from './section-link-intent.helper';

export interface LinkActor {
  tenantId: string;
  actorId: string;
  sessionId: string | null;
}

export interface SectionLinkDraft {
  organizationId: string;
  cohortVersionId: string;
  classSectionId: string;
  intentId: string;
}

const answered = (
  tx: Prisma.TransactionClient,
  school: { tenant_id: string; organization_id: string },
  id: string,
) =>
  tx.cohort_section_link_versions.findFirstOrThrow({
    where: { ...school, id },
    select: LINK_VIEW,
  });

export async function draftLink(
  tx: Prisma.TransactionClient,
  actor: LinkActor,
  input: SectionLinkDraft,
) {
  const school = {
    tenant_id: actor.tenantId,
    organization_id: input.organizationId,
  };
  const intent = {
    ...school,
    intent_id: input.intentId,
    act: 'draft' as const,
    actor_id: actor.actorId,
    content: {
      cohort_version_id: input.cohortVersionId,
      class_section_id: input.classSectionId,
    },
  };
  const known = await linkOfIntent(tx, intent);
  if (known) return answered(tx, school, known);
  const cohort = await tx.academic_cohort_versions.findFirst({
    where: { ...school, id: input.cohortVersionId },
    select: { id: true },
  });
  if (!cohort) throw new NotFoundException('Cohort version not found');
  const newest = await tx.cohort_section_link_versions.findFirst({
    where: { ...school, cohort_version_id: cohort.id },
    select: { version_no: true },
    orderBy: { version_no: 'desc' },
  });
  // A repeated draft is the same draft while it is still the newest version.
  const open = await tx.cohort_section_link_versions.findFirst({
    where: {
      ...school,
      cohort_version_id: cohort.id,
      class_section_id: input.classSectionId,
      status: 'draft',
      drafted_by: actor.actorId,
      version_no: newest?.version_no ?? 0,
    },
    select: LINK_VIEW,
  });
  const link = open ?? (await newDraft(tx, school, actor, input, newest));
  await recordIntent(tx, intent, link.id);
  return link;
}

async function newDraft(
  tx: Prisma.TransactionClient,
  school: { tenant_id: string; organization_id: string },
  actor: LinkActor,
  input: SectionLinkDraft,
  newest: { version_no: number } | null,
) {
  try {
    return await tx.cohort_section_link_versions.create({
      data: {
        ...school,
        cohort_version_id: input.cohortVersionId,
        class_section_id: input.classSectionId,
        version_no: (newest?.version_no ?? 0) + 1,
        status: 'draft',
        drafted_by: actor.actorId,
      },
      select: LINK_VIEW,
    });
  } catch (error) {
    throw mapTargetError(error);
  }
}

export async function publishLink(
  tx: Prisma.TransactionClient,
  actor: LinkActor,
  input: { organizationId: string; linkId: string; intentId: string },
  link: { id: string; cohort_version_id: string; version_no: number },
) {
  const school = {
    tenant_id: actor.tenantId,
    organization_id: input.organizationId,
  };
  const intent = {
    ...school,
    intent_id: input.intentId,
    act: 'publish' as const,
    actor_id: actor.actorId,
    content: { link_id: link.id },
  };
  const known = await linkOfIntent(tx, intent);
  if (known) return answered(tx, school, known);
  const draft = await tx.cohort_section_link_versions.findFirst({
    where: { ...school, id: link.id, status: 'draft' },
    select: { id: true },
  });
  if (!draft) {
    throw refused(
      'ENROLMENT_SECTION_LINK_NOT_DRAFT',
      'Only a draft link can be published',
    );
  }
  const newer = await tx.cohort_section_link_versions.count({
    where: {
      ...school,
      cohort_version_id: link.cohort_version_id,
      version_no: { gt: link.version_no },
    },
  });
  if (newer > 0) {
    throw refused(
      'ENROLMENT_SECTION_LINK_SUPERSEDED',
      'A newer link of this class exists; review that one',
    );
  }
  await tx.cohort_section_link_versions.updateMany({
    where: {
      ...school,
      cohort_version_id: link.cohort_version_id,
      status: 'published',
    },
    data: { status: 'superseded' },
  });
  try {
    // The database counts the section's live seats on this move.
    const published = await tx.cohort_section_link_versions.update({
      where: { ...school, id: draft.id },
      data: {
        status: 'published',
        published_by: actor.actorId,
        published_at: new Date(),
      },
      select: LINK_VIEW,
    });
    await recordIntent(tx, intent, published.id);
    return published;
  } catch (error) {
    throw mapConcurrentWriteError(mapTargetError(error));
  }
}
