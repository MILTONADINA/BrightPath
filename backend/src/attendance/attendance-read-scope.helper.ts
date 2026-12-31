import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { normalizeRole } from '../auth/app-roles';
import {
  type ActorRoleRow,
  resolveActorRoleRows,
  roleRowsAuthorizingCapabilities,
} from '../common/organization-scope.helper';
import { PrismaService } from '../prisma/prisma.service';
import { ENROLLED_STATUSES } from '../students/enrollment-status';
import { ATTENDANCE_STAFF_READ_ROLES } from './attendance-access';
import { liveAssignmentOnly } from '../teacher/teaching-assignee.helper';

/**
 * INV-TENANCY-013: a class or learner outside the caller's read scope answers
 * exactly like a missing one (404, the module's `<thing> not found` shape). A
 * caller with no attendance role row for the read at all is an authorization
 * refusal and stays 403.
 */
export const ATTENDANCE_CLASS_NOT_FOUND = 'Attendance class not found';
export const ATTENDANCE_LEARNER_NOT_FOUND = 'Attendance learner not found';
export const ATTENDANCE_READ_ROLE_REQUIRED =
  'No attendance role row authorizes this read';

const SCHOOL_READ_ROLES = new Set([
  'admin',
  'school_admin',
  'principal',
  'deputy_principal',
  'senior_master',
  'owner',
  'org_admin',
  'platform_admin',
]);

interface AttendanceReadBranch {
  /** The role row's school leaf; null for a tenant-wide role row. */
  organizationId: string | null;
  /** True for a school-wide role row: no teaching link is required. */
  schoolWide: boolean;
  classes: Prisma.classesWhereInput;
}

/** One class branch per attendance role row, each paired with its school. */
async function attendanceReadBranches(
  prisma: PrismaService,
  tenantId: string,
  userId: string,
  roles: readonly string[] = [],
  roleRowsSnapshot?: readonly ActorRoleRow[],
): Promise<AttendanceReadBranch[]> {
  const requested = new Set(
    roles
      .map((role) => normalizeRole(role))
      .filter((role): role is NonNullable<typeof role> => role !== null),
  );
  const roleRows = roleRowsAuthorizingCapabilities(
    roleRowsSnapshot ?? (await resolveActorRoleRows(prisma, tenantId, userId)),
    ATTENDANCE_STAFF_READ_ROLES,
  ).filter((row) => {
    const role = normalizeRole(row.role);
    return role !== null && (requested.size === 0 || requested.has(role));
  });
  const staff = await prisma.staff.findFirst({
    where: {
      tenant_id: tenantId,
      deleted_at: null,
      OR: [{ user_id: userId }, { profile_id: userId }],
    },
    select: { id: true },
  });
  const branches: AttendanceReadBranch[] = [];
  for (const row of roleRows) {
    const role = normalizeRole(row.role);
    if (!role) continue;
    const organization = row.organization_id
      ? { organization_id: row.organization_id }
      : {};
    const organizationId = row.organization_id ?? null;
    if (SCHOOL_READ_ROLES.has(role)) {
      branches.push({
        organizationId,
        schoolWide: true,
        classes: organization,
      });
      continue;
    }
    branches.push({
      organizationId,
      schoolWide: false,
      classes: {
        ...organization,
        OR: [
          ...(staff ? [{ class_teacher_id: staff.id }] : []),
          {
            class_sections: {
              some: {
                tenant_id: tenantId,
                OR: [
                  ...(staff ? [{ class_teacher_id: staff.id }] : []),
                  {
                    class_subjects: {
                      some: {
                        tenant_id: tenantId,
                        teacher_id: userId,
                        ...(await liveAssignmentOnly(prisma, tenantId, userId)),
                      },
                    },
                  },
                ],
              },
            },
          },
        ],
      },
    });
  }
  return branches;
}

/** Canonical class predicate pairing each attendance role row with its school. */
export async function attendanceClassReadWhere(
  prisma: PrismaService,
  tenantId: string,
  userId: string,
  roles: readonly string[] = [],
  roleRowsSnapshot?: readonly ActorRoleRow[],
): Promise<Prisma.classesWhereInput> {
  const branches = await attendanceReadBranches(
    prisma,
    tenantId,
    userId,
    roles,
    roleRowsSnapshot,
  );
  return {
    tenant_id: tenantId,
    OR: branches.length ? branches.map((b) => b.classes) : [{ id: { in: [] } }],
  };
}

