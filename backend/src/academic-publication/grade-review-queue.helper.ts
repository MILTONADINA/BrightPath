import { Prisma } from '@prisma/client';
import type { AcademicActor } from './academic-publication-actor.helper';
import { versionScope } from './grade-version-store.helper';

type Db = Prisma.TransactionClient;

/** States routed to reviewers; drafts stay with their preparer (read scope). */
export const REVIEW_QUEUE_STATES = [
  'SUBMITTED',
  'RETURNED',
  'MODERATED',
  'APPROVED',
  'REJECTED',
] as const;

/** Recorded decisions kept per learner on the queue (bounded, newest first). */
export const REVIEWS_PER_LEARNER = 20;

/**
 * The current signed policy stages, or `null` when none is signed. Unlike the
 * mutations this read does not throw: the portal shows no stage at all.
 */
export async function loadSignedPolicyStages(db: Db, actor: AcademicActor) {
  const row = await db.academic_publication_policies.findFirst({
    where: {
      tenant_id: actor.tenantId,
      organization_id: actor.organizationId,
      signed_at: { not: null },
      superseded_at: null,
    },
    orderBy: { version: 'desc' },
    select: { id: true, version: true, moderation_required: true },
  });
  return row
    ? {
        id: row.id,
        version: row.version,
        moderation_required: row.moderation_required,
      }
    : null;
}

/**
 * Learners (of the given set) whose grade chain the actor drafted or
 * submitted. The actor id is the principal, so this covers every held role.
 */
export async function loadPreparedLearners(
  db: Db,
  actor: AcademicActor,
  assessmentId: string,
  learnerIds: string[],
): Promise<Set<string>> {
  if (learnerIds.length === 0) return new Set();
  const rows = await db.grade_versions.findMany({
    where: {
      ...versionScope(actor),
      assessment_id: assessmentId,
      learner_id: { in: learnerIds },
      state: { in: ['DRAFT', 'SUBMITTED'] },
      acted_by: actor.actorId,
    },
    select: { learner_id: true },
    distinct: ['learner_id'],
    take: learnerIds.length,
  });
  return new Set(rows.map((row) => row.learner_id));
}

/** Recorded reviews for the learners' versions of this assessment, by learner. */
export async function loadReviewsByLearner(
  db: Db,
  actor: AcademicActor,
  assessmentId: string,
  learnerIds: string[],
) {
  const byLearner = new Map<string, ReturnType<typeof toReviewRecord>[]>();
  if (learnerIds.length === 0) return byLearner;
  const rows = await db.grade_reviews.findMany({
    where: {
      tenant_id: actor.tenantId,
      organization_id: actor.organizationId,
      grade_versions: {
        is: {
          ...versionScope(actor),
          assessment_id: assessmentId,
          learner_id: { in: learnerIds },
        },
      },
    },
    orderBy: { decided_at: 'desc' },
    take: learnerIds.length * REVIEWS_PER_LEARNER,
    include: { grade_versions: { select: { learner_id: true } } },
  });
  for (const row of rows) {
    const list = byLearner.get(row.grade_versions.learner_id) ?? [];
    if (list.length < REVIEWS_PER_LEARNER) list.push(toReviewRecord(row));
    byLearner.set(row.grade_versions.learner_id, list);
  }
  return byLearner;
}

function toReviewRecord(row: Prisma.grade_reviewsGetPayload<object>) {
  return {
    id: row.id,
    kind: row.kind,
    outcome: row.outcome,
    reviewer_id: row.reviewer_id,
    // No staff display-name read is in this feature's scope; ids are shown.
    reviewer_name: null as string | null,
    note: row.note,
    conflict_declared: row.conflict_declared,
    base_version: row.base_version,
    result_version_id: row.result_version_id,
    decided_at: row.decided_at.toISOString(),
  };
}
