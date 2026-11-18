import { Prisma } from '@prisma/client';
import { APP_ROLES } from '../../auth/app-roles';
import {
  type ActorOrganizationScope,
  requiredOrganizationRecordScopeWhere,
  resolveActorCapabilityOrganizationScope,
} from '../../common/organization-scope.helper';
import { PrismaService } from '../../prisma/prisma.service';
import { assertStudentReachableByActor } from './student-school-access.helper';

/**
 * SEC-F8 / INV-TENANCY-002 (ADR-006 one school per leaf): career-counselling
 * records are confidential learner data. Every staff read or write is bounded
 * by the schools of the role rows that admit the route; a TEACHER@school-A row
 * never reaches a school-B learner. Tenant-wide rows (organization_id NULL)
 * keep tenant-wide reach.
 */
export const CAREER_STAFF_ROLES = [
  APP_ROLES.ADMIN,
  APP_ROLES.TEACHER,
  APP_ROLES.PRINCIPAL,
] as const;

/** GET /secondary/students/:id/career-assessments admits ADMIN/TEACHER as staff. */
const CAREER_STUDENT_READ_STAFF_ROLES = [
  APP_ROLES.ADMIN,
  APP_ROLES.TEACHER,
] as const;

export function resolveCareerStaffScope(
  prisma: PrismaService,
  tenantId: string,
  userId: string,
): Promise<ActorOrganizationScope> {
  return resolveActorCapabilityOrganizationScope(
    prisma,
    tenantId,
    userId,
    CAREER_STAFF_ROLES,
  );
}

/**
 * WHERE fragment for any tenant table with a required `students` relation:
 * the learner's school must be in scope (career assessments, university
 * applications).
 */
export function studentSchoolScopeWhere(
  tenantId: string,
  scope: ActorOrganizationScope,
): { tenant_id: string; students?: Prisma.studentsWhereInput } {
  if (scope.tenantWide) return { tenant_id: tenantId };
  return { tenant_id: tenantId, students: careerStudentScopeWhere(scope) };
}

export function careerScopeWhere(
  tenantId: string,
  scope: ActorOrganizationScope,
): Prisma.career_assessmentsWhereInput {
  return studentSchoolScopeWhere(tenantId, scope);
}

/** students WHERE fragment for the stats cohort. */
export function careerStudentScopeWhere(
  scope: ActorOrganizationScope,
): Prisma.studentsWhereInput {
  return requiredOrganizationRecordScopeWhere(
    scope,
  ) as Prisma.studentsWhereInput;
}

/** Raw-SQL school predicate for career_assessments aliased `ca`. */
export function careerScopeSql(scope: ActorOrganizationScope): Prisma.Sql {
  if (scope.tenantWide) return Prisma.empty;
  if (scope.organizationIds.length === 0) return Prisma.sql`AND FALSE`;
  return Prisma.sql`AND EXISTS (
    SELECT 1 FROM students s
    WHERE s.id = ca.student_id
      AND s.organization_id IN (${Prisma.join(
        scope.organizationIds.map((id) => Prisma.sql`${id}::uuid`),
      )})
  )`;
}

/**
 * Per-student read authorization. A staff row (ADMIN/TEACHER) authorizes only
 * a learner in its own school; otherwise the caller must reach the learner as
 * themself (STUDENT) or as a live guardian (PARENT). A staff row in another
 * school no longer short-circuits the learner ownership check.
 */
export function assertCareerStudentReadable(
  prisma: PrismaService,
  tenantId: string,
  userId: string,
  studentId: string,
  routeRoles?: readonly string[],
): Promise<void> {
  return assertStudentReachableByActor(
    prisma,
    tenantId,
    userId,
    studentId,
    CAREER_STUDENT_READ_STAFF_ROLES,
    routeRoles,
  );
}
