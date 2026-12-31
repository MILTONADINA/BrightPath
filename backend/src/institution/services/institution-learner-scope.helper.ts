import { ForbiddenException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { APP_ROLES } from '../../auth/app-roles';
import {
  type ActorOrganizationScope,
  requiredOrganizationRecordScopeWhere,
  resolveActorCapabilityOrganizationScope,
} from '../../common/organization-scope.helper';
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
  granted?: ActorOrganizationScope,
): Promise<{ tenant_id: string; students?: Prisma.studentsWhereInput }> {
  const scope = await staffSchoolScope(
    prisma,
    tenantId,
    userId,
    staffRoles,
    granted,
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

/**
 * The caller's schools for a route over school records: what the grant door
 * answered, else from the principal's role rows.
 */
export function staffSchoolScope(
  prisma: PrismaService,
  tenantId: string,
  userId: string,
  staffRoles: readonly string[] = INSTITUTION_STAFF_ROLES,
  granted?: ActorOrganizationScope,
): Promise<ActorOrganizationScope> {
  if (granted) return Promise.resolve(granted);
  return resolveActorCapabilityOrganizationScope(
    prisma,
    tenantId,
    userId,
    staffRoles,
  );
}

/** Homework belongs to the school of its class, or the one it names. */
export function homeworkSchoolWhere(
  scope: ActorOrganizationScope,
): Prisma.lms_assignmentsWhereInput {
  if (scope.tenantWide) return {};
  const own = requiredOrganizationRecordScopeWhere(scope);
  // Under AND, so a caller's own OR (the due-date status) is not replaced.
  return { AND: [{ OR: [{ classes: { is: own } }, own] }] };
}

/** A record reached through its class belongs to that class's school. */
export async function classSchoolWhere(
  prisma: PrismaService,
  tenantId: string,
  userId: string,
  granted?: ActorOrganizationScope,
) {
  const scope = await staffSchoolScope(
    prisma,
    tenantId,
    userId,
    INSTITUTION_STAFF_ROLES,
    granted,
  );
  if (scope.tenantWide) return {};
  return { classes: { is: requiredOrganizationRecordScopeWhere(scope) } };
}

/**
 * The school a new school record is filed in: none for tenant-wide staff, else
 * the caller's one school. Staff of several schools cannot say which here.
 */
export function soleSchoolOf(scope: ActorOrganizationScope): string | null {
  if (scope.tenantWide) return null;
  if (scope.organizationIds.length === 1) return scope.organizationIds[0];
  throw new ForbiddenException('Name the school this record belongs to');
}

/** `organization_id` of the caller's schools, for a record that must have one. */
export async function ownSchoolWhere(
  prisma: PrismaService,
  tenantId: string,
  userId: string,
) {
  return requiredOrganizationRecordScopeWhere(
    await staffSchoolScope(prisma, tenantId, userId),
  );
}

export async function ownHomeworkWhere(
  prisma: PrismaService,
  tenantId: string,
  userId: string,
  granted?: ActorOrganizationScope,
) {
  return homeworkSchoolWhere(
    await staffSchoolScope(
      prisma,
      tenantId,
      userId,
      INSTITUTION_STAFF_ROLES,
      granted,
    ),
  );
}
