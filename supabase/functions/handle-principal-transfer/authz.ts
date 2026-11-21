// Authorization helper for handle-principal-transfer (R8-13).
//
// The principal-transfer edge function performs a privileged role mutation
// (demote the sitting principal, promote an arbitrary email to principal) via
// the service-role client, which BYPASSES RLS. Before the fix, the only gate
// was `if (!user) return 401` and the transfer request was loaded by id alone,
// so ANY authenticated user from ANY tenant could approve a known pending
// requestId and hijack another tenant's principal seat.
//
// This pure helper centralises the two checks the runtime now enforces:
//   1. the caller holds a privileged role (owner/admin/principal/platform_admin)
//   2. the caller's tenant matches the transfer request's tenant
// It is intentionally side-effect-free (no Supabase client) so it is unit
// testable and the runtime + its regression test share one source of truth.

import { normalizeRole } from "../_shared/invitation-roles.ts";

export const PRIVILEGED_TRANSFER_ROLES = [
  "owner",
  "admin",
  "principal",
  "platform_admin",
] as const;

export interface CallerContext {
  tenantId: string | null | undefined;
  role: string | null | undefined;
}

/**
 * Pick the most-privileged transfer-relevant role out of a caller's set of
 * user_roles rows (a user may hold several roles in a tenant). Returns the
 * highest-ranked privileged role, or the first raw role (so a non-privileged
 * caller is still surfaced for the 403 path), or null when there are none.
 *
 * Order mirrors PRIVILEGED_TRANSFER_ROLES (owner > admin > principal >
 * platform_admin). Comparison is case-insensitive.
 */
export function highestTransferRole(
  roles: ReadonlyArray<string | null | undefined>,
): string | null {
  // INV-AUTHZ-002: rank by CANONICAL role so an alias the backend admits
  // (headmaster / headmistress / head_teacher -> principal, school_owner ->
  // owner, super_admin -> platform_admin) is not ranked as a non-privileged
  // role. An unrecognised role keeps its lowercased spelling, which is what the
  // 403 path surfaces.
  const normalized = roles
    .filter((r): r is string => typeof r === "string" && r.length > 0)
    .map((r) => normalizeRole(r) ?? r.toLowerCase());
  if (normalized.length === 0) return null;
  for (const priv of PRIVILEGED_TRANSFER_ROLES) {
    if (normalized.includes(priv)) return priv;
  }
  return normalized[0];
}

export type TransferAuthz =
  | { ok: true }
  | { ok: false; status: 401 | 403 | 404; error: string };

/**
 * Decide whether `caller` may act on a transfer request belonging to
 * `requestTenantId`.
 *
 *   - no tenant / no role           -> 403 (insufficient privileges)
 *   - role not in the privileged set-> 403 (insufficient privileges)
 *   - caller tenant != request tenant-> 404 (do not leak existence)
 *   - otherwise                     -> ok
 *
 * The cross-tenant case returns 404 (not 403) so a tenant-A caller cannot use
 * the response to confirm a tenant-B request id exists.
 */
export function authorizeTransfer(
  caller: CallerContext,
  requestTenantId: string | null | undefined,
): TransferAuthz {
  // INV-AUTHZ-002: the allowlist is compared against the CANONICAL role.
  // `user_roles.role` is free-form, so a raw comparison 403'd an owner or
  // principal whose row spelled a backend-admitted alias (school_owner,
  // head_teacher, headmaster, headmistress, super_admin).
  const role = normalizeRole(caller.role) ?? "";
  if (
    !caller.tenantId ||
    !role ||
    !(PRIVILEGED_TRANSFER_ROLES as readonly string[]).includes(role)
  ) {
    return { ok: false, status: 403, error: "Forbidden: insufficient privileges" };
  }
  if (!requestTenantId || requestTenantId !== caller.tenantId) {
    return { ok: false, status: 404, error: "Request not found or not pending" };
  }
  return { ok: true };
}
