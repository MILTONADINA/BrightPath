// Report-card authorization capability for generate-report-card.
//
// BUG (root cause, R-edge HIGH): the gate asked whether the caller could send
// INVITATIONS, not whether they may read a child's academic record:
//
//     if (!anyRolePrivileged(callerRoles)) { …ownership gate… }
//
// `anyRolePrivileged` -> `isReportPrivileged(role)` -> `getRoleLevel(role) <=
// MAX_INVITER_LEVEL` (35). A hierarchy level is a RANKING, not a capability, so
// every money/ops role that happens to sit at or above rank 35 —
// `bursar: 35`, `finance: 35` (aliases `finance_officer`, `accountant`),
// `university_bursar` (normalises to bursar), and even `vendor: 1` — skipped the
// ownership/link gate entirely and could pull ANY tenant student's name,
// admission number, grades and remarks by studentId. Finance roles obtain
// student IDs routinely through their legitimate invoicing/payment workflow.
//
// The canonical NestJS route is an EXACT normalised-role allowlist (RolesGuard
// does no hierarchy widening):
//   GET /report-cards/student/:studentId
//     -> @Roles(TEACHER, ADMIN, SCHOOL_ADMIN, PRINCIPAL, PARENT, STUDENT)
// PARENT/STUDENT are handled by the ownership branch in index.ts (own record, or
// a guardian link proven through _shared/guardian-link.ts), so this module
// answers only the staff half.
//
// FOURTH BUG (F1152, INV-CONTRACT-006): this file exports TWO staff sets, and
// conflating them is what drifted.
//   * REPORT_CARD_ROUTE_STAFF_ROLES mirrors the controller allowlist above and
//     is the gate for generate-report-card. Nothing else may use it.
//   * REPORT_CARD_STAFF_ROLES below is the broader "academic records staff"
//     capability shared by generate-pdf-report (institution reports),
//     get-class-performance and generate-student-report, whose canonical routes
//     are different and wider.
// generate-report-card used the BROAD set, so `owner`, `org_admin`, `registrar`,
// `dean`, `hod`, the deputy tier and `exam_officer` could pull a report card the
// API refuses them, while `teacher` — which the API allows — was denied. The
// teaching tier is still absent from the BROAD set below on purpose: a blanket
// tenant-wide teacher grant over institution reports and class performance is
// not something any canonical route hands out.
//
// THIRD BUG (cross-ORGANIZATION leak, the reason this file now takes a second
// argument): the role-string allowlist above is organization-blind, but
// `user_roles` rows are organization-scoped —
// `misc-staff-profile-provisioning.helper.ts` and
// `principal-hod-assignment.helper.ts` both write
// `organization_id: organization.id`, and the column has existed in production
// since migration 20260504000001_rename_user_roles_school_id_to_organization_id.
// A tenant holds many schools (`tenants.max_schools`, parent/child
// organizations) and `students.organization_id` is NOT NULL (baseline DDL), so a
// principal / dean / hod / registrar provisioned for school A used to pass the
// allowlist and pull the name, admission number, grades and remarks of a student
// in school B of the same tenant. The gate now also has to prove the caller's
// organization scope covers the student's school. A role row with a NULL
// organization_id is EXPLICITLY tenant-wide (that is what
// `organization-init.steps.ts` writes for owner / school_admin) and keeps its
// existing reach; the same shape as
// `get-attendance-report/authz.ts: hasOrganizationScopedAttendanceAccess`.

import { normalizeRole } from "../_shared/invitation-roles.ts";

/**
 * Staff roles that legitimately read a student's academic record, by CANONICAL
 * (normalised) name. Aliases resolve into these: school_admin -> admin,
 * headmaster/headmistress/head_teacher -> principal, school_owner -> owner,
 * head_of_department -> hod.
 *
 * Deliberately absent, though all of them out-rank MAX_INVITER_LEVEL and passed
 * the old gate: bursar / finance (and their university_bursar, finance_officer,
 * accountant aliases) — money roles; vendor and platform_admin — platform roles
 * with no academic mandate; professor / games_master / discipline_master /
 * industrial_liaison / attachment_coordinator — no academic-records mandate in
 * any canonical controller allowlist.
 */
export const REPORT_CARD_STAFF_ROLES: ReadonlySet<string> = new Set([
  // Tenant / school governance
  "owner",
  "org_admin",
  // School leadership
  "admin",
  "principal",
  "deputy_principal",
  "deputy_academics",
  "director_of_studies",
  "senior_master",
  "exam_officer",
  // University leadership
  "vice_chancellor",
  "deputy_vice_chancellor",
  "registrar",
  // TVET leadership
  "tvet_principal",
  "tvet_deputy",
  "tvet_registrar",
  // Faculty / department academic leadership
  "dean",
  "associate_dean",
  "department_chair",
  "hod",
  "hod_tvet",
  "program_coordinator",
]);

export type ReportCardRoleRow = {
  role?: string | null;
  /** NULL/absent = explicitly tenant-wide; otherwise the ONLY school it covers. */
  organization_id?: string | null;
};

/**
 * Normalise an organization id read off a `user_roles` row or a `students` row.
 * Anything that is not a non-empty string (null, undefined, "", a missing
 * column, a number) becomes null = "not proven", never "any".
 */
export function organizationScope(value: unknown): string | null {
  return typeof value === "string" && value.trim().length > 0
    ? value.trim()
    : null;
}

