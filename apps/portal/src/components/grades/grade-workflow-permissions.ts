/**
 * INV-AUTHZ-001 — a role LEVEL is a ranking, never a capability.
 *
 * The grade workflow buttons used to be gated on `canVerifyGrades()` and
 * `canReleaseGrades()`, which are `hasMinLevel(60)` / `hasMinLevel(70)` — i.e.
 * an undeclared WIDENING rank comparison standing in for the route's capability
 * question. It answered wrongly in both directions:
 *
 *   - `admin` (ROLE_HIERARCHY 35 -> maxLevel 65) failed `>= 70`, so the Release
 *     Grades button was permanently disabled for the very role
 *     `POST /grades/assessments/:id/release` explicitly authorises
 *     (`@Roles(ADMIN, PRINCIPAL)`).
 *   - `class_teacher` (60), `director_of_studies` (80) and `deputy_academics`
 *     (82) all pass `>= 60` and all carry '/grades' in their capability route
 *     list, so the Exam Verify button rendered ENABLED for them and the click
 *     came back 403 —
 *     `@Roles(EXAM_OFFICER, ADMIN, PRINCIPAL)` grants none of the three.
 *
 * The fix is to answer the capability question with the capability answer: one
 * table, mirroring the server's `@Roles(...)` on each workflow route, so the
 * client gate and the server policy cannot drift silently. When a route's roles
 * change, this table is the single place the portal follows it.
 *
 * Server sources (backend/src/grades):
 *   submit       PATCH /grades/assessments/:id/status         TEACHER, ADMIN, HOD
 *   hod_verify   POST  /grades/assessments/:id/verify-hod     HOD, ADMIN, PRINCIPAL
 *   exam_verify  POST  /grades/assessments/:id/verify-exam-officer
 *                                                             EXAM_OFFICER, ADMIN, PRINCIPAL
 *   reject       POST  /grades/assessments/:id/reject         ADMIN, PRINCIPAL, HOD
 *   release      POST  /grades/assessments/:id/release        ADMIN, PRINCIPAL
 */

export type GradeWorkflowAction =
  | 'submit'
  | 'hod_verify'
  | 'exam_verify'
  | 'reject'
  | 'release';

/** Canonical roles each workflow route grants, mirroring its `@Roles(...)`. */
const ROUTE_ROLES: Readonly<Record<GradeWorkflowAction, readonly string[]>> = {
  submit: ['teacher', 'admin', 'hod'],
  hod_verify: ['hod', 'admin', 'principal'],
  exam_verify: ['exam_officer', 'admin', 'principal'],
  reject: ['admin', 'principal', 'hod'],
  release: ['admin', 'principal'],
};

/**
 * Legacy/alternate role names the BACKEND folds into a canonical role before
 * the guard runs (backend/src/auth/app-roles.ts `ROLE_ALIASES`). `user_roles`
 * rows still store the alias, so the portal must normalise the same way or a
 * `school_admin` is denied a button the server would accept.
 */
const ROLE_ALIASES: Readonly<Record<string, string>> = {
  school_admin: 'admin',
  school_owner: 'owner',
  university_bursar: 'bursar',
  finance_officer: 'finance',
  accountant: 'finance',
  head_of_department: 'hod',
  super_admin: 'platform_admin',
  headmaster: 'principal',
  headmistress: 'principal',
  head_teacher: 'principal',
};

/**
 * Role IMPLICATIONS the backend guard expands (app-roles.ts
 * `ROLE_IMPLICATIONS`). Deliberately tiny: every entry widens real access.
 */
const ROLE_IMPLICATIONS: Readonly<Record<string, readonly string[]>> = {
  class_teacher: ['teacher'],
};

/** Canonicalise one stored role string the way the backend guard does. */
export function normalizeRoleName(role: string | null | undefined): string {
  const lower = (role ?? '').toLowerCase().trim();
  return ROLE_ALIASES[lower] ?? lower;
}

/** The full canonical role set a user's rows grant, implications included. */
export function expandUserRoles(
  roles: ReadonlyArray<{ role?: string | null }> | null | undefined,
): Set<string> {
  const out = new Set<string>();
  for (const row of roles ?? []) {
    const canonical = normalizeRoleName(row?.role);
    if (!canonical) continue;
    out.add(canonical);
    for (const implied of ROLE_IMPLICATIONS[canonical] ?? []) out.add(implied);
  }
  return out;
}

/**
 * May this user perform this grade-workflow transition?
 *
 * Answers with the route's own role policy — never with a rank comparison, so
 * the button is enabled exactly when the request would be accepted.
 */
export function canPerformGradeWorkflowAction(
  action: GradeWorkflowAction,
  roles: ReadonlyArray<{ role?: string | null }> | null | undefined,
): boolean {
  const held = expandUserRoles(roles);
  return ROUTE_ROLES[action].some((granted) => held.has(granted));
}

/** Exposed for tests and for anyone auditing the client/server mirror. */
export const GRADE_WORKFLOW_ROUTE_ROLES = ROUTE_ROLES;
