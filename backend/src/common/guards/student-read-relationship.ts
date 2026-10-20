import { APP_ROLES, normalizeRole } from '../../auth/app-roles';
import { teacherTeachesStudent } from '../../guardians/guardians-access.helper';
import { isLearnerOnly } from '../../grades/grades-learner-visibility.helper';
import { PrismaService } from '../../prisma/prisma.service';
import type { ActorRoleRow } from '../organization-scope.helper';

/**
 * INV-TENANCY-013 — a teacher's authority over ONE student is a teaching
 * relationship, not the school. School-wide roles (admin, principal, deputy...)
 * keep school scope; learner roles are decided by ParentChildGuard.
 */
const TEACHER_BOUND_ROLES: ReadonlySet<string> = new Set([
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
 * May this actor read `student`? Evaluated per role row: only rows whose school
 * covers the student count, so ADMIN@school-1 never donates authority over a
 * school-2 student that only TEACHER@school-2 covers.
 */
export async function studentReadRelationshipHolds(
  prisma: PrismaService,
  actor: StudentReadActor,
  student: { id: string; organization_id: string },
): Promise<boolean> {
  const roles = (actor.authorizedRoleRows ?? [])
    .filter(
      (row) =>
        (row.organization_id ?? null) === null ||
        row.organization_id === student.organization_id,
    )
    .map((row) => normalizeRole(row.role))
    .filter((role): role is NonNullable<typeof role> => role !== null);
  if (
    roles.some(
      (role) => !TEACHER_BOUND_ROLES.has(role) && !isLearnerOnly([role]),
    )
  ) {
    return true;
  }
  if (!roles.some((role) => TEACHER_BOUND_ROLES.has(role))) return false;
  return teacherTeachesStudent(
    prisma,
    actor.tenantId,
    actor.userId,
    student.id,
    student.organization_id,
  );
}
