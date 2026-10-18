import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { isUndefinedTableError } from '../../common/pg-error.util';
import {
  type ActorOrganizationScope,
  type ActorRoleRow,
  roleRowsAuthorizingCapabilities,
  scopeCoversOrganization,
  scopeFromRoleRows,
} from '../../common/organization-scope.helper';
import { APP_ROLES } from '../../auth/app-roles';
import { requireCallerStudentId } from './primary-student-resolve.helper';

const CAREER_READ_STAFF_ROLES = [
  APP_ROLES.ADMIN,
  APP_ROLES.TEACHER,
  APP_ROLES.PRINCIPAL,
] as const;
const CAREER_STUDENT_ROLE = [APP_ROLES.STUDENT] as const;
const CAREER_PARENT_ROLE = [APP_ROLES.PARENT] as const;
const CAREER_WRITE_STAFF_ROLES = [APP_ROLES.TEACHER] as const;

interface CareerStudent {
  id: string;
  organization_id: string;
  profile_id: string | null;
}

interface CareerInterestInput {
  student_id?: string;
  interest: string;
  notes?: string;
}

function requireAuthorizedRows(
  rows: ActorRoleRow[] | undefined,
): ActorRoleRow[] {
  if (!rows?.length) {
    throw new ForbiddenException(
      'Route-authorizing role rows are required for career interests',
    );
  }
  return rows;
}

function scopeFor(
  rows: readonly ActorRoleRow[],
  roles: readonly string[],
): ActorOrganizationScope {
  return scopeFromRoleRows(roleRowsAuthorizingCapabilities(rows, roles));
}

function hasScope(scope: ActorOrganizationScope): boolean {
  return scope.tenantWide || scope.organizationIds.length > 0;
}

function organizationSql(scope: ActorOrganizationScope): Prisma.Sql {
  if (scope.tenantWide) return Prisma.empty;
  if (scope.organizationIds.length === 0) return Prisma.sql`AND FALSE`;
  return Prisma.sql`AND s.organization_id IN (${Prisma.join(
    scope.organizationIds.map((id) => Prisma.sql`${id}::uuid`),
  )})`;
}

async function loadCareerStudent(
  prisma: PrismaService,
  tenantId: string,
  studentId: string,
): Promise<CareerStudent> {
  const student = await prisma.students.findFirst({
    where: { id: studentId, tenant_id: tenantId, deleted_at: null },
    select: { id: true, organization_id: true, profile_id: true },
  });
  if (!student) throw new NotFoundException('Student not found');
  return student;
}

async function isLinkedParent(
  prisma: PrismaService,
  tenantId: string,
  actorUserId: string,
  studentId: string,
): Promise<boolean> {
  const guardian = await prisma.guardians.findFirst({
    where: {
      user_id: actorUserId,
      tenant_id: tenantId,
      student_guardians: {
        some: { student_id: studentId, tenant_id: tenantId },
      },
    },
    select: { id: true },
  });
  return guardian !== null;
}

async function resolveReadScope(
  prisma: PrismaService,
  tenantId: string,
  actorUserId: string,
  student: CareerStudent,
  rows: readonly ActorRoleRow[],
): Promise<ActorOrganizationScope> {
  const staffScope = scopeFor(rows, CAREER_READ_STAFF_ROLES);
  if (scopeCoversOrganization(staffScope, student.organization_id)) {
    return staffScope;
  }

  const studentScope = scopeFor(rows, CAREER_STUDENT_ROLE);
  if (
    student.profile_id === actorUserId &&
    scopeCoversOrganization(studentScope, student.organization_id)
  ) {
    return studentScope;
  }

  const parentScope = scopeFor(rows, CAREER_PARENT_ROLE);
  if (
    scopeCoversOrganization(parentScope, student.organization_id) &&
    (await isLinkedParent(prisma, tenantId, actorUserId, student.id))
  ) {
    return parentScope;
  }

  // Fail as an object miss so a scoped caller cannot enumerate another school.
  throw new NotFoundException('Student not found');
}

function resolveWriteScope(
  actorUserId: string,
  student: CareerStudent,
  rows: readonly ActorRoleRow[],
): ActorOrganizationScope {
  const staffScope = scopeFor(rows, CAREER_WRITE_STAFF_ROLES);
  if (scopeCoversOrganization(staffScope, student.organization_id)) {
    return staffScope;
  }

  const studentScope = scopeFor(rows, CAREER_STUDENT_ROLE);
  if (
    student.profile_id === actorUserId &&
    scopeCoversOrganization(studentScope, student.organization_id)
  ) {
    return studentScope;
  }

  throw new NotFoundException('Student not found');
}

