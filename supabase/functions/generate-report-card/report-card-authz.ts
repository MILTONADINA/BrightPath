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
// PARENT/STUDENT are handled by the ownership branch in index.ts (own record or
// a verified parent_student_links row), so this module answers only the staff
// half: which STAFF roles hold the academic-records capability.
//
// Scope note (deliberate, not an oversight): the teaching tier (teacher 42,
// class_teacher 40, lecturer 42, instructor 42, …) is NOT in this set. It sits
// below MAX_INVITER_LEVEL and was therefore already denied before this fix, so
// excluding it changes nothing. Granting teachers access belongs with the
// assignment/ownership check the canonical bulk route performs
// (report-card-class-authz.helper.ts) — never as a blanket tenant-wide grant.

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

export type ReportCardRoleRow = { role?: string | null };

/**
 * Fail-closed staff gate over the caller's `user_roles` rows. A caller may hold
 * several roles and passes if ANY one carries the academic-records capability.
 * Null/empty rows (including a swallowed query error, which resolves as
 * `data: null`) and unrecognised roles are denied — such callers fall through to
 * the own-record / linked-parent ownership gate in index.ts.
 */
export function hasReportCardStaffAccess(
  roles: ReadonlyArray<ReportCardRoleRow> | null | undefined,
): boolean {
  return !!roles?.some((row) => {
    const normalized = normalizeRole(row?.role);
    return !!normalized && REPORT_CARD_STAFF_ROLES.has(normalized);
  });
}
