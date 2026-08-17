import { normalizeRole } from "./invitation-roles.ts";

/**
 * Staff roles that legitimately read a CLASS-WIDE attendance report (roster
 * names + per-student attendance history), by CANONICAL (post-`normalizeRole`)
 * name. Aliases resolve into this set: school_admin -> admin,
 * headmaster/headmistress/head_teacher -> principal, head_of_department -> hod.
 *
 * WHY THIS LIVES IN _shared. It was first written inside
 * get-attendance-report/authz.ts, which closed that one function while
 * generate-pdf-report kept gating the SAME attendance projection on
 * `getRoleLevel(role) <= MAX_INVITER_LEVEL` — so the identical leak stayed live
 * behind a different URL. A hierarchy LEVEL is a ranking, not a capability, and
 * a capability list that exists in one function's private file is a capability
 * list the next function will not use.
 *
 * Deliberately ABSENT, though every one of them passed the old level gate:
 *   - bursar / finance / university_bursar / finance_officer / accountant:
 *     money mandate only (fees, invoices, payments, reconciliation). They
 *     routinely hold student and class identifiers from invoicing, which is
 *     exactly what made the level gate exploitable.
 *   - vendor / platform_admin: platform metrics and tenant administration, no
 *     student-data mandate.
 *   - the TEACHING tier (teacher, class_teacher, professor, lecturer,
 *     instructor, tutorial_assistant): they mark attendance for their OWN
 *     classes. A blanket tenant-wide grant is the wrong shape; per-section
 *     assignment checks belong to that path, never a role string.
 *   - exam_officer: exam-only mandate, in no attendance controller allowlist.
 *   - games_master / discipline_master / industrial_liaison /
 *     attachment_coordinator: co-curricular, welfare and liaison mandates.
 */
export const ATTENDANCE_REPORT_STAFF_ROLES: ReadonlySet<string> = new Set([
  // Tenant / network governance
  "owner",
  "org_admin",
  // School leadership + the pastoral tier that owns attendance/truancy
  "admin",
  "principal",
  "deputy_principal",
  "deputy_academics",
  "director_of_studies",
  "senior_master",
  // University leadership
  "vice_chancellor",
  "deputy_vice_chancellor",
  "registrar",
  // TVET leadership
  "tvet_principal",
  "tvet_deputy",
  "tvet_registrar",
  // Academic-unit heads (oversee their unit's classes)
  "dean",
  "associate_dean",
  "department_chair",
  "hod",
  "hod_tvet",
  "program_coordinator",
]);

/**
 * Does this single role string carry the attendance-reporting capability?
 * Unknown/empty roles normalise to null and are denied (fail closed).
 */
export function hasAttendanceReportRole(
  role: string | null | undefined,
): boolean {
  const normalized = normalizeRole(role);
  return !!normalized && ATTENDANCE_REPORT_STAFF_ROLES.has(normalized);
}

/**
 * Fail-closed gate over the caller's user_roles rows: a caller may hold several
 * roles and passes if ANY carries the attendance mandate. Null/empty is denied.
 */
export function anyRoleHasAttendanceReportPrivilege(
  roles: ReadonlyArray<{ role?: string | null }> | null | undefined,
): boolean {
  return !!roles?.some((r) => hasAttendanceReportRole(r?.role));
}
