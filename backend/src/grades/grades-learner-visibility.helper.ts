import { Prisma } from '@prisma/client';
import { LEARNER_ROLES } from '../auth/role-sets';

/**
 * Parent/student-only sessions must never inherit the staff draft-grade view.
 * A mixed session containing a staff role remains a staff session.
 */
export function isLearnerOnly(roles: readonly string[] | undefined): boolean {
  return (
    (roles?.length ?? 0) > 0 && roles!.every((role) => LEARNER_ROLES.has(role))
  );
}

/**
 * F-1 containment: a predicate that matches no legacy grade row. Learner and
 * guardian visibility never keys on `verified_at` (approval evidence only) or
 * on the legacy assessment `released` status: a learner sees a grade only
 * through the academic-publication published read model, whose only
 * FIRST_SCHOOL_PORTAL_V1 audience is AUTHORIZED_STAFF (FR-014, O-01-2).
 */
export const LEARNER_GRADE_CHANNEL_CLOSED: Prisma.gradesWhereInput = {
  id: { in: [] },
};

/**
 * Staff reads keep the soft-delete filter only. A learner-only read (already
 * refused at the route by LearnerGradeChannelClosedGuard) matches nothing, so a
 * service reached another way still answers no legacy grade to a learner.
 */
export function learnerGradeVisibilityWhere(
  learnerOnly: boolean,
): Prisma.gradesWhereInput {
  if (!learnerOnly) return { assessments: { deleted_at: null } };
  return { assessments: { deleted_at: null }, ...LEARNER_GRADE_CHANNEL_CLOSED };
}

/**
 * Staff report-card selection (unchanged): a staff-rendered report card shows
 * grades the legacy workflow verified or released. Never a learner predicate.
 */
export function staffReportedGradeWhere(): Prisma.gradesWhereInput {
  return {
    assessments: { deleted_at: null },
    OR: [
      { verified_at: { not: null } },
      { assessments: { status: 'released' } },
    ],
  };
}

/**
 * Current gradebooks and cohort ranks must exclude a soft-deleted student.
 * Student deletion intentionally retains grade history, so filtering only
 * grades.deleted_at would otherwise put the withdrawn learner back on screen.
 */
export function currentStudentGradeWhere(): Prisma.gradesWhereInput {
  return { students: { deleted_at: null } };
}

export function currentAssessmentGradeWhere(
  assessmentId: string,
  tenantId: string,
): Prisma.gradesWhereInput {
  return {
    deleted_at: null,
    assessment_id: assessmentId,
    tenant_id: tenantId,
    assessments: { deleted_at: null },
    ...currentStudentGradeWhere(),
  };
}
