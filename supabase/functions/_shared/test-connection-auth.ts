// Shared authorization control point for the provider connection-test edge
// functions (test-stripe-connection, test-mpesa-connection, test-sms-connection,
// test-email-connection, test-whatsapp-connection).
//
// SECURITY (R44-01): these functions read PLATFORM-level secrets
// (STRIPE_SECRET_KEY, MPESA_CONSUMER_KEY/SECRET, AFRICASTALKING_API_KEY,
// RESEND_API_KEY / SENDGRID_API_KEY, WHATSAPP_ACCESS_TOKEN). A
// header-presence-only check (`if (!authHeader) 401`) is NOT authentication —
// the public anon/publishable key embedded in every web/Flutter bundle is a
// structurally valid JWT that satisfies the gateway's verify_jwt=true, so any
// anon-key holder (or any low-privilege authenticated student/parent) could
// invoke them. test-stripe-connection discloses the platform Stripe account
// identity (business name / email / country); the others can probe outbound
// using the platform provider credentials.
//
// This mirrors the hardened pattern used by get-platform-stripe-settings
// (getUser -> user_roles; the profiles table has NO `role` column) and
// _shared/send-auth.ts (reject the anon key explicitly via constant-time
// compare). It fails CLOSED:
// no header / the anon key / an invalid token are all rejected, and the
// platform-credential disclosure / fallback paths additionally require
// platform authority.
//
// INV-SEC-039: platform authority is a `platform_admin`/`super_admin`
// user_roles row whose tenant_id AND organization_id are both NULL
// (`user_roles.school_id` was renamed to `organization_id` by migration
// 20260504000001; the column `school_id` no longer exists on that table). A
// row carrying any tenant or school/organization scope is ordinary scoped
// authority, never platform authority (null scope is never broad authority,
// and a scoped row is never platform authority).
//
// INV-SEC-040: verifyUser also enforces the active-account check: the profile
// must exist and not be archived, locked, suspended or disabled, and its
// tenant must be active (401). A tenant-less profile is admitted only with the
// platform grant above (403 otherwise). A resolved read error is an outage
// (503), never a verdict.
//
// INV-SEC-041: the handlers then spend a per-user, per-function rate-limit
// ticket (see connection-test-rate-limit.ts) before any provider probe.

import {
  createClient,
  SupabaseClient,
} from "https://esm.sh/@supabase/supabase-js@2";
import { isInactiveTenant } from "./edge-principal.ts";
import { PLATFORM_ADMIN_ROLE_VALUES } from "./invitation-roles.ts";
import { isDisabledProfileStatus } from "./profile-access.ts";

export type VerifyUserResult =
  | { userId: string }
  | { error: string; status: number };

/**
 * Verify the caller is a real authenticated user.
 *
 * Reads the bearer token, REJECTS the public anon/publishable key (which is a
 * structurally valid JWT but identifies no user), and getUser-verifies the
 * token. Returns `{ userId }` on success or `{ error, status }` to
 * short-circuit fail-closed.
 */
export async function verifyUser(req: Request): Promise<VerifyUserResult> {
  const authHeader = req.headers.get("Authorization");
  if (!authHeader) {
    return { error: "Missing authorization header", status: 401 };
  }

  const token = authHeader.replace(/^Bearer\s+/i, "").trim();
  if (!token) {
    return { error: "Missing authorization header", status: 401 };
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY") ??
    Deno.env.get("SUPABASE_PUBLISHABLE_KEY") ??
    "";

  // The anon/publishable key is itself a structurally valid JWT but does NOT
  // identify a user. Reject it explicitly so it can never be treated as auth.
  if (anonKey && timingSafeEqual(token, anonKey)) {
    return { error: "Invalid or expired token", status: 401 };
  }

  const authClient = createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: `Bearer ${token}` } },
  });
  const { data: userData, error: userErr } = await authClient.auth.getUser();
  if (userErr || !userData?.user) {
    return { error: "Invalid or expired token", status: 401 };
  }

  const userId = userData.user.id;
  return await requireActiveAccount(serviceClient(), userId);
}

