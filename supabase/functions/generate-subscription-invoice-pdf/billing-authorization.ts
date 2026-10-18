// Caller authorization for generate-subscription-invoice-pdf.
//
// This function runs under the SERVICE-ROLE key (RLS bypassed) and is reachable
// at its own edge URL, so no NestJS RolesGuard ever sees the request.
// `resolveCallerTenant` authenticates the JWT and scopes to the caller's OWN
// tenant, but performs NO role check. Reading — and, via the `email` body
// field, MAILING OUT — subscription-invoice billing data (amount, plan, status,
// tenant name/settings) is a platform-billing operation: the canonical REST read
// GET /finance/subscription-invoices is gated to @Roles(ADMIN, FINANCE,
// PLATFORM_ADMIN) and owner-billing to OWNER. Without an in-function gate any
// authenticated tenant member (student/parent/teacher) could enumerate invoice
// ids and exfiltrate the rendered invoice to an arbitrary external address.
//
// This module is THE authorization decision for the function. It lives beside
// index.ts as an importable unit so the tests exercise the real decision rather
// than a copy of it — a second, test-local re-declaration of the gate would stay
// green even if the runtime gate were deleted outright.
//
// Ordering matters: the decision completes BEFORE the subscription_invoices
// lookup, so an unauthorized caller never causes a privileged read and never
// reaches the email path.
//
// Roles live in the canonical `user_roles` table (`profiles` has NO `role`
// column), keyed by the verified JWT user id + the caller's resolved tenant —
// never trusted from the request body.
//
// A failed role read is an OUTAGE, never an authorization verdict: dropping the
// error and treating `data: null` as "no roles" turns a transient PostgREST
// failure into a silent 403 for legitimate finance staff, so it fails closed
// with 503 instead (mirrors send-payment-reminder/caller-authorization.ts).

import { normalizeRole } from "../_shared/invitation-roles.ts";

/** Canonical billing capabilities; persisted aliases are normalized first. */
export const BILLING_ROLES: readonly string[] = [
  "admin",
  "principal",
  "owner",
  "finance",
  "bursar",
  "platform_admin",
];

export interface SupabaseErrorLike {
  message?: string;
}

export interface BillingRoleRow {
  role?: unknown;
}

/** The shape returned by `_shared/supabase-client.ts#resolveCallerTenant`. */
export type CallerIdentity =
  | { userId: string; tenantId: string }
  | { error: string; status: number };

export interface BillingAuthDeps {
  /** Verify the JWT and resolve the caller's own tenant. */
  resolveCaller(): Promise<CallerIdentity>;
  /** Read the caller's `user_roles` rows for that tenant. */
  fetchRoles(userId: string, tenantId: string): Promise<{
    data: BillingRoleRow[] | null;
    error: SupabaseErrorLike | null;
  }>;
}

export type BillingAuthResult =
  | { ok: true; userId: string; tenantId: string }
  | { ok: false; error: string; status: number };

/** The role gate: any one billing-tier role in the caller's tenant suffices. */
export function hasBillingRole(
  roleRows: ReadonlyArray<BillingRoleRow> | null | undefined,
): boolean {
  return (roleRows ?? []).some((row) => {
    const role = typeof row?.role === "string" ? normalizeRole(row.role) : null;
    return role !== null && BILLING_ROLES.includes(role);
  });
}

/**
 * Identity -> tenant -> ROLE GATE, resolved before any invoice read.
 *
 * Returns `{ ok: true }` only for a caller whose verified identity holds a
 * billing-tier role in their own tenant. Every other path — unauthenticated,
 * disabled profile, no tenant, unreadable roles, non-billing member — is a
 * refusal carrying the status the handler must return.
 */
export async function authorizeBillingCaller(
  deps: BillingAuthDeps,
): Promise<BillingAuthResult> {
  const caller = await deps.resolveCaller();
  if ("error" in caller) {
    return { ok: false, error: caller.error, status: caller.status };
  }

  const roles = await deps.fetchRoles(caller.userId, caller.tenantId);
  if (roles.error || roles.data === null) {
    return { ok: false, error: "Unable to verify caller roles", status: 503 };
  }
  if (!hasBillingRole(roles.data)) {
    return { ok: false, error: "Forbidden", status: 403 };
  }

  return { ok: true, userId: caller.userId, tenantId: caller.tenantId };
}
