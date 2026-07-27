import { Prisma } from '@prisma/client';
import { ROLE_HIERARCHY } from '../auth/app-roles';

/**
 * Parent/student-only sessions must never inherit the staff draft-grade view.
 * A mixed session containing a staff role remains a staff session.
 */
export function isLearnerOnly(roles: readonly string[] | undefined): boolean {
  return (
    (roles?.length ?? 0) > 0 &&
    roles!.every((role) => (ROLE_HIERARCHY[role] ?? 0) >= 80)
  );
}

/**
 * Legacy grade-level publish stamps verified_at, while the newer workflow
 * releases the assessment without stamping each grade. Requiring either path
 * hides drafts without making one valid release path disappear.
 */
export function learnerGradeVisibilityWhere(
  learnerOnly: boolean,
): Prisma.gradesWhereInput {
  if (!learnerOnly) return {};
  return {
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
    ...currentStudentGradeWhere(),
  };
}

/**
 * Raw-report equivalent of learnerGradeVisibilityWhere. The EXISTS is tenant
 * bound because backend Prisma bypasses RLS, including inside raw SQL.
 */
export const LEARNER_GRADE_VISIBILITY_SQL = Prisma.sql`
  (
    g.verified_at IS NOT NULL
    OR EXISTS (
      SELECT 1
      FROM assessments a
      WHERE a.id = g.assessment_id
        AND a.tenant_id = g.tenant_id
        AND a.status = 'released'
    )
  )
`;

export function learnerGradeVisibilitySql(learnerOnly: boolean): Prisma.Sql {
  return learnerOnly ? LEARNER_GRADE_VISIBILITY_SQL : Prisma.sql`TRUE`;
}
