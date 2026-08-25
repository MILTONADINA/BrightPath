import { ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  createdAtCursorArgs,
  decodeCreatedAtCursor,
  toCursorPage,
  type CreatedAtCursor,
} from '../common/keyset-pagination.helper';
import { assertMaterializationWithinLimit } from '../common/materialization-limit.helper';
import { normalizeRole } from '../auth/app-roles';
import type { ActorRoleRow } from '../common/organization-scope.helper';

const TENANT_WIDE_ROLES = new Set([
  'admin',
  'vice_chancellor',
  'deputy_vice_chancellor',
  'registrar',
]);
const LEADERSHIP_PAGE_SIZE = 100;

/** INV-TRUTH-004: exhaust stable pages before treating leadership scope as whole. */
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
      await load(createdAtCursorArgs(cursor), LEADERSHIP_PAGE_SIZE + 1),
      LEADERSHIP_PAGE_SIZE,
      0,
    );
    assertMaterializationWithinLimit(
      rows.length,
      page.data.length,
      'university leadership scope',
    );
    rows.push(...page.data);
    if (!page.meta.nextCursor) return rows;
    cursor = decodeCreatedAtCursor(page.meta.nextCursor);
  }
}

export interface UniversityLeaderScope {
  tenantWide: boolean;
  facultyIds: string[];
  departmentIds: string[];
}

export async function resolveUniversityLeaderScope(
  prisma: PrismaService,
  tenantId: string,
  userId: string,
  rolesOrRows: readonly string[] | readonly ActorRoleRow[],
): Promise<UniversityLeaderScope> {
  const roleRows: ActorRoleRow[] = rolesOrRows.map((value) =>
    typeof value === 'string'
      ? { role: value, organization_id: null }
      : { role: value.role, organization_id: value.organization_id ?? null },
  );
  const roleName = (row: ActorRoleRow) => normalizeRole(row.role) ?? row.role;
  const rowsWithRoles = (accepted: readonly string[]) => {
    const names = new Set(accepted);
    return roleRows.filter((row) => names.has(roleName(row)));
  };
  const organizationConstraint = (rows: readonly ActorRoleRow[]) => {
    if (rows.some((row) => row.organization_id == null)) return {};
    return {
      faculties: {
        organization_id: {
          in: [...new Set(rows.flatMap((row) => row.organization_id ?? []))],
        },
      },
    };
  };
  if (
    roleRows.some(
      (row) =>
        row.organization_id == null && TENANT_WIDE_ROLES.has(roleName(row)),
    )
  ) {
    return { tenantWide: true, facultyIds: [], departmentIds: [] };
  }

  const facultyIds: string[] = [];
  const institutionRows = rowsWithRoles([...TENANT_WIDE_ROLES]);
  if (institutionRows.length) {
    const organizationIds = [
      ...new Set(institutionRows.flatMap((row) => row.organization_id ?? [])),
    ];
    const faculties = await completeIdScan((cursorArgs, take) =>
      prisma.faculties.findMany({
        ...cursorArgs,
        where: {
          tenant_id: tenantId,
          organization_id: { in: organizationIds },
          is_active: true,
        },
        select: { id: true, created_at: true },
        orderBy: { id: 'asc' },
        take,
      }),
    );
    facultyIds.push(...faculties.map((faculty) => faculty.id));
  }

  const deanRows = rowsWithRoles(['dean', 'associate_dean']);
  if (deanRows.length) {
    const staff = await prisma.staff.findFirst({
      where: { tenant_id: tenantId, user_id: userId, deleted_at: null },
      select: { id: true },
    });
    if (staff) {
      const faculties = await completeIdScan((cursorArgs, take) =>
        prisma.faculties.findMany({
          ...cursorArgs,
          where: {
            tenant_id: tenantId,
            dean_id: staff.id,
            is_active: true,
            ...(!deanRows.some((row) => row.organization_id == null)
              ? {
                  organization_id: {
                    in: deanRows.flatMap((row) => row.organization_id ?? []),
                  },
                }
              : {}),
          },
          select: { id: true, created_at: true },
          orderBy: { id: 'asc' },
          take,
        }),
      );
      facultyIds.push(...faculties.map((faculty) => faculty.id));
    }
  }

  const leadershipPredicates: Array<Record<string, unknown>> = [];
  if (facultyIds.length)
    leadershipPredicates.push({ faculty_id: { in: facultyIds } });
  const chairRows = rowsWithRoles(['department_chair']);
  if (chairRows.length) {
    leadershipPredicates.push(
      { chair_id: userId, ...organizationConstraint(chairRows) },
      { deputy_chair_id: userId, ...organizationConstraint(chairRows) },
    );
  }
  const associateDeanRows = rowsWithRoles(['associate_dean']);
  if (associateDeanRows.length) {
    leadershipPredicates.push({
      deputy_chair_id: userId,
      ...organizationConstraint(associateDeanRows),
    });
  }
  const coordinatorRows = rowsWithRoles(['program_coordinator']);
  if (coordinatorRows.length) {
    leadershipPredicates.push({
      academic_programs: {
        some: { tenant_id: tenantId, coordinator_id: userId, is_active: true },
      },
      ...organizationConstraint(coordinatorRows),
    });
  }
  const departments = leadershipPredicates.length
    ? await completeIdScan((cursorArgs, take) =>
        prisma.academic_departments.findMany({
          ...cursorArgs,
          where: {
            tenant_id: tenantId,
            is_active: true,
            OR: leadershipPredicates,
          },
          select: { id: true, created_at: true },
          orderBy: { id: 'asc' },
          take,
        }),
      )
    : [];
  const departmentIds = [...new Set(departments.map((row) => row.id))];
  if (facultyIds.length === 0 && departmentIds.length === 0) {
    throw new ForbiddenException('No university leadership assignment found');
  }
  return { tenantWide: false, facultyIds, departmentIds };
}

export function departmentScopeWhere(scope: UniversityLeaderScope) {
  return scope.tenantWide ? {} : { id: { in: scope.departmentIds } };
}

export function courseDepartmentScopeWhere(scope: UniversityLeaderScope) {
  return scope.tenantWide ? {} : { department_id: { in: scope.departmentIds } };
}

export function sectionDepartmentScopeWhere(scope: UniversityLeaderScope) {
  return scope.tenantWide
    ? {}
    : {
        university_courses: {
          department_id: { in: scope.departmentIds },
        },
      };
}

export function assertTenantWideUniversityWriter(roles: string[]): void {
  if (!roles.some((role) => TENANT_WIDE_ROLES.has(role))) {
    throw new ForbiddenException(
      'This write requires institution-wide university authority',
    );
  }
}
