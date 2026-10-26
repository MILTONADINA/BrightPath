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
// (getUser -> user_roles count of role = 'platform_admin'; the profiles table
// has NO `role` column) and _shared/send-auth.ts (reject the anon key
// explicitly via constant-time compare). It fails CLOSED:
// no header / the anon key / an invalid token are all rejected, and the
// platform-credential disclosure / fallback paths additionally require
// platform_admin.

import {
  createClient,
  SupabaseClient,
} from "https://esm.sh/@supabase/supabase-js@2";
import { PLATFORM_ADMIN_ROLE_VALUES } from "./invitation-roles.ts";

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

  return { userId: userData.user.id };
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

/** HTTP status for a connection-test handler's catch: an authorization-lookup outage is a retryable 503, anything else a 500. */
export function connectionTestFailureStatus(error: unknown): 500 | 503 {
  return error instanceof PlatformRoleLookupUnavailableError ? 503 : 500;
}

/**
 * @returns true when the caller holds a platform role
 *          (PLATFORM_ADMIN_ROLE_VALUES: `platform_admin` or `super_admin`).
 *          The role lives in the canonical `user_roles` table (the profiles
 *          table has NO `role` column). No matching row -> false; a query
 *          error or null count throws PlatformRoleLookupUnavailableError
 *          (fail-closed, never a fabricated answer).
 */
export async function isPlatformAdmin(
  supabase: SupabaseClient,
  userId: string,
): Promise<boolean> {
  const { count, error } = await supabase
    .from("user_roles")
    .select("*", { count: "exact", head: true })
    .eq("user_id", userId)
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
