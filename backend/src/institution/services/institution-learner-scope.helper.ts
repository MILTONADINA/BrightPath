import { Prisma } from '@prisma/client';
import { APP_ROLES } from '../../auth/app-roles';
import { resolveActorCapabilityOrganizationScope } from '../../common/organization-scope.helper';
import { assertStudentInSchoolScope } from '../../counseling/counseling.helpers';
import { PrismaService } from '../../prisma/prisma.service';
import { studentSchoolScopeWhere } from './secondary-career-scope.helper';
import { assertStudentReachableByActor } from './student-school-access.helper';

/**
 * SEC-F8-SIB (INV-TENANCY-002, ADR-006 one school per leaf): the three shapes
 * every institution service over learner-linked rows needs. Prisma bypasses
 * RLS, so a tenant-only predicate hands a TEACHER@school-A every school's
 * learners. Tenant-wide role rows (organization_id NULL) keep tenant reach.
 */
export const INSTITUTION_STAFF_ROLES = [
  APP_ROLES.ADMIN,
  APP_ROLES.TEACHER,
  APP_ROLES.PRINCIPAL,
] as const;

/**
 * WHERE for a tenant table with a required `students` relation, bounded to
 * the caller's schools. A caller with no staff row is refused (403), never
 * widened to the tenant.
 */
export async function learnerListScopeWhere(
  prisma: PrismaService,
  tenantId: string,
  userId: string,
  staffRoles: readonly string[] = INSTITUTION_STAFF_ROLES,
): Promise<{ tenant_id: string; students?: Prisma.studentsWhereInput }> {
  const scope = await resolveActorCapabilityOrganizationScope(
    prisma,
    tenantId,
    userId,
    staffRoles,
  );
  return studentSchoolScopeWhere(tenantId, scope);
}

/** A client student_id on a staff write must be a learner of the caller's schools (404). */
export async function assertLearnerWritable(
  prisma: PrismaService,
  tenantId: string,
  userId: string,
  studentId: string,
  staffRoles: readonly string[] = INSTITUTION_STAFF_ROLES,
): Promise<void> {
  const scope = await resolveActorCapabilityOrganizationScope(
    prisma,
    tenantId,
    userId,
    staffRoles,
  );
  await assertStudentInSchoolScope(prisma, tenantId, studentId, scope);
}

/** One named learner's read: own school staff, the learner, or a live guardian. */
export function assertLearnerReadable(
  prisma: PrismaService,
  tenantId: string,
  userId: string,
  studentId: string,
  staffRoles: readonly string[] = INSTITUTION_STAFF_ROLES,
): Promise<void> {
  return assertStudentReachableByActor(
    prisma,
    tenantId,
    userId,
    studentId,
    staffRoles,
  );
}

/**
 * Base WHERE for a learner-linked read: a named learner must be reachable
 * (own-school staff, the learner, or a live guardian); without one, the list
 * is bounded to the caller's schools and a learner-only caller is refused.
 */
export async function learnerReadScopeWhere(
  prisma: PrismaService,
  tenantId: string,
  userId: string,
  studentId?: string,
  staffRoles: readonly string[] = INSTITUTION_STAFF_ROLES,
): Promise<{ tenant_id: string; students?: Prisma.studentsWhereInput }> {
  if (!studentId) {
    return learnerListScopeWhere(prisma, tenantId, userId, staffRoles);
  }
  await assertLearnerReadable(prisma, tenantId, userId, studentId, staffRoles);
  return { tenant_id: tenantId };
}

/** WHERE over `students` itself (a roster), bounded to the caller's schools. */
export async function learnerRosterScopeWhere(
  prisma: PrismaService,
  tenantId: string,
  userId: string,
  staffRoles: readonly string[] = INSTITUTION_STAFF_ROLES,
): Promise<Prisma.studentsWhereInput> {
  const { students } = await learnerListScopeWhere(
    prisma,
    tenantId,
    userId,
    staffRoles,
  );
  return { tenant_id: tenantId, ...(students ?? {}) };
}
