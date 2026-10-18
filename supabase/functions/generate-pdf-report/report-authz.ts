// Per-report-type authorization for generate-pdf-report.
//
// The function's single gate was `anyRolePrivileged(callerRoles)` ->
// `getRoleLevel(role) <= MAX_INVITER_LEVEL` (35). A hierarchy level is a
// RANKING, not a capability, so every role sitting at or above rank 35 — and
// `vendor` at rank 1, and `platform_admin` at 5 — passed it and could pull the
// full student roster, tenant-wide grades, and the fee/financial reports.
// _shared/invitation-roles.ts: vendor 1, platform_admin 5, games_master 32,
// discipline_master 32, industrial_liaison 33, attachment_coordinator 34,
// bursar 35, finance 35, exam_officer 35, professor 35 (aliases accountant ->
// finance, university_bursar -> bursar).
//
// The file already knew this: the `attendance` branch abandoned the rank gate
// for `anyRoleHasAttendanceReportPrivilege` with a comment naming the leak.
// Rounds 116 replaced the same gate in get-class-performance and
// generate-student-report. This module is the third sibling — the one that
// OWNS isReportPrivileged and was therefore missed.
//
// Two capabilities, because the branches protect two different kinds of data:
//   student_list / grades -> the ACADEMIC-RECORDS capability, the same
//     allowlist (and organization scope) the report-card route uses.
//   fee_collection / financial -> the FINANCE capability, mirroring
//     FIN_ROLES in backend/src/finance/finance-fee-reminders.controller.ts.
//
// A finance role must not read a child's grades, and a dean must not read the
// tenant's revenue. Neither is expressible as a rank.

import { normalizeRole } from "../_shared/invitation-roles.ts";
import { hasAttendanceReportRole } from "../_shared/attendance-report-roles.ts";
import {
  hasReportCardStaffAccess,
  organizationScope,
  REPORT_CARD_STAFF_ROLES,
  type ReportCardRoleRow,
} from "../generate-report-card/report-card-authz.ts";

/** Mirrors FIN_ROLES in backend/src/finance/finance-fee-reminders.controller.ts. */
const FINANCE_REPORT_ROLES: ReadonlySet<string> = new Set([
  "owner",
  "admin",
  "principal",
  "finance",
  "bursar",
]);

/**
 * Money reports (fee_collection, financial).
 *
 * Aliases resolve first: `accountant` and `finance_officer` normalise to
 * `finance`, `university_bursar` to `bursar`, `school_admin` to `admin`.
 */
export function hasFinanceReportAccess(
  roles: ReadonlyArray<{ role?: string | null }> | null | undefined,
): boolean {
  return !!roles?.some((row) => {
    const normalized = normalizeRole(row?.role);
    return !!normalized && FINANCE_REPORT_ROLES.has(normalized);
  });
}

/**
 * Academic reports (student_list, grades).
 *
 * Delegates to the report-card allowlist so the two surfaces cannot drift, and
 * carries the organization scope: `user_roles` rows are school-scoped and a
 * tenant holds many schools, so a principal provisioned for school A must not
 * pull school B's roster.
 */
export function hasAcademicReportAccess(
  roles: ReadonlyArray<ReportCardRoleRow> | null | undefined,
  organizationId: string | null | undefined,
): boolean {
  return hasReportCardStaffAccess(roles, organizationId);
}

export type ReportOrganizationScope = {
  tenantWide: boolean;
  organizationIds: string[];
};

type ScopedRoleRow = ReportCardRoleRow;

/**
 * Derive data scope from the SAME role row that grants the capability. A tenant
 * can own several schools, while service-role queries bypass RLS; checking that
 * a caller has (say) one principal role is therefore not enough. A NULL
 * organization_id is the repository's explicit tenant-wide role convention.
 */
function capabilityScope(
  roles: ReadonlyArray<ScopedRoleRow> | null | undefined,
  hasCapability: (role: string | null | undefined) => boolean,
): ReportOrganizationScope | null {
  const organizationIds = new Set<string>();
  let foundCapability = false;

  for (const row of roles ?? []) {
    if (!hasCapability(row?.role)) continue;
    foundCapability = true;
    if (row.organization_id == null) {
      return { tenantWide: true, organizationIds: [] };
    }
    const organizationId = organizationScope(row.organization_id);
    if (organizationId) organizationIds.add(organizationId);
  }

  if (!foundCapability || organizationIds.size === 0) return null;
  return { tenantWide: false, organizationIds: [...organizationIds].sort() };
}

export function financeReportScope(
  roles: ReadonlyArray<ScopedRoleRow> | null | undefined,
): ReportOrganizationScope | null {
  return capabilityScope(roles, (role) => {
    const normalized = normalizeRole(role);
    return !!normalized && FINANCE_REPORT_ROLES.has(normalized);
  });
}

export function academicReportScope(
  roles: ReadonlyArray<ScopedRoleRow> | null | undefined,
): ReportOrganizationScope | null {
  return capabilityScope(roles, (role) => {
    const normalized = normalizeRole(role);
    return !!normalized && REPORT_CARD_STAFF_ROLES.has(normalized);
  });
}

export function attendanceReportScope(
  roles: ReadonlyArray<ScopedRoleRow> | null | undefined,
): ReportOrganizationScope | null {
  return capabilityScope(roles, hasAttendanceReportRole);
}
