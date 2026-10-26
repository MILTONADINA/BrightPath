import type { Prisma } from '@prisma/client';
import { normalizeRole } from '../auth/app-roles';
import { ENROLLED_STATUSES } from '../students/enrollment-status';
import type { PrismaService } from '../prisma/prisma.service';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { requireRequestUserId } from './guards/request-user-id';
import { TEACHER_BOUND_ROLES } from './guards/student-read-relationship';
import {
  type ActorOrganizationScope,
  type ActorRoleRow,
  requiredOrganizationRecordScopeWhere,
  scopeCoversOrganization,
  scopeFromRoleRows,
} from './organization-scope.helper';

/**
 * INV-TENANCY-013 — a LIST or AGGREGATE of students must not disclose what the
 * by-id read hides. For each route-authorizing role row: a school-wide row
 * covers its school; a teacher row covers only the students the teacher
 * teaches (`teacherTeachesStudent`, expressed as a query predicate so the
 * count, the page and the total all come from one WHERE).
 */
export interface StudentListCaller {
  /** Rows that authorized the route (RolesGuard `authorizedRoleRows`). */
  authorizedRoleRows?: ActorRoleRow[];
  /** Used only when no role rows were published. */
  organizationScope?: ActorOrganizationScope;
}

export interface StudentListReader extends StudentListCaller {
  userId: string;
}

/** The list reader of an authenticated, role-authorized request. */
export function studentListReader(req: RoleScopedRequest): StudentListReader {
  return {
    userId: requireRequestUserId(req),
    organizationScope: req.organizationScope,
    authorizedRoleRows: req.authorizedRoleRows,
  };
}

const NO_SCOPE: ActorOrganizationScope = {
  tenantWide: false,
  organizationIds: [],
};

function isTeacherBound(row: ActorRoleRow): boolean {
  const role = normalizeRole(row.role);
  return role !== null && TEACHER_BOUND_ROLES.has(role);
}

/**
 * The enrolment-side of `teacherTeachesStudent`: enrolled in the CURRENT
 * academic year in a section the staff member is class teacher of, or holds an
 * active current-year timetable assignment in.
 */
function taughtByStaff(
  tenantId: string,
  staffId: string,
  organizationId: string,
): Prisma.studentsWhereInput {
  const currentYear = { is: { tenant_id: tenantId, is_current: true } };
  return {
    organization_id: organizationId,
    student_enrollments: {
      some: {
        tenant_id: tenantId,
        deleted_at: null,
        status: { in: ENROLLED_STATUSES },
        academic_years: currentYear,
        class_sections: {
          is: {
            tenant_id: tenantId,
            OR: [
              { class_teacher_id: staffId },
              {
                timetable_entries: {
                  some: {
                    tenant_id: tenantId,
                    teacher_id: staffId,
                    timetables: {
                      is: {
                        tenant_id: tenantId,
                        organization_id: organizationId,
                        is_active: true,
                        academic_years: currentYear,
                      },
                    },
                  },
                },
              },
            ],
          },
        },
      },
    },
  };
}

/**
 * The `students` WHERE fragment for a list or aggregate. It has no default
 * and fails closed: a teacher with no staff row, or no taught section, matches
 * nothing (`OR: []`). Emitted under `AND` so it composes with a sibling `OR`
 * (e.g. the name search).
 */
export async function studentListScopeWhere(
  prisma: Pick<PrismaService, 'staff'>,
  tenantId: string,
  reader: StudentListReader,
): Promise<Prisma.studentsWhereInput> {
  const rows = reader.authorizedRoleRows ?? [];
  const teacherRows = rows.filter(isTeacherBound);
  if (teacherRows.length === 0) {
    return requiredOrganizationRecordScopeWhere(
      reader.organizationScope ?? NO_SCOPE,
    );
  }
  const schoolScope = scopeFromRoleRows(
    rows.filter((row) => !isTeacherBound(row)),
  );
  if (schoolScope.tenantWide) return {};
  const clauses: Prisma.studentsWhereInput[] = [];
  if (schoolScope.organizationIds.length > 0) {
    clauses.push({ organization_id: { in: schoolScope.organizationIds } });
  }
  const staff = await prisma.staff.findFirst({
    where: { user_id: reader.userId, tenant_id: tenantId, deleted_at: null },
    select: { id: true, organization_id: true },
  });
  if (
    staff &&
    scopeCoversOrganization(
      scopeFromRoleRows(teacherRows),
      staff.organization_id,
    )
  ) {
    clauses.push(taughtByStaff(tenantId, staff.id, staff.organization_id));
  }
  return { AND: [{ OR: clauses }] };
}
