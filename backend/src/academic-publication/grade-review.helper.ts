import { Prisma } from '@prisma/client';
import { DomainException, ErrorCode } from '../common/errors';
import type { AcademicActor } from './academic-publication-actor.helper';
import {
  GRADE_REVIEW_KINDS,
  type GradeVersionState,
} from './grade-version-states';
import {
  assertLatest,
  loadPreparers,
  versionScope,
  type GradeVersionRow,
} from './grade-version-store.helper';

type Db = Prisma.TransactionClient;
export type ReviewKind =
  (typeof GRADE_REVIEW_KINDS)[keyof typeof GRADE_REVIEW_KINDS];

/** Eligibility, freshness, conflict and single-decision checks. */
export async function assertGradeReviewable(
  db: Db,
  actor: AcademicActor,
  version: GradeVersionRow,
  input: {
    kind: ReviewKind;
    eligible: GradeVersionState;
    conflictDeclared: boolean;
  },
): Promise<void> {
  const prior = await db.grade_reviews.findFirst({
    where: {
      ...versionScope(actor),
      grade_version_id: version.id,
      kind: input.kind,
    },
    select: { id: true },
  });
  if (prior) {
    throw new DomainException(
      ErrorCode.GRADE_DECISION_DUPLICATE,
      'This version already has a decision',
    );
  }
  await assertLatest(db, actor, version);
  if (version.state !== input.eligible) {
    throw new DomainException(
      ErrorCode.GRADE_INVALID_TRANSITION,
      `Only a ${input.eligible} version is eligible for this decision`,
    );
  }
  if (input.conflictDeclared) {
    throw new DomainException(
      ErrorCode.GRADE_REVIEWER_CONFLICT,
      'A reviewer who declares a conflict cannot decide',
    );
  }
  await assertNotPreparer(db, actor, version, input.kind);
}

export async function assertNotPreparer(
  db: Db,
  actor: AcademicActor,
  version: GradeVersionRow,
  kind: ReviewKind | 'PUBLICATION',
) {
  const preparers = await loadPreparers(
    db,
    actor,
    version.assessment_id,
    version.learner_id,
  );
  if (preparers.has(actor.actorId)) {
    throw new DomainException(
      kind === GRADE_REVIEW_KINDS.MODERATION
        ? ErrorCode.GRADE_REVIEWER_CONFLICT
        : ErrorCode.GRADE_SELF_APPROVAL_FORBIDDEN,
      kind === 'PUBLICATION'
        ? 'The preparer of a grade cannot publish it'
        : 'The preparer of a grade cannot review it',
    );
  }
}
