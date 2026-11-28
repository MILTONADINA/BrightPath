import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import {
  createdAtCursorArgs,
  decodeCreatedAtCursor,
  toCursorPage,
  type CreatedAtCursor,
} from '../common/keyset-pagination.helper';
import { assertMaterializationWithinLimit } from '../common/materialization-limit.helper';
import {
  DEPARTMENTS_UNAPPLIED_OMIT,
  PENDING_MIGRATION,
  requireAppliedSchema,
} from '../common/pending-schema.helper';
import { normalizeRole } from '../auth/app-roles';
import {
  type ActorRoleRow,
  assertScopeCoversOrganization,
  scopeCoversOrganization,
  scopeFromRoleRows,
} from '../common/organization-scope.helper';
import { assertGradeVerifyCapability } from './hod-grade-verify-capability.helper';

/**
 * Object-level authorization for HOD department/grade writes.
 *
 * The @Roles gate decides WHO may call an HOD endpoint; it does NOT scope WHICH
 * department a head-of-department may act on. A privileged role bypasses
 * headship only when the route-authorizing row is effective in the target
 * department's organization; a plain HOD remains confined to actual headship.
 *
 * Headship is resolved structurally: the caller's user id (req.user.sub) maps to
 * exactly one staff row (staff.user_id is unique); a department is "headed by
 * the caller" iff departments.head_of_department_id === that staff.id. This file
 * is kept out of HodService to stay under the 200-line service limit.
 */

// Roles that may bypass headship inside the organization carried by their own
// route-authorizing row. Only a NULL organization row is tenant-wide.
const PRIVILEGED_DEPT_ROLES = [
  'admin',
  'school_admin',
  'principal',
  'deputy_principal',
  'owner',
  'org_admin',
  'platform_admin',
];
const AUTHORIZED_DEPARTMENT_PAGE_SIZE = 100;

/** INV-TRUTH-004: exhaust stable pages before an authz union is authoritative. */
async function completeIdScan<
  Row extends { id: string; created_at: Date | string | null },
>(
  load: (
    cursorArgs: ReturnType<typeof createdAtCursorArgs>,
    take: number,
  ) => Promise<Row[]>,
): Promise<Row[]> {
  const rows: Row[] = [];
  let cursor: CreatedAtCursor | null = null;
  for (;;) {
    const page = toCursorPage(
      await load(
        createdAtCursorArgs(cursor),
        AUTHORIZED_DEPARTMENT_PAGE_SIZE + 1,
      ),
      AUTHORIZED_DEPARTMENT_PAGE_SIZE,
      0,
    );
    assertMaterializationWithinLimit(
      rows.length,
      page.data.length,
      'HOD department scope',
    );
    rows.push(...page.data);
    if (!page.meta.nextCursor) return rows;
    cursor = decodeCreatedAtCursor(page.meta.nextCursor);
  }
}

export function isPrivilegedDeptRole(roles?: string[]): boolean {
  return (roles ?? []).some((r) => PRIVILEGED_DEPT_ROLES.includes(r));
}

function privilegedRoleRows(
  roleRows: readonly ActorRoleRow[] | undefined,
): ActorRoleRow[] {
  return (roleRows ?? []).filter((row) => {
    const role = normalizeRole(row.role) ?? row.role.toLowerCase();
    return PRIVILEGED_DEPT_ROLES.includes(role);
  });
}

interface HodDepartmentTarget {
  id: string;
  name: string;
  organization_id: string | null;
  head_of_department_id: string | null;
}

async function requireDepartmentTarget(
  prisma: PrismaService,
  departmentId: string,
  tenantId: string,
): Promise<HodDepartmentTarget> {
  const department = await prisma.departments.findFirst({
    where: { id: departmentId, tenant_id: tenantId },
    select: {
      id: true,
      name: true,
      organization_id: true,
      head_of_department_id: true,
    },
  });
  if (!department) throw new NotFoundException('Department not found');
  return department;
}

function assertRouteRoleCoversDepartment(
  roleRows: readonly ActorRoleRow[] | undefined,
  department: HodDepartmentTarget,
): void {
  if (!roleRows?.length) {
    throw new ForbiddenException(
      'No route-authorizing role row covers this department',
    );
  }
  assertScopeCoversOrganization(
    scopeFromRoleRows(roleRows),
    department.organization_id,
    'this department school',
  );
}

function hasPrivilegedRoleAtDepartment(
  roleRows: readonly ActorRoleRow[] | undefined,
  department: HodDepartmentTarget,
): boolean {
  const privileged = privilegedRoleRows(roleRows);
  return (
    privileged.length > 0 &&
    scopeCoversOrganization(
      scopeFromRoleRows(privileged),
      department.organization_id,
    )
  );
}

