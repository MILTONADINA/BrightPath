// Authorization helper for get-attendance-report (R-edge dead-ui / HIGH).
//
// BUG (root cause): the runtime previously resolved the caller's privilege via
//   supabase.from('profiles').select('role').eq('id', userId)
// but the `profiles` table has NO `role` column (the canonical role source is
// the `user_roles` table — see bulk-create-users/index.ts). Selecting an unknown
// column makes PostgREST return error 42703 with data=null, so the role was
// always undefined, isReportPrivileged(undefined) === false, and EVERY caller —
// including legitimate admins/principals — got a 403. The attendance-report
// feature (portal AttendanceReportCard) was entirely non-functional.
//
// This pure helper centralises the gate the runtime now enforces: read the
// caller's role set from `user_roles` (scoped to user + tenant) and allow only
// when at least one role holds the attendance-reporting capability (see the
// THIRD BUG note and ATTENDANCE_REPORT_STAFF_ROLES). It is side-effect-free (no
// Supabase client) so the runtime and its regression test share one source of
// truth, and it FAILS CLOSED when the role query errored.

// SECOND BUG (R-edge HIGH cross-organization read): the role gate below decides
// from the role STRING alone, but `user_roles` rows are organization-scoped
// (`user_roles.organization_id`, written by onboarding invitation acceptance for
// every school role). A tenant can hold many organizations (`tenants.max_schools`,
// parent/child organizations), and `classes.organization_id` says which school a
// class belongs to. Because the section lookup only checked `tenant_id`, an
// organization-A principal could POST an organization-B `class_section_id` from
// the same tenant and read that school's roster names and per-student attendance.
// `hasOrganizationScopedAttendanceAccess` closes that: a role row bound to an
// organization authorizes ONLY that organization; a row with a NULL
// organization_id is explicitly tenant-wide and keeps working as before.

// THIRD BUG (R-edge HIGH, ranking-used-as-capability): both gates below asked
// `isReportPrivileged(role)` -> `getRoleLevel(role) <= MAX_INVITER_LEVEL` (35),
// i.e. the INVITATION ceiling. A hierarchy level is a RANKING, not a capability,
// so every role that happens to sit at or above rank 35 read any class's full
// roster (student NAMES) plus per-student attendance history — tenant-wide
// whenever its `user_roles` row has `organization_id` NULL:
//   bursar 35, finance 35 (aliases finance_officer / accountant),
//   university_bursar (normalises to bursar), vendor 1 ("platform metrics only,
//   no school data"), professor 35, games_master 32, discipline_master 32,
//   industrial_liaison 33, attachment_coordinator 34, platform_admin 5.
// Meanwhile `teacher` (42) — the role that actually MARKS the attendance — was
// denied, which is the clearest proof the number was never a capability.
//
// The canonical NestJS routes are EXACT normalised-role allowlists (RolesGuard
// does no hierarchy widening):
//   GET /attendance/stats/class/:classId -> @Roles(ADMIN, TEACHER, PRINCIPAL)
//   GET /attendance/stats/school         -> @Roles(ADMIN, PRINCIPAL)
//   GET /attendance/trends               -> @Roles(ADMIN, PRINCIPAL)
// No finance/exam/platform role appears in ANY of them. So the gate is now an
// explicit allowlist of roles with an attendance-reporting mandate
// (ATTENDANCE_REPORT_STAFF_ROLES) and the level comparison is gone.

import { hasAttendanceReportRole } from "../_shared/attendance-report-roles.ts";

/**
 * Staff roles that legitimately read a CLASS-WIDE attendance report (roster
 * names + per-student history), by CANONICAL (post-`normalizeRole`) name.
 * Aliases resolve into this set: school_admin -> admin, school_owner -> owner,
 * headmaster/headmistress/head_teacher -> principal, head_of_department -> hod.
 *
 * Deliberately ABSENT, though every one of them passed the old
 * `getRoleLevel(role) <= 35` gate:
 *   - bursar / finance (+ university_bursar, finance_officer, accountant):
 *     money roles. Their capability set is fees/invoices/payments/reconciliation
 *     only (`roles-support.ts` bursar, `roles-academic.ts` finance) — no
 *     attendance route and no attendance action anywhere. They routinely hold
 *     student and class identifiers from invoicing, which is exactly what made
 *     the old gate exploitable.
 *   - vendor / platform_admin: platform-metrics and tenant-administration roles
 *     with no student-data mandate (vendor is explicitly "no school data").
 *   - professor / associate_professor / teacher / class_teacher / lecturer /
 *     instructor / tutorial_assistant: the TEACHING tier marks attendance for
 *     its OWN classes. `class_teacher`/`teacher` were already denied pre-fix, so
 *     leaving the tier out changes no behaviour; a blanket tenant-wide grant is
 *     the wrong shape for them. Granting them belongs with the per-section
 *     assignment check noted as FOLLOWUP in index.ts, never with a role string.
 *   - exam_officer: exam-only mandate (`/exam/*`, no attendance route) and it
 *     appears in no attendance controller allowlist.
 *   - games_master / discipline_master / industrial_liaison /
 *     attachment_coordinator: co-curricular, welfare and industry-liaison
 *     specialists with no attendance-reporting mandate in any canonical
 *     allowlist or capability map.
 * Adding a role here must be justified by a real mandate — never to silence a
 * 403.
 */
