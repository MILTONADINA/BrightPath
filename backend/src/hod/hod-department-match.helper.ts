import { Prisma } from '@prisma/client';

/**
 * Department-membership predicate for `staff.department`.
 *
 * `staff.department` is a denormalised free-text column
 * (`department String? @db.VarChar(50)` on model `staff`) — it is NOT a foreign
 * key. Two different writers populate it:
 *
 *   • the API staff-create path (staff/staff-core.service.ts) writes the
 *     department **UUID** (`createStaffDto.departmentId`, `@IsUUID()`), and
 *   • the legacy spreadsheet importer (misc/misc-staff-import-write.service.ts)
 *     writes the department **name** as typed in the sheet.
 *
 * Every HOD read used to filter on `department: <name>` only, so staff created
 * through the API were invisible to their own HOD: rosters, counts and the
 * delegate picker all came back empty while `GET /departments/:id/stats`
 * (which matches on the id) reported the real headcount.
 *
 * Until a backfill normalises the column, membership matches EITHER encoding.
 * Keeping the predicate in one place means the six HOD read sites cannot drift
 * apart again.
 *
 * Fail-closed: with no usable id/name the filter is `{ in: [] }`, which matches
 * nothing — never the whole tenant's staff.
 */
export function departmentStaffMatch(
  departmentId?: string | null,
  departmentName?: string | null,
): Prisma.StringNullableFilter {
  const keys = [departmentId, departmentName].filter(
    (v): v is string => typeof v === 'string' && v.length > 0,
  );
  return { in: [...new Set(keys)] };
}

/**
 * Full tenant-scoped `where` for "active staff in this department".
 *
 * Prisma connects as service_role and BYPASSES RLS, so the explicit `tenant_id`
 * here is the only tenant isolation on this path — it is part of the shared
 * predicate deliberately, so no call site can forget it.
 */
export function departmentStaffWhere(
  tenantId: string,
  departmentId?: string | null,
  departmentName?: string | null,
): Prisma.staffWhereInput {
  return {
    tenant_id: tenantId,
    deleted_at: null,
    department: departmentStaffMatch(departmentId, departmentName),
  };
}
