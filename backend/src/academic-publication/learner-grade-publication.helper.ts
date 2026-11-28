import { Logger } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  GRADE_PUBLICATION_AUDIENCES,
  GRADE_VERSION_STATES,
} from './grade-version-states';

const logger = new Logger('LearnerGradePublication');

/**
 * The academic-publication audiences that reach a learner or guardian. None in
 * FIRST_SCHOOL_PORTAL_V1: the only audience is AUTHORIZED_STAFF (FR-014,
 * O-01-2), so no legacy grade is published to a learner or guardian today.
 */
const STAFF_ONLY_AUDIENCES: ReadonlySet<string> = new Set(['AUTHORIZED_STAFF']);
export const LEARNER_GRADE_AUDIENCES: readonly string[] =
  GRADE_PUBLICATION_AUDIENCES.filter((a) => !STAFF_ONLY_AUDIENCES.has(a));

/** A legacy grade row's identity in the publication model. */
export interface LegacyGradeKey {
  assessment_id: string;
  student_id: string;
}

type PublicationDb = Pick<
  Prisma.TransactionClient,
  'grade_current_projections' | 'grade_publications'
>;

export const legacyGradeKey = (g: LegacyGradeKey) =>
  `${g.assessment_id}:${g.student_id}`;

/**
 * Keys of the legacy grades whose (assessment, learner) has a current
 * PUBLISHED projection with an unwithdrawn, unsuperseded publication to a
 * learner/guardian audience. `verified_at` and `is_published` are never read:
 * they are approval/legacy facts, not publication facts.
 */
export async function learnerPublishedGradeKeys(
  db: PublicationDb,
  tenantId: string,
  grades: readonly LegacyGradeKey[],
  audiences: readonly string[] = LEARNER_GRADE_AUDIENCES,
): Promise<Set<string>> {
  if (audiences.length === 0 || grades.length === 0) return new Set();
  const wanted = new Set(grades.map(legacyGradeKey));
  const projections = await db.grade_current_projections.findMany({
    // prisma-scan-allow-unbounded: bounded by the caller's covered grades.
    where: {
      tenant_id: tenantId,
      state: GRADE_VERSION_STATES.PUBLISHED,
      current_publication_id: { not: null },
      assessment_id: { in: [...new Set(grades.map((g) => g.assessment_id))] },
      learner_id: { in: [...new Set(grades.map((g) => g.student_id))] },
    },
    select: {
      assessment_id: true,
      learner_id: true,
      current_publication_id: true,
    },
  });
  const candidates = projections.flatMap((p) =>
    p.current_publication_id && wanted.has(`${p.assessment_id}:${p.learner_id}`)
      ? [{ ...p, publicationId: p.current_publication_id }]
      : [],
  );
  if (candidates.length === 0) return new Set();
  const live = await db.grade_publications.findMany({
    // prisma-scan-allow-unbounded: bounded by the candidate projections.
    where: {
      tenant_id: tenantId,
      id: { in: candidates.map((p) => p.publicationId) },
      audience: { in: [...audiences] },
      withdrawn_at: null,
      superseded_by_publication_id: null,
    },
    select: { id: true },
  });
  const liveIds = new Set(live.map((p) => p.id));
  return new Set(
    candidates
      .filter((p) => liveIds.has(p.publicationId))
      .map((p) => `${p.assessment_id}:${p.learner_id}`),
  );
}

/** The staff caller's refusal: no id, no count, a registered code. */
export function learnerGradeNotPublishedRefusal(): DomainException {
  logger.warn('learner_grade_notification_refused_unpublished');
  return new DomainException(
    ErrorCode.OPERATION_NOT_PERMITTED,
    'This notification covers grades that are not published to learners or guardians.',
    {
      operation: 'learner_grade_notification',
      reasonClasses: ['GRADE_NOT_PUBLISHED'],
    },
  );
}

/**
 * A notification that tells a learner or guardian about a grade (or carries a
 * report card) is refused unless EVERY grade it covers is published to a
 * learner/guardian audience. With no such audience (today) it refuses before
 * reading anything, so no send, claim or queue row is written.
 */
export async function assertLearnerGradesPublished(
  db: PublicationDb,
  tenantId: string,
  loadCovered: () => Promise<LegacyGradeKey[]>,
  audiences: readonly string[] = LEARNER_GRADE_AUDIENCES,
): Promise<void> {
  if (audiences.length === 0) throw learnerGradeNotPublishedRefusal();
  const covered = await loadCovered();
  const published = await learnerPublishedGradeKeys(
    db,
    tenantId,
    covered,
    audiences,
  );
  if (covered.some((g) => !published.has(legacyGradeKey(g)))) {
    throw learnerGradeNotPublishedRefusal();
  }
}
