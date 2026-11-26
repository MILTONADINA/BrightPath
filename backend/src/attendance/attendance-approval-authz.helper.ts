import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { normalizeRole } from '../auth/app-roles';
import {
  resolveActorRoleRows,
  rolesEffectiveInOrganization,
} from '../common/organization-scope.helper';
import type { PrismaService } from '../prisma/prisma.service';
import { ATTENDANCE_APPROVER_ROLES } from './attendance-access';

function isApproverRole(role: string): boolean {
  const normalized = normalizeRole(role);
  return normalized !== null && ATTENDANCE_APPROVER_ROLES.includes(normalized);
}

/**
 * INV-AUTHZ-037: only an approver may write status 'approved' into a register.
 * Every path that can set the status (PATCH, sync update, sync create) calls
 * this before any write, so a teacher cannot lock their own register.
 */
export function assertCanApproveAttendance(
  status: string | undefined,
  roles?: string[],
): void {
  if (status !== 'approved') return;
  const approver = (roles ?? []).some(isApproverRole);
  if (!approver) {
    throw new ForbiddenException(
      'Only a school leader may approve an attendance register',
    );
  }
}

/**
 * INV-AUTHZ-037: approval is a transition on a register that already exists.
 * A register created as approved would bypass the approver gate and the
 * entry-before-approval ordering, so creation refuses it for every role.
 */
export function assertNotCreatedApproved(status: string | undefined): void {
  if (status === 'approved') {
    throw new BadRequestException(
      'An attendance register cannot be created as approved; submit it, then approve it',
    );
  }
}

/**
 * INV-AUTHZ-037, school scope: the approver role must be held IN the school
 * that owns the register's class, or tenant-wide. A flat role list mixes the
 * caller's schools, so principal@school-A plus teacher@school-B would
 * otherwise approve a school-B register (detector #361 run 2, D1-1).
 * When the route supplied the roles it authorized, only those count.
 */
export async function assertCanApproveAttendanceInSchool(
  prisma: Pick<PrismaService, 'classes' | 'user_roles'>,
  tenantId: string,
  userId: string | undefined,
  classId: string,
  status: string | undefined,
  roles?: string[],
): Promise<void> {
  if (status !== 'approved') return;
  assertCanApproveAttendance(status, roles);
  if (!userId) {
    throw new ForbiddenException('Approval requires an identified caller');
  }
  const register = await prisma.classes.findFirst({
    where: { id: classId, tenant_id: tenantId },
    select: { organization_id: true },
  });
  if (!register) {
    throw new ForbiddenException('Attendance class scope cannot be resolved');
  }
  const requested = new Set(
    (roles ?? [])
      .map((role) => normalizeRole(role))
      .filter((role): role is NonNullable<typeof role> => role !== null),
  );
  const approverHere = rolesEffectiveInOrganization(
    await resolveActorRoleRows(prisma, tenantId, userId),
    register.organization_id,
  ).some((role) => {
    const normalized = normalizeRole(role);
    return (
      normalized !== null &&
      isApproverRole(normalized) &&
      (requested.size === 0 || requested.has(normalized))
    );
  });
  if (!approverHere) {
    throw new ForbiddenException(
      'Only a school leader of this school may approve its attendance register',
    );
  }
}

/** PATCH form: resolve the register's class, then apply the school-scoped gate. */
export async function assertCanApproveAttendanceRecord(
  prisma: Pick<PrismaService, 'attendance_records' | 'classes' | 'user_roles'>,
  recordId: string,
  leaf: { tenant_id: string; organization_id: string },
  userId: string | undefined,
  status: string | undefined,
  roles?: string[],
): Promise<void> {
  if (status !== 'approved') return;
  assertCanApproveAttendance(status, roles);
  const tenantId = leaf.tenant_id;
  // FR-016: tenant AND the register's resolved school leaf.
  const record = await prisma.attendance_records.findFirst({
    where: { id: recordId, ...leaf },
    select: { class_id: true },
  });
  if (!record) {
    throw new ForbiddenException('Attendance register cannot be resolved');
  }
  await assertCanApproveAttendanceInSchool(
    prisma,
    tenantId,
    userId,
    record.class_id,
    status,
    roles,
  );
}