/**
 * Organization-scoped career-interest read; an absent TABLE degrades to an
 * empty list. Extracted from JssAssessmentsService to keep that service under
 * the god-files line limit.
 *
 * R113-04: both queries ordered by `created_at` — a column
 * student_career_interests has never had. Its timestamp column is `recorded_at`
 * (baseline migration.sql:5890-5900), so every read raised 42703 and the
 * blanket catch turned it into an empty list: a student's recorded career
 * interests were permanently invisible AND the failure was invisible too. The
 * catch is now narrowed to a genuinely-absent relation so the next column drift
 * surfaces as a 500 instead of silently emptying the page.
 */
export async function fetchCareerInterests(
  prisma: PrismaService,
  tenantId: string,
  actorUserId: string,
  studentId?: string,
  authorizedRoleRows?: ActorRoleRow[],
) {
  const rows = requireAuthorizedRows(authorizedRoleRows);
  let scope: ActorOrganizationScope;
  if (studentId) {
    const student = await loadCareerStudent(prisma, tenantId, studentId);
    scope = await resolveReadScope(
      prisma,
      tenantId,
      actorUserId,
      student,
      rows,
    );
  } else {
    // A mixed TEACHER@A + STUDENT@B caller gets only A here. The end-user row
    // can authorize this route, but it cannot donate B to the staff list.
    scope = scopeFor(rows, CAREER_READ_STAFF_ROLES);
    if (!hasScope(scope)) {
      throw new ForbiddenException('A staff role is required to list students');
    }
  }

  const scopeSql = organizationSql(scope);
  const studentSql = studentId
    ? Prisma.sql`AND sci.student_id = ${studentId}::uuid`
    : Prisma.empty;
  try {
    return await prisma.$queryRaw<Record<string, unknown>[]>(Prisma.sql`
      SELECT sci.*
        FROM student_career_interests sci
        JOIN students s
          ON s.id = sci.student_id
         AND s.tenant_id = ${tenantId}::uuid
         AND s.deleted_at IS NULL
       WHERE sci.tenant_id = ${tenantId}::uuid
         ${scopeSql}
         ${studentSql}
       ORDER BY sci.recorded_at DESC
       LIMIT 200
    `);
  } catch (error) {
    if (!isUndefinedTableError(error)) throw error;
    return [] as unknown[];
  }
}

/**
 * INV-TENANCY-002 / INV-SEC-004: resolve the server-owned student identity and
 * organization before either raw write, then retain that same organization
 * predicate in both SQL statements (Prisma's backend connection bypasses RLS).
 */
export async function saveCareerInterest(
  prisma: PrismaService,
  tenantId: string,
  actorUserId: string,
  data: CareerInterestInput,
  authorizedRoleRows?: ActorRoleRow[],
) {
  const rows = requireAuthorizedRows(authorizedRoleRows);
  // req.user.sub is profiles.id, never students.id. This preserves the
  // c29:2 self-service correction while supplied ids remain server-validated.
  const studentId =
    data.student_id ??
    (await requireCallerStudentId(prisma, actorUserId, tenantId));
  const student = await loadCareerStudent(prisma, tenantId, studentId);
  const scope = resolveWriteScope(actorUserId, student, rows);
  const scopeSql = organizationSql(scope);
  const studentExists = Prisma.sql`
    EXISTS (
      SELECT 1
        FROM students s
       WHERE s.id = ${studentId}::uuid
         AND s.tenant_id = ${tenantId}::uuid
         AND s.deleted_at IS NULL
         ${scopeSql}
    )
  `;

  try {
    const updated = await prisma.$executeRaw(Prisma.sql`
      UPDATE student_career_interests
         SET notes = ${data.notes || null}
       WHERE tenant_id = ${tenantId}::uuid
         AND student_id = ${studentId}::uuid
         AND career_cluster = ${data.interest}
         AND ${studentExists}
    `);
    if (updated === 0) {
      const inserted = await prisma.$executeRaw(Prisma.sql`
        INSERT INTO student_career_interests
          (tenant_id, student_id, career_cluster, notes, recorded_at)
        SELECT ${tenantId}::uuid, ${studentId}::uuid, ${data.interest},
               ${data.notes || null}, NOW()
         WHERE ${studentExists}
      `);
      if (inserted === 0) throw new NotFoundException('Student not found');
    }
    return { success: true };
  } catch (error) {
    // Only a genuinely absent optional relation may degrade. Column drift,
    // type errors and authorization misses must remain non-2xx.
    if (!isUndefinedTableError(error)) throw error;
    return {
      success: false,
      message: 'Career interests table not available',
    };
  }
}