/**
 * INV-SEC-040: a verified token is not enough. The caller's profile must not be
 * locked/suspended/archived/disabled and its tenant must be active. A resolved
 * read error is an outage (503), never an authorization verdict. A profile with
 * no tenant is admitted only when it holds the tenant-less platform role.
 */
async function requireActiveAccount(
  db: SupabaseClient,
  userId: string,
): Promise<VerifyUserResult> {
  const { data: profile, error: profileErr } = await db
    .from("profiles")
    .select("tenant_id, status, archived_at")
    .eq("id", userId)
    .maybeSingle();
  if (profileErr) {
    return { error: "Unable to verify account status", status: 503 };
  }
  if (!profile) {
    return { error: "Account is not active", status: 401 };
  }
  // An archived profile (soft-deleted) is disabled whatever its status says.
  if (profile.archived_at !== null && profile.archived_at !== undefined) {
    return { error: "Account is not active", status: 401 };
  }
  // `profiles.status` is nullable (default 'active'): null is the legacy
  // active default, but any other non-string value is unknown and fails closed.
  if (
    profile.status !== null && profile.status !== undefined &&
    typeof profile.status !== "string"
  ) {
    return { error: "Account is not active", status: 401 };
  }
  const status = typeof profile.status === "string"
    ? profile.status.trim().toLowerCase()
    : "";
  if (status === "locked" || isDisabledProfileStatus(status)) {
    return { error: "Account is not active", status: 401 };
  }

  const tenantId = profile.tenant_id;
  if (typeof tenantId === "string" && tenantId) {
    const { data: tenant, error: tenantErr } = await db
      .from("tenants")
      .select("status, is_active")
      .eq("id", tenantId)
      .maybeSingle();
    if (tenantErr) {
      return { error: "Unable to verify tenant status", status: 503 };
    }
    if (isInactiveTenant(tenant)) {
      return { error: "Organisation is not active", status: 401 };
    }
    return { userId };
  }

  try {
    if (await isPlatformAdmin(db, userId)) return { userId };
  } catch (error) {
    if (!(error instanceof PlatformRoleLookupUnavailableError)) throw error;
    return { error: "Unable to verify account status", status: 503 };
  }
  return { error: "No tenant for user", status: 403 };
}

/**
 * Build a SERVICE-ROLE client used only to read the caller's role from the
 * canonical user_roles table (RLS-bypassing read for the role check). Mirrors
 * get-platform-stripe-settings.
 */
export function serviceClient(): SupabaseClient {
  return createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
  );
}

export class PlatformRoleLookupUnavailableError extends Error {
  constructor() {
    super("Platform role lookup unavailable");
    this.name = "PlatformRoleLookupUnavailableError";
  }
}

/**
 * @returns true when the caller holds a tenant-less, organization-less
 *          `platform_admin`/`super_admin` grant. The role
 *          lives in the canonical `user_roles` table (the profiles table has
 *          NO `role` column). No matching row -> false (callers refuse 403).
 * @throws PlatformRoleLookupUnavailableError when the query errors or returns
 *          a null count: an outage is never a verdict, so callers fail closed
 *          with a service failure instead of a fabricated 403 or a skipped
 *          credential path.
 */
export async function isPlatformAdmin(
  supabase: SupabaseClient,
  userId: string,
): Promise<boolean> {
  const { count, error } = await supabase
    .from("user_roles")
    .select("*", { count: "exact", head: true })
    .eq("user_id", userId)
    // INV-SEC-039: the platform class is the tenant-less, organization-less grant. A
    // tenant- or organization-scoped row with a platform-looking label is ordinary
    // tenant authority (a tenant admin can create it), never platform authority.
    .is("tenant_id", null)
    .is("organization_id", null)
    .in("role", [...PLATFORM_ADMIN_ROLE_VALUES]);
  // A resolved query error/null count is an authorization outage, not proof
  // that the caller lacks the role. Throw so each handler's error path returns
  // service failure instead of fabricating a 403 or silently skipping the
  // privileged credential path.
  if (error || count === null) {
    throw new PlatformRoleLookupUnavailableError();
  }
  return count > 0;
}

/** Constant-time string comparison to avoid leaking the anon key via timing. */
function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}
