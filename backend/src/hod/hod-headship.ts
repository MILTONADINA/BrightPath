import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

/**
 * Object-level authorization for HOD department/grade writes.
 *
 * The @Roles gate decides WHO may call an HOD endpoint; it does NOT scope WHICH
 * department a head-of-department may act on. ADMIN / PRINCIPAL (and platform
 * roles) keep school-wide scope, but a plain HOD must only touch the
 * department(s) they actually head.
 *
 * Headship is resolved structurally: the caller's user id (req.user.sub) maps to
 * exactly one staff row (staff.user_id is unique); a department is "headed by
 * the caller" iff departments.head_of_department_id === that staff.id. This file
 * is kept out of HodService to stay under the 200-line service limit.
 */

// Roles that retain school-wide scope over every department in the tenant. A
// plain HOD (role list includes `hod`/`hod_tvet` but NONE of these) is confined
// to the department(s) they head.
const PRIVILEGED_DEPT_ROLES = [
  'admin',
  'school_admin',
  'principal',
  'deputy_principal',
  'owner',
  'org_admin',
  'platform_admin',
];

export function isPrivilegedDeptRole(roles?: string[]): boolean {
  return (roles ?? []).some((r) => PRIVILEGED_DEPT_ROLES.includes(r));
}

/** Resolve the caller's staff id (staff.user_id is unique). */
export async function resolveCallerStaffId(
  prisma: PrismaService,
  userId: string,
  tenantId: string,
): Promise<string | null> {
  const staff = await prisma.staff.findFirst({
    where: { user_id: userId, tenant_id: tenantId, deleted_at: null },
    select: { id: true },
  });
  return staff?.id ?? null;
}

/**
 * Throw unless the caller may act on the TARGET department. Privileged roles
 * (ADMIN/PRINCIPAL/…) bypass; a plain HOD must be the head of that department.
 */
export async function assertHeadsDepartment(
  prisma: PrismaService,
  departmentId: string,
  tenantId: string,
  userId?: string,
  roles?: string[],
): Promise<void> {
  if (!userId || isPrivilegedDeptRole(roles)) return;
  const staffId = await resolveCallerStaffId(prisma, userId, tenantId);
  if (!staffId) {
    throw new ForbiddenException('You do not head this department');
  }
  const dept = await prisma.departments.findFirst({
    where: { id: departmentId, tenant_id: tenantId },
    select: { head_of_department_id: true },
  });
  if (!dept || dept.head_of_department_id !== staffId) {
    throw new ForbiddenException('You do not head this department');
  }
}

/**
 * Caller identity used for object-level (headship) authorization. Defined here
 * (alongside assertHeadsDepartment) so both HodService and the read helpers can
 * share one type without growing HodService.
 */
export interface HodCaller {
  userId: string;
  roles?: string[];
}

/**
 * Object-level-auth read helper: assert the caller may read the TARGET
 * department, then return the (tenant-scoped) department row. ADMIN/PRINCIPAL
 * keep school-wide scope; a plain HOD is confined to a department they head.
 * `caller` is omitted by internal callers that already gate at their own entry.
 */
export async function findHeadedDepartment(
  prisma: PrismaService,
  departmentId: string,
  tenantId: string,
  caller?: HodCaller,
) {
  if (caller) {
    await assertHeadsDepartment(
      prisma,
      departmentId,
      tenantId,
      caller.userId,
      caller.roles,
    );
  }
  const department = await prisma.departments.findFirst({
    where: { id: departmentId, tenant_id: tenantId },
  });
  if (!department) throw new NotFoundException('Department not found');
  return department;
}

/** Names of the department(s) the caller heads (used to scope grade writes). */
export async function findHeadedDepartmentNames(
  prisma: PrismaService,
  tenantId: string,
  userId: string,
): Promise<string[]> {
  const staffId = await resolveCallerStaffId(prisma, userId, tenantId);
  if (!staffId) return [];
  const depts = await prisma.departments.findMany({
    where: { tenant_id: tenantId, head_of_department_id: staffId },
    select: { name: true },
    take: 100,
  });
  return depts.map((d) => d.name);
}

/**
 * Throw unless the caller may verify EVERY grade in `gradeIds`. Privileged roles
 * keep school-wide scope; a plain HOD may only verify grades whose subject sits
 * in a department they head (subjects.category === department.name, matching the
 * existing findDepartmentSubjects linkage).
 */
export async function assertCanVerifyGrades(
  prisma: PrismaService,
  gradeIds: string[],
  tenantId: string,
  userId?: string,
  roles?: string[],
): Promise<void> {
  if (!userId || isPrivilegedDeptRole(roles) || !gradeIds.length) return;
  const deptNames = await findHeadedDepartmentNames(prisma, tenantId, userId);
  if (deptNames.length === 0) {
    throw new ForbiddenException(
      'You can only verify grades for a department you head',
    );
  }
  const foreign = await prisma.grades.count({
    where: {
      deleted_at: null,
      id: { in: gradeIds },
      tenant_id: tenantId,
      // A NULL category makes `category NOT IN (...)` evaluate to NULL (not
      // counted) — so negate the positive membership test instead, which
      // treats NULL-category / no-subject grades as foreign (fail-closed).
      NOT: { subjects: { is: { category: { in: deptNames } } } },
    },
  });
  if (foreign > 0) {
    throw new ForbiddenException(
      'You can only verify grades for a department you head',
    );
  }
}

/**
 * R85 idempotency: return any existing ACTIVE delegation matching the (tenant,
 * department, delegate) natural key, so a double-submit returns the prior row
 * instead of stacking duplicate active delegations. Kept out of HodService to
 * stay under the 200-line service limit.
 */
export async function createDelegationIdempotent(
  prisma: PrismaService,
  data: Prisma.department_delegationsUncheckedCreateInput,
) {
  // R92: reject an inverted delegation window (end < start) when both bounds are
  // supplied — a backwards span would never activate yet still persists. Runs
  // before any dedup/create so a bad-date request is rejected outright.
  if (
    data.start_date &&
    data.end_date &&
    new Date(data.end_date) < new Date(data.start_date)
  ) {
    throw new BadRequestException(
      'Delegation end date must not be before start date',
    );
  }

  if (data.department_id) {
    const dupe = await prisma.department_delegations.findFirst({
      where: {
        tenant_id: data.tenant_id,
        department_id: data.department_id,
        delegate_id: data.delegate_id,
        is_active: true,
      },
    });
    if (dupe) return dupe;
  }
  return prisma.department_delegations.create({ data });
}

/**
 * Throw unless the caller may revoke this delegation. Privileged roles bypass; a
 * plain HOD may revoke only their own delegations OR a delegation on a
 * department they head.
 */
export async function assertCanRevokeDelegation(
  prisma: PrismaService,
  delegation: { delegator_id: string | null; department_id: string | null },
  tenantId: string,
  userId?: string,
  roles?: string[],
): Promise<void> {
  if (!userId || isPrivilegedDeptRole(roles)) return;
  if (delegation.delegator_id === userId) return;
  if (!delegation.department_id) {
    throw new ForbiddenException('You cannot revoke this delegation');
  }
  await assertHeadsDepartment(
    prisma,
    delegation.department_id,
    tenantId,
    userId,
    roles,
  );
}
