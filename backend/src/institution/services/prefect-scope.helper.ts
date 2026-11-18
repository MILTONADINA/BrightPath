import { NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { APP_ROLES } from '../../auth/app-roles';
import { resolveActorCapabilityOrganizationScope } from '../../common/organization-scope.helper';
import { assertStudentInSchoolScope } from '../../counseling/counseling.helpers';
import { PrismaService } from '../../prisma/prisma.service';
import { studentSchoolScopeWhere } from './secondary-career-scope.helper';

/**
 * SEC-F8-SIB (INV-TENANCY-002, ADR-006 one school per leaf): a prefect board
 * row belongs to the school of its learner. Every read and write is bounded by
 * the schools of the role rows that admit the route, so a TEACHER@school-A or
 * STUDENT@school-A never sees or edits school B's board or duty roster.
 * Tenant-wide rows (organization_id NULL) keep tenant-wide reach.
 */
export const PREFECT_READ_ROLES = [
  APP_ROLES.ADMIN,
  APP_ROLES.TEACHER,
  APP_ROLES.PRINCIPAL,
  APP_ROLES.STUDENT,
] as const;
export const PREFECT_STAFF_ROLES = [
  APP_ROLES.ADMIN,
  APP_ROLES.TEACHER,
  APP_ROLES.PRINCIPAL,
] as const;
export const PREFECT_DUTY_WRITE_ROLES = [
  APP_ROLES.ADMIN,
  APP_ROLES.PRINCIPAL,
] as const;

/** prefect_board WHERE bounded to the caller's schools for `roles`. */
export async function prefectBoardScopeWhere(
  prisma: PrismaService,
  tenantId: string,
  userId: string,
  roles: readonly string[],
): Promise<Prisma.prefect_boardWhereInput> {
  const scope = await resolveActorCapabilityOrganizationScope(
    prisma,
    tenantId,
    userId,
    roles,
  );
  return studentSchoolScopeWhere(tenantId, scope);
}

/** A client student_id must be a learner of one of the caller's schools. */
export async function assertPrefectCandidateInScope(
  prisma: PrismaService,
  tenantId: string,
  userId: string,
  studentId: string,
): Promise<void> {
  const scope = await resolveActorCapabilityOrganizationScope(
    prisma,
    tenantId,
    userId,
    PREFECT_STAFF_ROLES,
  );
  await assertStudentInSchoolScope(prisma, tenantId, studentId, scope);
}

/** A client prefect id must be on a board of one of the caller's schools. */
export async function findPrefectInScope(
  prisma: PrismaService,
  tenantId: string,
  userId: string,
  prefectId: string,
  roles: readonly string[],
  idOnly = false,
) {
  const where = {
    id: prefectId,
    ...(await prefectBoardScopeWhere(prisma, tenantId, userId, roles)),
  };
  const prefect = idOnly
    ? await prisma.prefect_board.findFirst({ where, select: { id: true } })
    : await prisma.prefect_board.findFirst({ where });
  if (!prefect) throw new NotFoundException('Prefect not found');
  return prefect;
}

/** prefect_duty_roster WHERE: only duties of prefects on in-scope boards. */
export async function prefectRosterScopeWhere(
  prisma: PrismaService,
  tenantId: string,
  userId: string,
): Promise<Prisma.prefect_duty_rosterWhereInput> {
  const board = await prefectBoardScopeWhere(
    prisma,
    tenantId,
    userId,
    PREFECT_READ_ROLES,
  );
  if (!board.students) return { tenant_id: tenantId };
  return { tenant_id: tenantId, prefect_board: board };
}
