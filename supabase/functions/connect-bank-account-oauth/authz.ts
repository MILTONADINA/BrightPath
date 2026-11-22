// Authorization helper for connect-bank-account-oauth (R-edge dead-ui / HIGH).
//
// BUG (root cause): the runtime previously resolved the caller's finance
// privilege via supabase.from('profiles').select('role').eq('id', userId) but
// the `profiles` table has NO `role` column (the canonical role source is the
// `user_roles` table — see get-attendance-report/authz.ts and bulk-create-users).
// Selecting an unknown column makes PostgREST return error 42703 with data=null,
// so callerProfile was always null, the gate `!callerProfile || ...` was always
// true, and EVERY caller — including legitimate finance admins — got a 403. The
// "Connect Bank Account" finance feature (portal ConnectBankAccountDialog) was
// permanently dead: no admin/finance/bursar user could ever pass the gate.
//
// This pure helper centralises the gate the runtime now enforces: read the
// caller's role set from `user_roles` (scoped to user + tenant) and allow only
// when at least one role is in the finance/admin allowlist (matching the finance
// controllers' RolesGuard). It is side-effect-free (no Supabase client) so the
// runtime and its regression test share one source of truth, and it FAILS CLOSED
// when the role query errored or no privileged role is present.

import { normalizeRole } from "../_shared/invitation-roles.ts";

export type CallerRoleRow = { role: string | null | undefined };

// Mirrors the finance/admin allowlist enforced by the finance controllers'
// RolesGuard. `user_roles.role` is free-form VarChar(100); these are the role
// strings actually stored for finance-capable staff.
export const FINANCE_ADMIN_ROLES = [
  "admin",
  "school_admin",
  "principal",
  "owner",
  "finance",
  "bursar",
];

/**
 * Decide whether a caller may connect / create a tenant bank account.
 *
 *   - the `user_roles` query errored   -> denied (fail-closed)
 *   - no roles in this tenant          -> denied
 *   - no role in the finance allowlist -> denied
 *   - otherwise                        -> allowed
 *
 * `roles` is the raw rows from
 *   supabase.from('user_roles').select('role').eq('user_id', …).eq('tenant_id', …)
 * and `queryErrored` is true when that query returned a non-null error.
 */
export function hasBankConnectPrivilege(
  roles: ReadonlyArray<CallerRoleRow> | null | undefined,
  queryErrored: boolean,
): boolean {
  if (queryErrored) return false;
  if (!roles || roles.length === 0) return false;
  // INV-AUTHZ-002: compare the CANONICAL role. `user_roles.role` is free-form,
  // and the backend admits school_owner / headmaster / headmistress /
  // head_teacher / finance_officer / accountant / university_bursar through
  // normalizeRole; a raw comparison turned a canonical alias into a 403 on the
  // Connect Bank Account workflow the caller's role does authorize.
  return roles.some((r) => {
    const canonical = normalizeRole(r.role);
    return canonical !== null && FINANCE_ADMIN_ROLES.includes(canonical);
  });
}