/**
 * The staff half of the CANONICAL report-card route, mirrored exactly:
 *
 *   backend/src/academic/report-cards/report-cards.controller.ts
 *   @Get('student/:studentId')
 *   @Roles(TEACHER, ADMIN, SCHOOL_ADMIN, PRINCIPAL, PARENT, STUDENT)
 *   @UseGuards(ParentChildGuard)
 *
 * INV-CONTRACT-006 (F1152) — a rule MUST be implemented once, not per surface.
 * This edge function is a SECOND implementation of that route, and the two had
 * drifted in BOTH directions:
 *
 *   too wide  — `owner`, `org_admin`, `registrar`, `dean`, `hod`, the deputy
 *               tier and `exam_officer` all passed here while `RolesGuard`
 *               (exact normalised match, no hierarchy widening) rejects them on
 *               the canonical route. A tenant-wide owner or a same-school HOD
 *               could pull any student's name, admission number, marks and
 *               remarks through the edge that the API refuses them.
 *   too narrow — `teacher` is in the canonical allowlist and was absent here, so
 *               the role that actually teaches the child was denied its own
 *               report card while a registrar was not.
 *
 * `class_teacher` is included because the backend expands it: ROLE_IMPLICATIONS
 * in `backend/src/auth/app-roles.ts` maps CLASS_TEACHER -> TEACHER before
 * RolesGuard matches. `school_admin` / `head_teacher` etc. are absent because
 * `normalizeRole` already folds them into `admin` / `principal`.
 *
 * Widening this set is a BACKEND change first: add the role to the controller's
 * @Roles() allowlist, regenerate the OpenAPI document, then mirror it here.
 * Editing only this file re-creates the drift the clause exists to stop.
 *
 * NOTE this is deliberately NARROWER than REPORT_CARD_STAFF_ROLES below, which
 * stays as the broader "academic records staff" capability used by
 * generate-pdf-report (institution reports), get-class-performance and
 * generate-student-report — different canonical routes with their own, wider
 * allowlists. Do not collapse the two sets.
 */
export const REPORT_CARD_ROUTE_STAFF_ROLES: ReadonlySet<string> = new Set([
  "teacher",
  "class_teacher",
  "admin",
  "principal",
]);

/**
 * Fail-closed staff gate over the caller's `user_roles` rows. A caller may hold
 * several roles and passes if ANY one carries the academic-records capability
 * AND that same row's organization scope covers the student's school:
 *
 *   - academic role bound to the student's organization -> allowed
 *   - academic role with organization_id NULL (tenant-wide) -> allowed
 *   - academic role bound to a DIFFERENT organization -> denied
 *   - student's organization unresolved + only org-bound roles -> denied
 *   - non-academic roles never count, whatever their organization
 *
 * The capability and the scope must come from the SAME row: a bursar row for
 * school B must not lend its organization to a principal row for school A, and a
 * tenant-wide bursar row must not lend tenant-wide reach to a school-A principal.
 *
 * Null/empty rows (including a swallowed query error, which resolves as
 * `data: null`) and unrecognised roles are denied — such callers fall through to
 * the own-record / linked-parent ownership gate in index.ts.
 */
export function hasReportCardStaffAccess(
  roles: ReadonlyArray<ReportCardRoleRow> | null | undefined,
  studentOrganizationId: string | null | undefined,
): boolean {
  return hasScopedRoleAccess(
    roles,
    REPORT_CARD_STAFF_ROLES,
    studentOrganizationId,
  );
}

/**
 * The gate for the report-card route specifically: the SAME same-row
 * organization scoping, over the canonical @Roles allowlist rather than the
 * broader academic-records set. Used by generate-report-card only.
 */
export function hasReportCardRouteStaffAccess(
  roles: ReadonlyArray<ReportCardRoleRow> | null | undefined,
  studentOrganizationId: string | null | undefined,
): boolean {
  return hasScopedRoleAccess(
    roles,
    REPORT_CARD_ROUTE_STAFF_ROLES,
    studentOrganizationId,
  );
}

/**
 * The ownership half still needs the role half of the canonical route's
 * @Roles(PARENT, STUDENT) contract. A guardian link or matching profile proves
 * relationship only; neither grants an academic-record capability by itself.
 */
export function hasReportCardOwnershipRole(
  roles: ReadonlyArray<ReportCardRoleRow> | null | undefined,
  expected: "parent" | "student",
): boolean {
  return !!roles?.some((row) => normalizeRole(row?.role) === expected);
}

/**
 * INV-TENANCY-002 in one place: capability and organization scope come from the
 * SAME `user_roles` row. Two allowlists share it so a future third caller cannot
 * re-implement the scoping half slightly differently (INV-CONTRACT-006).
 */
function hasScopedRoleAccess(
  roles: ReadonlyArray<ReportCardRoleRow> | null | undefined,
  allowlist: ReadonlySet<string>,
  studentOrganizationId: string | null | undefined,
): boolean {
  const studentOrg = organizationScope(studentOrganizationId);
  return !!roles?.some((row) => {
    const normalized = normalizeRole(row?.role);
    if (!normalized || !allowlist.has(normalized)) return false;
    const roleOrg = organizationScope(row?.organization_id);
    // An explicitly tenant-wide role row (owner / school_admin from
    // organization-init.steps.ts) keeps its tenant-wide reach.
    if (roleOrg === null) return true;
    return studentOrg !== null && roleOrg === studentOrg;
  });
}
