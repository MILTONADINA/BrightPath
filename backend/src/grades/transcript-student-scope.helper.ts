import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { PrismaService } from '../prisma/prisma.service';
import { normalizeRole } from '../auth/app-roles';
import {
  resolveActorRoleRows,
  rolesEffectiveInOrganization,
  type UserRoleScopeReader,
} from '../common/organization-scope.helper';
import type { GradeReadCaller } from './grades-read-authorization.helper';
import { transcriptActorSchoolIds } from './transcript-request-scope.helper';

/**
 * ADR-006 school predicate for a student the caller records a transcript-related
 * decision about (an award decision). Same staff-row scope as a transcript request:
 * a student in a sibling school is the same "not found" as a missing student.
 */
export async function transcriptStudentSchoolWhere(
  prisma: UserRoleScopeReader,
  tenantId: string,
  userId: string,
): Promise<Prisma.studentsWhereInput> {
  const schools = await transcriptActorSchoolIds(prisma, tenantId, userId);
  if (schools === null) return { tenant_id: tenantId };
  return { tenant_id: tenantId, organization_id: { in: schools } };
}

/**
 * The learner must exist, not be deleted, and be in one of the caller's schools; anything
 * else is the same 404 as a missing learner. Role authority for the operation is the
 * route's @Roles; this is the school predicate only (ADR-006).
 */
export async function assertStudentInActorSchool(
  prisma: PrismaService,
  tenantId: string,
  userId: string,
  studentId: string,
): Promise<void> {
  const where = await transcriptStudentSchoolWhere(prisma, tenantId, userId);
  const student = await prisma.students.findFirst({
    where: { id: studentId, deleted_at: null, ...where },
    select: { id: true },
  });
  if (!student) throw new NotFoundException('Student not found');
}

/** Roles the standing and support routes admit as decision-making staff. */
const STANDING_STAFF_ROLES = [
  'admin',
  'school_admin',
  'principal',
  'registrar',
  'director_of_studies',
];

const normalizedRoles = (roles: readonly string[]) =>
  roles.map((role) => normalizeRole(role) ?? role.toLowerCase());

/** True when any requested role is a decision-making staff role. */
export function hasStandingStaffRole(caller: GradeReadCaller): boolean {
  return normalizedRoles(caller.roles ?? []).some((role) =>
    STANDING_STAFF_ROLES.includes(role),
  );
}

/**
 * FR-023 / US-90.12: the actor must be CURRENT staff at the learner's own school: one of
 * the roles they request is held, now, in a role row for that school (or tenant-wide)
 * and is a decision-making role. A row for a sibling school, a learner or teaching role,
 * or a role the caller does not request authorizes nothing.
 */
export async function assertCurrentStaffAtStudentSchool(
  prisma: PrismaService,
  tenantId: string,
  caller: GradeReadCaller,
  studentId: string,
): Promise<void> {
  if (!tenantId || !caller.userId || !caller.roles?.length) {
    throw new ForbiddenException('Missing standing decision authority');
  }
  const student = await prisma.students.findFirst({
    where: { id: studentId, tenant_id: tenantId, deleted_at: null },
    select: { organization_id: true },
  });
  if (!student) throw new NotFoundException('Student not found');
  const rows = await resolveActorRoleRows(prisma, tenantId, caller.userId);
  const requested = normalizedRoles(caller.roles);
  const authorized = normalizedRoles(
    rolesEffectiveInOrganization(rows, student.organization_id),
  ).some(
    (role) => requested.includes(role) && STANDING_STAFF_ROLES.includes(role),
  );
  if (!authorized) {
    throw new ForbiddenException(
      'No current staff role authorizes this decision for the learner school',
    );
  }
}
