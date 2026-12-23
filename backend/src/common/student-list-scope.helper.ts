import type { Prisma } from '@prisma/client';
import { normalizeRole } from '../auth/app-roles';
import { SCHOOL_WIDE_STUDENT_READ_ROLES } from '../auth/role-sets';
import type { PrismaService } from '../prisma/prisma.service';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { requireRequestUserId } from './guards/request-user-id';
import { taughtByStaffWithMembers } from './student-taught-by-staff.helper';
import type { MembershipReader } from '../enrolment-read/membership-store';
import { TEACHER_BOUND_ROLES } from './guards/student-read-relationship';
import {
  type ActorOrganizationScope,
  type ActorRoleRow,
  assertScopeCoversOrganization,
  requiredOrganizationRecordScopeWhere,
  scopeCoversOrganization,
  scopeFromRoleRows,
} from './organization-scope.helper';

/** Upper bound on one reader's staff rows (one per school; page ceiling). */
const READER_STAFF_ROWS_MAX = 100;

/**
 * INV-TENANCY-013 — a LIST or AGGREGATE of students must not disclose what the
 * by-id read hides. For each route-authorizing role row: a school-wide row
 * covers its school; a teacher row covers only the students the teacher
 * teaches (`teacherTeachesStudent`, expressed as a query predicate so the
 * count, the page and the total all come from one WHERE).
 */
export interface StudentListCaller {
  /**
   * The tenant the request authenticated in (JWT `tenant_id`) - the one the
   * role rows were resolved in. A list refuses to run in any other tenant.
   */
  tenantId?: string;
  /** Rows that authorized the route (RolesGuard `authorizedRoleRows`). */
  authorizedRoleRows?: ActorRoleRow[];
  /** Informational: the list scope is decided by `authorizedRoleRows` alone. */
  organizationScope?: ActorOrganizationScope;
  /**
   * INV-AUTHZ-046: the schools of the ONE live operation grant that admitted
   * this read-back (a grant-only caller has no `user_roles` row at all). Set
   * only by the additive read guard's grant path; a label caller never carries
   * it, so a label caller's scope stays exactly `authorizedRoleRows`.
   */
  grantedSchoolIds?: readonly string[];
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

/** The reader a list/aggregate is evaluated for: the named fields only, never the whole request. */
export function listReaderOf(
  userId: string,
  caller: StudentListCaller,
): StudentListReader {
  return {
    userId,
    organizationScope: caller.organizationScope,
    authorizedRoleRows: caller.authorizedRoleRows,
    grantedSchoolIds: caller.grantedSchoolIds,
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
 * A school-wide staff row: a KNOWN role in the explicit school-wide set. An
 * unrecognised role is in no set, so it grants no school scope (fail closed).
 */
function isSchoolWide(row: ActorRoleRow): boolean {
  const role = normalizeRole(row.role);
  return role !== null && SCHOOL_WIDE_STUDENT_READ_ROLES.has(role);
}

/**
 * The `students` WHERE fragment for a list or aggregate. It has no default
 * and fails closed: a teacher with no staff row, or no taught section, matches
 * nothing (`OR: []`). Emitted under `AND` so it composes with a sibling `OR`
 * (e.g. the name search).
 */
export async function studentListScopeWhere(
  prisma: Pick<PrismaService, 'staff'> & MembershipReader,
  tenantId: string,
  reader: StudentListReader,
): Promise<Prisma.studentsWhereInput> {
  const rows = reader.authorizedRoleRows ?? [];
  const teacherRows = rows.filter(isTeacherBound);
  if (teacherRows.length === 0) {
    // INV-AUTHZ-046: a grant-only caller holds NO user_roles row, so it has no
    // role-derived scope at all. It is admitted only by a live grant for the
    // one operation whose read-back this is, whose schools the guard published;
    // nothing outside them is read. A label caller never carries
    // `grantedSchoolIds`, so its scope below is unchanged.
    const granted = reader.grantedSchoolIds ?? [];
    if (rows.length === 0 && granted.length > 0) {
      return { organization_id: { in: [...granted].sort() } };
    }
    // No published role rows: nothing proves the reader is not a teacher, so
    // a bare `organizationScope` never stands in for them (fail closed).
    return requiredOrganizationRecordScopeWhere(
      rows.length > 0 ? scopeFromRoleRows(rows.filter(isSchoolWide)) : NO_SCOPE,
    );
  }
  const schoolScope = scopeFromRoleRows(rows.filter(isSchoolWide));
  if (schoolScope.tenantWide) return {};
  const clauses: Prisma.studentsWhereInput[] = [];
  if (schoolScope.organizationIds.length > 0) {
    clauses.push({ organization_id: { in: schoolScope.organizationIds } });
  }
  // Every live staff row of the reader in a school a teacher row covers, as
  // the by-id rule (`teacherTeachesStudent`) does per student school.
  const teacherScope = scopeFromRoleRows(teacherRows);
  // A user holds one staff row per school, so the cap never binds in practice;
  // if it ever did, dropped rows only remove OR clauses (narrower, fail closed).
  const staffRows = await prisma.staff.findMany({
    where: { user_id: reader.userId, tenant_id: tenantId, deleted_at: null },
    select: { id: true, organization_id: true },
    orderBy: { id: 'asc' },
    take: READER_STAFF_ROWS_MAX,
  });
  for (const staff of staffRows) {
    if (scopeCoversOrganization(teacherScope, staff.organization_id)) {
      clauses.push(
        await taughtByStaffWithMembers(
          prisma,
          tenantId,
          staff.id,
          staff.organization_id,
        ),
      );
    }
  }
  return { AND: [{ OR: clauses }] };
}

/**
 * INV-TENANCY-003: narrow a list scope to the one school a caller names. The
 * name is never trusted by itself: it must be a school of the reader's own
 * school-wide or teacher rows, or of the grant that admitted them. It is ANDed
 * onto the scope, so it can only narrow what `studentListScopeWhere` allows.
 */
export function narrowToNamedSchool(
  reader: StudentListCaller,
  scope: Prisma.studentsWhereInput,
  schoolId: string,
): Prisma.studentsWhereInput {
  const rows = reader.authorizedRoleRows ?? [];
  assertScopeCoversOrganization(
    rows.length > 0
      ? scopeFromRoleRows(
          rows.filter((row) => isSchoolWide(row) || isTeacherBound(row)),
        )
      : {
          tenantWide: false,
          organizationIds: [...(reader.grantedSchoolIds ?? [])],
        },
    schoolId,
  );
  return { AND: [scope, { organization_id: schoolId }] };
}