// The allowlist and its single-role accessor now live in
// ../_shared/attendance-report-roles.ts. They were local to this function, which
// is why generate-pdf-report kept gating the SAME attendance projection on a
// hierarchy level and stayed exploitable. Re-exported here so existing imports
// and tests keep working against one definition.
export {
  ATTENDANCE_REPORT_STAFF_ROLES,
  hasAttendanceReportRole,
} from "../_shared/attendance-report-roles.ts";


export type CallerRoleRow = {
  role: string | null | undefined;
  /** NULL/absent = explicitly tenant-wide; otherwise the only org it authorizes. */
  organization_id?: string | null;
};

/**
 * Decide whether a caller may read class attendance reports.
 *
 *   - the `user_roles` query errored          -> denied (fail-closed)
 *   - no roles in this tenant                 -> denied
 *   - no role holds the attendance capability -> denied
 *   - otherwise                               -> allowed
 *
 * `roles` is the raw rows from
 *   supabase.from('user_roles').select('role').eq('user_id', …).eq('tenant_id', …)
 * and `queryErrored` is true when that query returned a non-null error.
 */
export function hasAttendanceReportPrivilege(
  roles: ReadonlyArray<CallerRoleRow> | null | undefined,
  queryErrored: boolean,
): boolean {
  if (queryErrored) return false;
  if (!roles || roles.length === 0) return false;
  return roles.some((r) => hasAttendanceReportRole(r.role));
}

/** A `class_sections` row with its parent class embedded (to-one embeds are
 * typed as arrays by PostgREST but arrive as an object at runtime). */
export type SectionOrganizationRow = {
  class_id?: string | null;
  classes?:
    | { organization_id?: string | null; tenant_id?: string | null }
    | Array<{ organization_id?: string | null; tenant_id?: string | null }>
    | null;
};

/**
 * Resolve which organization (school) a class section belongs to.
 *
 * `class_sections` has no `organization_id` of its own — ownership lives on the
 * parent `classes` row. The parent is reached through a client-supplied
 * `class_id`, so its `tenant_id` is re-checked here: an organization is only
 * accepted from a parent class in the caller's own tenant. Returns null when the
 * organization cannot be established (no parent class, cross-tenant parent, or a
 * missing column), which the gate below treats as "not proven" — never as "any".
 */
export function resolveSectionOrganizationId(
  section: SectionOrganizationRow | null | undefined,
  tenantId: string,
): string | null {
  if (!section) return null;
  const parent = Array.isArray(section.classes)
    ? section.classes[0]
    : section.classes;
  if (!parent) return null;
  if (parent.tenant_id != null && parent.tenant_id !== tenantId) return null;
  return typeof parent.organization_id === "string" &&
      parent.organization_id.length > 0
    ? parent.organization_id
    : null;
}

/**
 * Decide whether the caller's role set authorizes THIS class section's
 * organization. Fails closed:
 *
 *   - role row with organization_id === section's organization -> allowed
 *   - role row with organization_id === null (tenant-wide)     -> allowed
 *   - role row bound to a DIFFERENT organization               -> denied
 *   - section organization unresolved + only org-bound roles   -> denied
 *   - roles without the attendance capability never count, whatever their
 *     organization (this gate is a NARROWING of the capability gate above, never
 *     an alternative route past it)
 */
export function hasOrganizationScopedAttendanceAccess(
  roles: ReadonlyArray<CallerRoleRow> | null | undefined,
  sectionOrganizationId: string | null,
): boolean {
  if (!roles || roles.length === 0) return false;
  return roles.some((r) => {
    if (!hasAttendanceReportRole(r.role)) return false;
    // An explicitly tenant-wide role row (no organization binding) keeps its
    // existing tenant-wide reach.
    if (r.organization_id == null) return true;
    return sectionOrganizationId != null &&
      r.organization_id === sectionOrganizationId;
  });
}
