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
// when at least one role is management-tier-or-above. It is side-effect-free (no
// Supabase client) so the runtime and its regression test share one source of
// truth, and it FAILS CLOSED when the role query errored.

import { isReportPrivileged } from "../generate-pdf-report/report-projection.ts";

export type CallerRoleRow = { role: string | null | undefined };

/**
 * Decide whether a caller may read class attendance reports.
 *
 *   - the `user_roles` query errored      -> denied (fail-closed)
 *   - no roles in this tenant             -> denied
 *   - no role is management-tier-or-above -> denied
 *   - otherwise                           -> allowed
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
  return roles.some((r) => isReportPrivileged(r.role));
}
