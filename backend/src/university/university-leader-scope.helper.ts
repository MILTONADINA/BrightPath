import { ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  createdAtCursorArgs,
  decodeCreatedAtCursor,
  toCursorPage,
  type CreatedAtCursor,
} from '../common/keyset-pagination.helper';
import { assertMaterializationWithinLimit } from '../common/materialization-limit.helper';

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
  roles: string[],
): Promise<UniversityLeaderScope> {
  if (roles.some((role) => TENANT_WIDE_ROLES.has(role))) {
    return { tenantWide: true, facultyIds: [], departmentIds: [] };
  }

  const facultyIds: string[] = [];
  if (roles.includes('dean')) {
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
  if (roles.includes('department_chair')) {
    leadershipPredicates.push(
      { chair_id: userId },
      { deputy_chair_id: userId },
    );
  }
  if (roles.includes('program_coordinator')) {
    leadershipPredicates.push({
      academic_programs: {
        some: { tenant_id: tenantId, coordinator_id: userId, is_active: true },
      },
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
