import type { Prisma } from '@prisma/client';
import {
  assigneesCountingAt,
  type AssignmentReaderClient,
} from '../teacher/teaching-assignee.helper';

/** Sections of one cohort are few; more assignees than this are not examined. */
const ASSIGNEE_BOUND = 200;

/**
 * BP-ASSESSMENT-DEFINE-001 (feature-02 FR-002; authorization predicate at feature-02
 * line 155: "authenticated principal, exact capability, tenant_id + leaf organization_id,
 * live assignment for the subject/cohort/period (definition)").
 *
 * The define and change routes are admitted only by the BP-ASSESSMENT-DEFINE-001 grant, and
 * the closed catalogue gives that capability to the school administrator alone
 * (first-school-role.catalogue.ts ROLE_CAPABILITIES; LB-06-F01/OWNER-GRANT-001). The
 * administrator is a leaf-wide definer who normally teaches nothing, so the live assignment
 * the commit requires is the assignment of the subject/cohort/period itself: an ACTIVE class
 * section of the cohort, in the target school and the period's academic year, held by a staff
 * member. A pair nobody teaches is still refused (NO_ASSIGNMENT), and an assignment held in a
 * sibling school of the same tenant never satisfies a definition written under
 * `organizationId` (FR-004). Every predicate carries tenant_id (service_role bypasses RLS).
 */
export async function hasLiveDefinableAssignment(
  tx: Pick<Prisma.TransactionClient, 'class_subjects' | 'terms'> &
    AssignmentReaderClient,
  tenantId: string,
  cohortId: string,
  subjectId: string,
  organizationId: string,
  periodId: string,
): Promise<boolean> {
  const period = await tx.terms.findFirst({
    where: { id: periodId, tenant_id: tenantId },
    select: { academic_year_id: true },
  });
  if (!period) return false;
  const where = {
    tenant_id: tenantId,
    subject_id: subjectId,
    teacher_id: { not: null },
    class_sections: {
      is_active: true,
      class_id: cohortId,
      tenant_id: tenantId,
      classes: {
        organization_id: organizationId,
        tenant_id: tenantId,
        academic_year_id: period.academic_year_id,
      },
    },
  } satisfies Prisma.class_subjectsWhereInput;
  const row = await tx.class_subjects.findFirst({
    where,
    select: { id: true, teacher_id: true },
  });
  if (row === null) return false;
  // Feature 31 FR-001: the pair is taught only while one assignment counts.
  const counts = async (teacherIds: (string | null)[]) =>
    (
      await assigneesCountingAt(
        tx,
        tenantId,
        organizationId,
        teacherIds.filter((id): id is string => id !== null),
      )
    ).size > 0;
  if (await counts([row.teacher_id])) return true;
  const others = await tx.class_subjects.findMany({
    where,
    select: { teacher_id: true },
    distinct: ['teacher_id'],
    take: ASSIGNEE_BOUND,
  });
  return counts(others.map((other) => other.teacher_id));
}
