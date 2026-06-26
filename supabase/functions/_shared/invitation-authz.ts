// Authorization helper for the *-invitation edge functions (R-edge dead-ui / MED).
//
// BUG (root cause): create-bulk-invitations resolved the inviter's privilege via
//   supabase.from('profiles').select('tenant_id, role').eq('id', userId)
// but the `profiles` table has NO `role` column (the canonical role source is the
// `user_roles` table — see get-attendance-report/authz.ts and
// generate-pdf-report/report-projection.ts). Selecting an unknown column makes
// PostgREST return error 42703 with data=null, so the row read as null and the
// function returned 400 'No tenant context' for EVERY request. Even if it had
// resolved, `profile.role` was undefined and canInviteRole(undefined, …) failed
// closed, denying all invites.
//
// This pure, side-effect-free helper centralises the gate the runtime now
// enforces: given the caller's role rows (from `user_roles`, scoped to user +
// tenant) and a target role, allow the invite if ANY held role may grant it
// (a caller may hold several roles; the most-privileged one wins). It FAILS
// CLOSED when the role query errored or the caller holds no roles, so the
// runtime and its regression test share one source of truth.

import { canInviteRole, type InviteGateResult } from "./invitation-roles.ts";

export type CallerRoleRow = { role: string | null | undefined };

/**
 * Decide whether a caller holding `roles` may create an invitation that grants
 * `targetRole`.
 *
 *   - the `user_roles` query errored -> denied (fail-closed)
 *   - the caller holds no roles      -> denied
 *   - ANY held role may grant it     -> allowed (most-privileged role wins)
 *   - otherwise                      -> denied (last gate reason surfaced)
 *
 * `roles` is the raw rows from
 *   supabase.from('user_roles').select('role').eq('user_id', …).eq('tenant_id', …)
 * and `queryErrored` is true when that query returned a non-null error.
 */
export function canAnyRoleInvite(
  roles: ReadonlyArray<CallerRoleRow> | null | undefined,
  targetRole: string | null | undefined,
  queryErrored: boolean,
): InviteGateResult {
  if (queryErrored) {
    return { ok: false, reason: "Could not resolve inviter roles" };
  }
  if (!roles || roles.length === 0) {
    return { ok: false, reason: "Inviter has no roles in this tenant" };
  }

  let lastReason: string | undefined;
  for (const r of roles) {
    const res = canInviteRole(r.role, targetRole);
    if (res.ok) return res;
    lastReason = res.reason;
  }
  return { ok: false, reason: lastReason ?? "Insufficient privilege to invite users" };
}
