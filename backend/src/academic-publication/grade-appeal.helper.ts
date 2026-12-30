import { Prisma } from '@prisma/client';
import { DomainException, ErrorCode } from '../common/errors';
import type { AcademicActor } from './academic-publication-actor.helper';
import type { SignedAcademicPolicy } from './academic-publication-policy.helper';
import { loadPreparers, versionScope } from './grade-version-store.helper';

type Db = Prisma.TransactionClient;
type AppealRow = Prisma.grade_appealsGetPayload<object>;

const DAY_MS = 24 * 60 * 60 * 1000;

/** A second decision on one appeal (FR-012): the service and the database guard both refuse it. */
export function appealAlreadyDecided(): DomainException {
  return new DomainException(
    ErrorCode.GRADE_DECISION_DUPLICATE,
    'This appeal is already decided',
  );
}

/**
 * The appeal procedure values must come from the school's signed policy
 * (LB-07); a missing value keeps the appeal stage disabled — no deadline or
 * evidence minimum is invented.
 */
export function requireAppealProcedure(policy: SignedAcademicPolicy): {
  windowDays: number;
  evidenceMinimum: number;
} {
  if (
    !policy.appealEnabled ||
    policy.appealWindowDays === null ||
    policy.appealEvidenceMinimum === null
  ) {
    throw new DomainException(
      ErrorCode.GRADE_STAGE_DISABLED,
      "The school's assessment policy has no complete appeal procedure",
    );
  }
  return {
    windowDays: policy.appealWindowDays,
    evidenceMinimum: policy.appealEvidenceMinimum,
  };
}

/** Deadline = publication time + the policy window; filing after it is refused. */
export function appealDeadline(publishedAt: Date, windowDays: number): Date {
  return new Date(publishedAt.getTime() + windowDays * DAY_MS);
}

export function assertWithinDeadline(deadline: Date, now = new Date()): void {
  if (now.getTime() > deadline.getTime()) {
    throw new DomainException(
      ErrorCode.GRADE_APPEAL_DEADLINE_PASSED,
      'The appeal window for this grade has closed',
      { deadline_at: deadline.toISOString() },
    );
  }
}

export function assertEvidenceMinimum(refs: string[], minimum: number): void {
  const distinct = new Set(refs.map((ref) => ref.trim()).filter(Boolean));
  if (distinct.size < minimum) {
    throw new DomainException(
      ErrorCode.GRADE_APPEAL_EVIDENCE_INSUFFICIENT,
      'The appeal does not meet the evidence minimum',
      { required: minimum, supplied: distinct.size },
    );
  }
}

/**
 * The appeal reviewer must be impartial: not the appellant, not a preparer of
 * the grade and not an earlier reviewer of it, and must not declare a conflict.
 */
export async function assertImpartialReviewer(
  db: Db,
  actor: AcademicActor,
  appeal: AppealRow,
  conflictDeclared: boolean,
): Promise<void> {
  const conflict = async () => {
    if (conflictDeclared || appeal.appellant_id === actor.actorId) return true;
    const preparers = await loadPreparers(
      db,
      actor,
      appeal.assessment_id,
      appeal.learner_id,
    );
    if (preparers.has(actor.actorId)) return true;
    const earlier = await db.grade_reviews.findFirst({
      where: {
        ...versionScope(actor),
        reviewer_id: actor.actorId,
        grade_versions: {
          assessment_id: appeal.assessment_id,
          learner_id: appeal.learner_id,
        },
      },
      select: { id: true },
    });
    return earlier !== null;
  };
  if (await conflict()) {
    throw new DomainException(
      ErrorCode.GRADE_REVIEWER_CONFLICT,
      'An impartial reviewer is required for this appeal',
    );
  }
}

/** Appeal response: case facts only, never the grade value or learner name. */
export function toGradeAppealView(row: AppealRow) {
  return {
    id: row.id,
    published_version_id: row.published_version_id,
    assessment_id: row.assessment_id,
    learner_id: row.learner_id,
    status: row.status,
    deadline_at: row.deadline_at.toISOString(),
    evidence_count: row.evidence_refs.length,
    reviewer_id: row.reviewer_id,
    decision_reason: row.decision_reason,
    next_review_notice: row.next_review_notice,
    correction_version_id: row.correction_version_id,
    filed_at: row.filed_at.toISOString(),
    decided_at: row.decided_at?.toISOString() ?? null,
  };
}

/** Load one appeal inside the actor's tenant AND school, or 404. */
export async function loadScopedAppeal(
  db: Db,
  actor: AcademicActor,
  appealId: string,
): Promise<AppealRow> {
  const row = await db.grade_appeals.findFirst({
    where: { ...versionScope(actor), id: appealId },
  });
  if (!row) {
    throw new DomainException(
      ErrorCode.GRADE_APPEAL_NOT_FOUND,
      'Appeal not found',
    );
  }
  return row;
}

/** At most one open appeal per published version (also a partial unique index). */
export async function assertNoOpenAppeal(
  db: Db,
  actor: AcademicActor,
  publishedVersionId: string,
): Promise<void> {
  const open = await db.grade_appeals.findFirst({
    where: {
      ...versionScope(actor),
      published_version_id: publishedVersionId,
      status: 'FILED',
    },
    select: { id: true },
  });
  if (open) {
    throw new DomainException(
      ErrorCode.GRADE_INVALID_TRANSITION,
      'An appeal is already open for this grade',
    );
  }
}
