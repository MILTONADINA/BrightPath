import {
  ConflictException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { ENROLLED_STATUSES } from '../students/enrollment-status';

/**
 * Reads and refusal rules for one assessment submission (BP-GRADE-SUBMIT-001).
 * Every read is tenant-scoped and runs inside the caller's Serializable
 * transaction, so a concurrent correction or grade write aborts the submit
 * rather than slipping past the check.
 */

/** Planning ceiling per cohort and per assessment (feature 01 NFR: 1,500 learners). */
export const MAX_SUBMISSION_COHORT = 1500;

export interface SubmissionAssessment {
  id: string;
  tenant_id: string;
  class_section_id: string | null;
  term_id: string | null;
}

export interface SubmissionSnapshot {
  learnerIds: string[];
  gradedStudentIds: Set<string>;
  latestGradeVersion: Date | null;
  hasPendingCorrection: boolean;
}

export async function loadSubmissionSnapshot(
  tx: Prisma.TransactionClient,
  tenantId: string,
  assessment: SubmissionAssessment,
): Promise<SubmissionSnapshot> {
  const enrolments = await tx.student_enrollments.findMany({
    where: {
      tenant_id: tenantId,
      deleted_at: null,
      status: { in: [...ENROLLED_STATUSES] },
      OR: [{ term_id: assessment.term_id }, { term_id: null }],
      class_sections: {
        tenant_id: tenantId,
        class_id: assessment.class_section_id ?? undefined,
      },
    },
    select: { student_id: true },
    take: MAX_SUBMISSION_COHORT + 1,
  });
  if (enrolments.length > MAX_SUBMISSION_COHORT) {
    throw new UnprocessableEntityException({
      code: 'GRADE.COHORT_TOO_LARGE',
      message:
        'This class is larger than one submission can review. Contact support.',
    });
  }
  const grades = await tx.grades.findMany({
    where: {
      tenant_id: tenantId,
      assessment_id: assessment.id,
      deleted_at: null,
    },
    select: { id: true, student_id: true, updated_at: true },
    take: MAX_SUBMISSION_COHORT + 1,
  });
  const gradeIds = grades.map((g) => g.id);
  const pending =
    gradeIds.length === 0
      ? null
      : await tx.grade_revisions.findFirst({
          where: {
            tenant_id: tenantId,
            status: 'PENDING',
            grade_id: { in: gradeIds },
          },
          select: { id: true },
        });
  let latest: Date | null = null;
  for (const g of grades) {
    if (latest === null || g.updated_at > latest) latest = g.updated_at;
  }
  return {
    learnerIds: [...new Set(enrolments.map((e) => e.student_id))],
    gradedStudentIds: new Set(grades.map((g) => g.student_id)),
    latestGradeVersion: latest,
    hasPendingCorrection: pending !== null,
  };
}

/** The reviewed assessment version must still be the live one (FR-006). */
export function assertAssessmentVersionCurrent(
  reviewed: string,
  live: Date,
): void {
  if (new Date(reviewed).getTime() !== live.getTime()) {
    throw new ConflictException({
      code: 'GRADE.STALE_BASE_VERSION',
      message:
        'This assessment changed after you opened it. Nothing was submitted; reload to see its current state.',
      current_version: live.toISOString(),
    });
  }
}

/** The reviewed grade version must still be the latest grade version (FR-006). */
export function assertGradeVersionCurrent(
  reviewed: string,
  latest: Date | null,
): void {
  if (latest === null || new Date(reviewed).getTime() !== latest.getTime()) {
    throw new ConflictException({
      code: 'GRADE.STALE_BASE_VERSION',
      message:
        'A grade for this assessment changed after you reviewed it. Nothing was submitted; reload to see the current values.',
      current_version: latest ? latest.toISOString() : null,
    });
  }
}

/** Every enrolled learner needs a grade; a missing grade is never a zero (FR-006). */
export function assertCohortComplete(snapshot: SubmissionSnapshot): void {
  if (snapshot.learnerIds.length === 0) {
    throw new UnprocessableEntityException({
      code: 'GRADE.COHORT_EMPTY',
      message:
        'No enrolled learners are in this class, so there is nothing to submit.',
    });
  }
  const missing = snapshot.learnerIds.filter(
    (id) => !snapshot.gradedStudentIds.has(id),
  ).length;
  if (missing > 0) {
    throw new UnprocessableEntityException({
      code: 'GRADE.INCOMPLETE',
      message:
        'Some learners in this class have no grade yet. Enter every grade before you submit.',
      missing_count: missing,
    });
  }
}

/** A correction in flight on any grade of the assessment blocks the submit. */
export function assertNoPendingCorrection(snapshot: SubmissionSnapshot): void {
  if (snapshot.hasPendingCorrection) {
    throw new ConflictException({
      code: 'GRADE.CORRECTION_PENDING',
      message:
        'A correction or withdrawal is pending on a grade in this assessment. Submit after it is decided.',
    });
  }
}
