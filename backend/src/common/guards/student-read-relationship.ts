import { APP_ROLES, normalizeRole } from '../../auth/app-roles';
import {
  teacherTeachesSection,
  teacherTeachesStudent,
} from '../../guardians/guardians-access.helper';
import { isLearnerOnly } from '../../grades/grades-learner-visibility.helper';
import { PrismaService } from '../../prisma/prisma.service';
import type { ActorRoleRow } from '../organization-scope.helper';

/**
 * INV-TENANCY-013 — a teacher's authority over ONE student is a teaching
 * relationship, not the school. School-wide roles (admin, principal, deputy...)
 * keep school scope; learner roles are decided by ParentChildGuard.
 */
export const TEACHER_BOUND_ROLES: ReadonlySet<string> = new Set([
  APP_ROLES.TEACHER,
  APP_ROLES.CLASS_TEACHER,
]);

export interface StudentReadActor {
  tenantId: string;
  userId: string;
  /** Rows that authorized the route (RolesGuard `authorizedRoleRows`). */
  authorizedRoleRows?: readonly ActorRoleRow[];
}

/**
 * How a reader's role rows cover ONE school. Evaluated per role row: only rows
 * whose school covers `organizationId` count, so ADMIN@school-1 never donates
 * authority over a school-2 record that only TEACHER@school-2 covers.
 *  - 'school'  : a school-wide role (admin, principal, ...) covers it;
 *  - 'teacher' : only teacher-bound rows cover it, so a teaching relationship
 *                to the record must also be proved;
 *  - 'none'    : no row covers it.
 */
export function readerAuthorityIn(
  actor: Pick<StudentReadActor, 'authorizedRoleRows'>,
  /** `null`: a record that belongs to no school - only tenant-wide (null-school) rows cover it. */
  organizationId: string | null,
): 'school' | 'teacher' | 'none' {
  const roles = (actor.authorizedRoleRows ?? [])
    .filter(
      (row) =>
        (row.organization_id ?? null) === null ||
        (organizationId !== null && row.organization_id === organizationId),
    )
    .map((row) => normalizeRole(row.role))
    .filter((role): role is NonNullable<typeof role> => role !== null);
  if (
    roles.some(
      (role) => !TEACHER_BOUND_ROLES.has(role) && !isLearnerOnly([role]),
    )
  ) {
    return 'school';
  }
  return roles.some((role) => TEACHER_BOUND_ROLES.has(role))
    ? 'teacher'
    : 'none';
}

/** May this actor read `student`? See {@link readerAuthorityIn}. */
export async function studentReadRelationshipHolds(
  prisma: PrismaService,
  actor: StudentReadActor,
  student: { id: string; organization_id: string },
): Promise<boolean> {
  const authority = readerAuthorityIn(actor, student.organization_id);
  if (authority !== 'teacher') return authority === 'school';
  return teacherTeachesStudent(
    prisma,
    actor.tenantId,
    actor.userId,
    student.id,
    student.organization_id,
  );
}

/**
 * May this actor read the roster of a class section of `organizationId`? A
 * teacher needs the same relationship the per-student read requires: class
 * teacher of the section, or a timetable assignment in it.
 */
export async function sectionReadRelationshipHolds(
  prisma: PrismaService,
  actor: StudentReadActor,
  section: { id: string; organization_id: string },
): Promise<boolean> {
  const authority = readerAuthorityIn(actor, section.organization_id);
  if (authority !== 'teacher') return authority === 'school';
  return teacherTeachesSection(
    prisma,
    actor.tenantId,
    actor.userId,
    section.id,
    section.organization_id,
  );
}