export async function attendanceRecordReadWhere(
  prisma: PrismaService,
  tenantId: string,
  userId: string,
  roles: readonly string[] = [],
): Promise<Prisma.attendance_recordsWhereInput> {
  // FR-016: the register's OWN school leaf is predicated on every branch, next
  // to its class relation. A school role row reads only registers stamped with
  // that school; a tenant-wide role row reads only registers whose leaf is
  // resolved (NULL is never a wildcard).
  const branches = await attendanceReadBranches(
    prisma,
    tenantId,
    userId,
    roles,
  );
  return {
    tenant_id: tenantId,
    OR: branches.length
      ? branches.map((branch) => ({
          organization_id: branch.organizationId ?? { not: null },
          classes: { is: { tenant_id: tenantId, ...branch.classes } },
        }))
      : [{ id: { in: [] } }],
  };
}

export async function assertAttendanceClassReadable(
  prisma: PrismaService,
  tenantId: string,
  userId: string,
  classId: string,
  roles: readonly string[] = [],
): Promise<void> {
  await readableAttendanceClass(prisma, tenantId, userId, classId, roles, {
    id: true,
  });
}

/**
 * INV-TENANCY-013 (FR-016): the school of a class the caller may read
 * registers for, resolved by ONE predicate carrying tenant, the caller's
 * school/teaching branches and the class id. A sibling-school, foreign-tenant
 * or missing class gets the same 404, and no other school's policy is read.
 */
export async function requireAttendanceClassReadableOrganization(
  prisma: PrismaService,
  tenantId: string,
  userId: string,
  classId: string,
  roles: readonly string[] = [],
): Promise<string> {
  const found = await readableAttendanceClass(
    prisma,
    tenantId,
    userId,
    classId,
    roles,
    { organization_id: true },
  );
  return found.organization_id;
}

/** One class read: no attendance role row is 403; any unmatched id is 404. */
async function readableAttendanceClass<S extends Prisma.classesSelect>(
  prisma: PrismaService,
  tenantId: string,
  userId: string,
  classId: string,
  roles: readonly string[],
  select: S,
): Promise<Prisma.classesGetPayload<{ select: S }>> {
  const branches = await attendanceReadBranches(
    prisma,
    tenantId,
    userId,
    roles,
  );
  if (!branches.length) {
    throw new ForbiddenException(ATTENDANCE_READ_ROLE_REQUIRED);
  }
  const found = await prisma.classes.findFirst({
    where: {
      id: classId,
      tenant_id: tenantId,
      OR: branches.map((branch) => branch.classes),
    },
    select,
  });
  if (!found) throw new NotFoundException(ATTENDANCE_CLASS_NOT_FOUND);
  return found;
}

/**
 * INV-TENANCY-013 (FR-016): the school of a learner a staff caller may read
 * attendance for. Each attendance role row contributes its own school; a
 * teaching row additionally needs the learner enrolled in a class that row
 * reads registers for. Tenant, branch and learner id are ONE predicate, so a
 * sibling-school, foreign-tenant or missing learner gets the same 404 and no
 * other school's policy is read.
 */
export async function requireAttendanceStudentReadableOrganization(
  prisma: PrismaService,
  tenantId: string,
  userId: string,
  studentId: string,
  roles: readonly string[] = [],
): Promise<string> {
  const branches = await attendanceReadBranches(
    prisma,
    tenantId,
    userId,
    roles,
  );
  if (!branches.length) {
    throw new ForbiddenException(ATTENDANCE_READ_ROLE_REQUIRED);
  }
  const found = await prisma.students.findFirst({
    where: {
      id: studentId,
      tenant_id: tenantId,
      deleted_at: null,
      OR: branches.map((branch) => studentBranchWhere(tenantId, branch)),
    },
    select: { organization_id: true },
  });
  if (!found) throw new NotFoundException(ATTENDANCE_LEARNER_NOT_FOUND);
  return found.organization_id;
}

function studentBranchWhere(
  tenantId: string,
  branch: AttendanceReadBranch,
): Prisma.studentsWhereInput {
  const school = branch.organizationId
    ? { organization_id: branch.organizationId }
    : {};
  if (branch.schoolWide) return school;
  return {
    ...school,
    student_enrollments: {
      some: {
        tenant_id: tenantId,
        deleted_at: null,
        status: { in: ENROLLED_STATUSES },
        class_sections: {
          classes: { is: { tenant_id: tenantId, ...branch.classes } },
        },
      },
    },
  };
}
