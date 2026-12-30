import {
  scopeCoversOrganization,
  type ActorOrganizationScope,
} from '../../common/organization-scope.helper';
import type { PrismaService } from '../../prisma/prisma.service';
import {
  recordNotFound,
  type RecordBoundaryDb,
} from '../record-boundary-common.helper';
import type { ProjectionScope } from './attendance-projection-source.helper';
import {
  liveAssignmentOnly,
  type AssignmentReaderClient,
} from '../../teacher/teaching-assignee.helper';

/**
 * Who may see which attendance projection (FR-015). A learner sees only their
 * own course percentages; a guardian only a linked learner's; an instructor
 * only the rosters they are assigned to. Every refusal is the same
 * non-disclosing 404 as an absent record. Each query carries the tenant AND the
 * school predicate (Prisma bypasses RLS).
 */

type AccessReader = Pick<
  PrismaService,
  | 'students'
  | 'student_guardians'
  | 'classes'
  | 'staff'
  | 'class_sections'
  | 'class_subjects'
> &
  AssignmentReaderClient;

/** The learner's school when the caller IS the learner or a linked guardian. */
export async function resolveOwnLearner(
  prisma: AccessReader,
  tenantId: string,
  actorId: string,
  studentId: string,
): Promise<ProjectionScope> {
  const learner = await prisma.students.findFirst({
    where: { id: studentId, tenant_id: tenantId },
    select: { organization_id: true, profile_id: true },
  });
  if (!learner) throw recordNotFound();
  const scope = { tenantId, organizationId: learner.organization_id };
  if (learner.profile_id && learner.profile_id === actorId) return scope;
  const link = await prisma.student_guardians.findFirst({
    where: {
      tenant_id: tenantId,
      student_id: studentId,
      students: {
        tenant_id: tenantId,
        organization_id: learner.organization_id,
      },
      guardians: { tenant_id: tenantId, user_id: actorId },
    },
    select: { id: true },
  });
  if (!link) throw recordNotFound();
  return scope;
}

/**
 * The cohort when the caller is ASSIGNED to it: its homeroom teacher, a
 * section's class teacher, or a subject teacher in one of its sections. There
 * is deliberately no privileged-role bypass: FR-015 confines instructors to
 * assigned rosters, and a school-wide view is a separate operation.
 */
export async function resolveAssignedCohort(
  prisma: AccessReader,
  tenantId: string,
  actorId: string,
  roleScope: ActorOrganizationScope,
  cohortId: string,
): Promise<{ scope: ProjectionScope; cohort: { id: string; name: string } }> {
  const cohort = await prisma.classes.findFirst({
    where: { id: cohortId, tenant_id: tenantId },
    select: {
      id: true,
      name: true,
      organization_id: true,
      class_teacher_id: true,
    },
  });
  if (!cohort || !scopeCoversOrganization(roleScope, cohort.organization_id)) {
    throw recordNotFound();
  }
  const scope = { tenantId, organizationId: cohort.organization_id };
  const staff = await prisma.staff.findFirst({
    where: {
      tenant_id: tenantId,
      organization_id: cohort.organization_id,
      user_id: actorId,
      deleted_at: null,
    },
    select: { id: true },
  });
  const assigned =
    (staff !== null && cohort.class_teacher_id === staff.id) ||
    (staff !== null &&
      (await prisma.class_sections.findFirst({
        where: {
          tenant_id: tenantId,
          class_id: cohortId,
          class_teacher_id: staff.id,
        },
        select: { id: true },
      })) !== null) ||
    (await prisma.class_subjects.findFirst({
      where: {
        tenant_id: tenantId,
        teacher_id: actorId,
        ...(await liveAssignmentOnly(prisma, tenantId, actorId)),
        class_sections: { tenant_id: tenantId, class_id: cohortId },
      },
      select: { id: true },
    })) !== null;
  if (!assigned) throw recordNotFound();
  return { scope, cohort: { id: cohort.id, name: cohort.name } };
}

/** A page of the cohorts the learner holds (or held) a membership in, by id. */
export function learnerCohortPage(
  tx: RecordBoundaryDb,
  scope: ProjectionScope,
  studentId: string,
  cursor: string | undefined,
  limit: number,
): Promise<{ id: string; name: string }[]> {
  return tx.classes.findMany({
    where: {
      tenant_id: scope.tenantId,
      organization_id: scope.organizationId,
      ...(cursor ? { id: { gt: cursor } } : {}),
      class_sections: {
        some: {
          tenant_id: scope.tenantId,
          student_enrollments: {
            some: { tenant_id: scope.tenantId, student_id: studentId },
          },
        },
      },
    },
    select: { id: true, name: true },
    orderBy: { id: 'asc' },
    take: limit + 1,
  });
}

/** A page of the learners enrolled (now or before) in the cohort, by id. */
export async function cohortLearnerPage(
  tx: RecordBoundaryDb,
  scope: ProjectionScope,
  cohortId: string,
  cursor: string | undefined,
  limit: number,
): Promise<string[]> {
  const rows = await tx.student_enrollments.findMany({
    where: {
      tenant_id: scope.tenantId,
      class_sections: { tenant_id: scope.tenantId, class_id: cohortId },
      students: {
        tenant_id: scope.tenantId,
        organization_id: scope.organizationId,
      },
      ...(cursor ? { student_id: { gt: cursor } } : {}),
    },
    select: { student_id: true },
    distinct: ['student_id'],
    orderBy: { student_id: 'asc' },
    take: limit + 1,
  });
  return rows.map((r) => r.student_id);
}