/** Resolve the caller's staff id (staff.user_id is unique). */
export async function resolveCallerStaffId(
  prisma: Pick<PrismaService, 'staff'>,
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
 * bypass only inside their role-row organization; a plain HOD must be its head.
 */
export async function assertHeadsDepartment(
  prisma: PrismaService,
  departmentId: string,
  tenantId: string,
  userId?: string,
  _roles?: string[],
  roleRows?: readonly ActorRoleRow[],
): Promise<void> {
  if (!userId) return;
  const dept = await requireDepartmentTarget(prisma, departmentId, tenantId);
  assertRouteRoleCoversDepartment(roleRows, dept);
  if (hasPrivilegedRoleAtDepartment(roleRows, dept)) return;
  const staffId = await resolveCallerStaffId(prisma, userId, tenantId);
  if (!staffId) {
    throw new ForbiddenException('You do not head this department');
  }
  if (dept.head_of_department_id !== staffId) {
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
  /** Rows that independently authorized this route, paired to their school. */
  roleRows?: readonly ActorRoleRow[];
}

/**
 * Object-level-auth read helper: assert the caller may read the TARGET
 * department, then return the tenant-scoped department row. ADMIN/PRINCIPAL
 * keep only their role-row organization scope; a HOD is confined to headship.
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
      caller.roleRows,
    );
  }
  const department = await prisma.departments.findFirst({
    where: { id: departmentId, tenant_id: tenantId },
    // Same class as DepartmentsService: an unprojected read SELECTs school_id,
    // which is not an applied column.
    omit: DEPARTMENTS_UNAPPLIED_OMIT,
  });
  if (!department) throw new NotFoundException('Department not found');
  return department;
}

/** Department ids granted directly by headship or by a live permission row. */
export async function findAuthorizedDepartmentIds(
  prisma: PrismaService,
  tenantId: string,
  userId: string,
  permissionKey: string,
  roleRows: readonly ActorRoleRow[],
): Promise<string[]> {
  const staffId = await resolveCallerStaffId(prisma, userId, tenantId);
  const now = new Date();
  const [headed, delegated] = await Promise.all([
    staffId
      ? completeIdScan((cursorArgs, take) =>
          prisma.departments.findMany({
            ...cursorArgs,
            where: {
              tenant_id: tenantId,
              head_of_department_id: staffId,
            },
            select: { id: true, created_at: true },
            orderBy: { id: 'asc' },
            take,
          }),
        )
      : [],
    // INV-CONTRACT-008: `department_delegations.permission_key` exists only in
    // the unapplied 20260817021000. Treating P2022 as an empty grant set would
    // make "schema unavailable" indistinguishable from a real authorization
    // denial. Preserve that distinction with the shared actionable 503 while
    // still refusing to drop the permission predicate (which would grant every
    // active delegation regardless of the permission it carries).
    requireAppliedSchema(
      'Department permission delegation',
      PENDING_MIGRATION.HOD_AUTHORITY_AND_SCOPING,
      () =>
        completeIdScan((cursorArgs, take) =>
          prisma.department_delegations.findMany({
            ...cursorArgs,
            where: {
              tenant_id: tenantId,
              delegate_id: userId,
              permission_key: permissionKey,
              is_active: true,
              AND: [
                { OR: [{ start_date: null }, { start_date: { lte: now } }] },
                { OR: [{ end_date: null }, { end_date: { gte: now } }] },
              ],
            },
            select: { id: true, department_id: true, created_at: true },
            orderBy: { id: 'asc' },
            take,
          }),
        ),
    ),
  ]);
  const candidateIds = [
    ...new Set([
      ...(headed ?? []).map(({ id }) => id),
      ...(delegated ?? []).flatMap(({ department_id }) =>
        department_id ? [department_id] : [],
      ),
    ]),
  ];
  if (candidateIds.length === 0) return [];
  const departments = await prisma.departments.findMany({
    // prisma-scan-allow-unbounded: bounded by the complete candidate id set.
    where: { tenant_id: tenantId, id: { in: candidateIds } },
    select: { id: true, organization_id: true },
    take: candidateIds.length,
  });
  const scope = scopeFromRoleRows(roleRows);
  return departments
    .filter(({ organization_id }) =>
      scopeCoversOrganization(scope, organization_id),
    )
    .map(({ id }) => id);
}

export async function assertDepartmentPermission(
  prisma: PrismaService,
  departmentId: string,
  tenantId: string,
  userId: string,
  _roles: string[] | undefined,
  permissionKey: string,
  roleRows: readonly ActorRoleRow[],
): Promise<void> {
  const department = await requireDepartmentTarget(
    prisma,
    departmentId,
    tenantId,
  );
  assertRouteRoleCoversDepartment(roleRows, department);
  if (hasPrivilegedRoleAtDepartment(roleRows, department)) return;
  const ids = await findAuthorizedDepartmentIds(
    prisma,
    tenantId,
    userId,
    permissionKey,
    roleRows,
  );
  if (!ids.includes(departmentId)) {
    throw new ForbiddenException(
      `Missing delegated ${permissionKey} permission`,
    );
  }
}

/**
 * Throw unless the caller may verify EVERY grade in `gradeIds`. Each grade's
 * subject department is checked independently against the caller's role row,
 * headship, or live verify-grades delegation before the bulk write begins.
 */
export async function assertCanVerifyGrades(
  prisma: PrismaService,
  gradeIds: string[],
  tenantId: string,
  userId?: string,
  _roles?: string[],
  roleRows: readonly ActorRoleRow[] = [],
): Promise<string[]> {
  if (!userId || !gradeIds.length) return [];
  const ids = [...new Set(gradeIds)];
  const grades = await requireAppliedSchema(
    'HOD grade verification',
    PENDING_MIGRATION.HOD_AUTHORITY_AND_SCOPING,
    () =>
      prisma.grades.findMany({
        where: {
          deleted_at: null,
          id: { in: ids },
          tenant_id: tenantId,
        },
        select: {
          id: true,
          subjects: { select: { department_id: true } },
        },
        take: ids.length,
      }),
  );
  if (grades.length !== ids.length) {
    throw new NotFoundException('One or more grades were not found');
  }
  const departmentIds = [
    ...new Set(
      grades.flatMap(({ subjects }) =>
        subjects.department_id ? [subjects.department_id] : [],
      ),
    ),
  ];
  if (
    departmentIds.length === 0 ||
    grades.some((g) => !g.subjects.department_id)
  ) {
    throw new ForbiddenException(
      'You can only verify grades for a department you head',
    );
  }
  // The capability grants the right; headship, a delegation or a privileged
  // role row below only narrows which department's grades (feature 13 FR-002).
  await assertGradeVerifyCapability(prisma, tenantId, userId, departmentIds);
  for (const departmentId of departmentIds) {
    await assertDepartmentPermission(
      prisma,
      departmentId,
      tenantId,
      userId,
      _roles,
      'verify_grades',
      roleRows,
    );
  }
  return departmentIds;
}

/**
 * Return an existing active grant for the exact permission. The database's
 * partial unique index arbitrates concurrent first-writes; P2002 returns the
 * committed winner so retries stay truthful and idempotent.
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

  // INV-CONTRACT-008: a delegation IS its permission_key — a row written
  // without one would be an unscoped grant, so there is no honest degraded
  // write. Fail closed with a 503 that names the missing migration rather than
  // a 500 that names nothing.
  return requireAppliedSchema(
    'Department permission delegation',
    PENDING_MIGRATION.HOD_AUTHORITY_AND_SCOPING,
    async () => {
      if (data.department_id) {
        const dupe = await prisma.department_delegations.findFirst({
          where: {
            tenant_id: data.tenant_id,
            department_id: data.department_id,
            delegate_id: data.delegate_id,
            permission_key: data.permission_key,
            is_active: true,
          },
        });
        if (dupe) return dupe;
      }
      try {
        return await prisma.department_delegations.create({ data });
      } catch (error) {
        if (
          (error as { code?: string }).code !== 'P2002' ||
          !data.department_id
        ) {
          throw error;
        }
        const winner = await prisma.department_delegations.findFirst({
          where: {
            tenant_id: data.tenant_id,
            department_id: data.department_id,
            delegate_id: data.delegate_id,
            permission_key: data.permission_key,
            is_active: true,
          },
        });
        if (!winner) throw error;
        return winner;
      }
    },
  );
}

/**
 * Throw unless the caller may revoke this delegation. Even a privileged or
 * self-revoking caller must first cover the target department organization.
 */
export async function assertCanRevokeDelegation(
  prisma: PrismaService,
  delegation: { delegator_id: string | null; department_id: string | null },
  tenantId: string,
  userId?: string,
  _roles?: string[],
  roleRows: readonly ActorRoleRow[] = [],
): Promise<void> {
  if (!userId) return;
  if (!delegation.department_id) {
    const scope = scopeFromRoleRows(roleRows);
    if (delegation.delegator_id === userId && scope.tenantWide) {
      return;
    }
    throw new ForbiddenException('You cannot revoke this delegation');
  }
  const department = await requireDepartmentTarget(
    prisma,
    delegation.department_id,
    tenantId,
  );
  assertRouteRoleCoversDepartment(roleRows, department);
  if (delegation.delegator_id === userId) return;
  await assertHeadsDepartment(
    prisma,
    delegation.department_id,
    tenantId,
    userId,
    _roles,
    roleRows,
  );
}

/** Resolve the one department a singular bootstrap route can name honestly. */
export async function findPrivilegedBootstrapDepartment(
  prisma: PrismaService,
  tenantId: string,
  roleRows: readonly ActorRoleRow[],
) {
  const privileged = privilegedRoleRows(roleRows);
  if (privileged.length === 0) return null;
  const scope = scopeFromRoleRows(privileged);
  const departments = await prisma.departments.findMany({
    where: {
      tenant_id: tenantId,
      ...(scope.tenantWide
        ? {}
        : { organization_id: { in: scope.organizationIds } }),
    },
    omit: DEPARTMENTS_UNAPPLIED_OMIT,
    orderBy: { id: 'asc' },
    take: 2,
  });
  if (departments.length > 1) {
    throw new ConflictException(
      'Multiple departments are available; select a department explicitly',
    );
  }
  return departments[0] ?? null;
}
