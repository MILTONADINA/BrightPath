// Shared authorization + rate-limit control point for the privileged
// message-sending edge functions (send-sms, send-email, send-email-ses,
// send-whatsapp).
//
// SECURITY (R9-23 / R9-24): these functions dispatch real SMS / email through
// the school's paid Africa's Talking / Infobip / Resend / SendGrid accounts
// using a SERVICE-ROLE client. A header-presence-only check (`if (!authHeader)`)
// is NOT authentication — the public anon key embedded in every web/Flutter
// bundle is a structurally valid JWT that satisfies the gateway's
// verify_jwt=true, so any anon-key holder (or any low-privilege authenticated
// student/parent) could POST {to, message, ...} and trigger billable delivery
// to arbitrary numbers/addresses (toll-fraud, SMS-bomb, sender-spoofed
// phishing). send-sms / send-email / send-email-ses were the first outliers;
// send-whatsapp (R38-03) was a later one — it called supabase.auth.getUser()
// but then trusted the BODY tenant_id, so it now also routes through
// authorizeSendCaller and derives the tenant from the verified identity.
//
// This control point fails CLOSED. A caller is authorized only when EITHER:
//   1. the bearer token is the trusted SERVICE_ROLE key (internal cron /
//      service-to-service callers such as process-fee-reminders,
//      process-notifications, send-payment-reminder), OR
//   2. the bearer token is a valid USER JWT (supabase.auth.getUser succeeds)
//      that resolves to a tenant via the caller's profile.
// Anything else (no header, the anon key, an invalid/expired token, a user with
// no tenant) is rejected. The tenant is ALWAYS derived from the authenticated
// identity — never trusted from the request body.

import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { isDisabledProfileStatus } from "./profile-access.ts";

export type SendAuthResult =
  | { kind: "service" }
  | { kind: "user"; userId: string; tenantId: string }
  | { kind: "error"; error: string; status: number };

export type ServiceSendAuthResult =
  | { kind: "service" }
  | { kind: "error"; error: string; status: number };

/** Authorize raw provider relays; ordinary tenant JWTs are never sufficient. */
export async function authorizeServiceSendCaller(
  req: Request,
): Promise<ServiceSendAuthResult> {
  const authHeader = req.headers.get("Authorization");
  if (!authHeader) {
    return {
      kind: "error",
      error: "Missing authorization header",
      status: 401,
    };
  }

  const token = authHeader.replace(/^Bearer\s+/i, "").trim();
  if (!token) {
    return {
      kind: "error",
      error: "Missing authorization header",
      status: 401,
    };
  }

  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
  if (!serviceKey) {
    return {
      kind: "error",
      error: "Messaging service authorization is unavailable",
      status: 503,
    };
  }
  if (!timingSafeEqual(token, serviceKey)) {
    return {
      kind: "error",
      error: "Messaging relay requires an internal service caller",
      status: 403,
    };
  }
  return { kind: "service" };
}

/**
 * Authorize a caller of a privileged send-* edge function.
 *
 * @returns `{ kind: "service" }` for the trusted service-role caller,
 *          `{ kind: "user", userId, tenantId }` for a verified user,
 *          or `{ kind: "error", error, status }` to short-circuit fail-closed.
 */
export async function authorizeSendCaller(
  req: Request,
): Promise<SendAuthResult> {
  const authHeader = req.headers.get("Authorization");
  if (!authHeader) {
    return {
      kind: "error",
      error: "Missing authorization header",
      status: 401,
    };
  }

  const token = authHeader.replace(/^Bearer\s+/i, "").trim();
  if (!token) {
    return {
      kind: "error",
      error: "Missing authorization header",
      status: 401,
    };
  }

  // 1) Trusted internal service-to-service / cron caller.
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
  if (serviceKey && timingSafeEqual(token, serviceKey)) {
    return { kind: "service" };
  }

  // 2) Verify a real user JWT and derive the tenant from the identity.
  const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY") ??
    Deno.env.get("SUPABASE_PUBLISHABLE_KEY") ??
    "";

  // The anon/publishable key is itself a structurally valid JWT but does NOT
  // identify a user. Reject it explicitly so it can never be treated as auth.
  if (anonKey && timingSafeEqual(token, anonKey)) {
    return { kind: "error", error: "Invalid or expired token", status: 401 };
  }

  const authClient = createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: `Bearer ${token}` } },
  });
  const { data: userData, error: userErr } = await authClient.auth.getUser();
  if (userErr || !userData?.user) {
    return { kind: "error", error: "Invalid or expired token", status: 401 };
  }

  const service = createClient(
    supabaseUrl,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
  );
  const { data: profile, error: profileError } = await service
    .from("profiles")
    .select("tenant_id, status")
    .eq("id", userData.user.id)
    .maybeSingle();
  if (profileError) {
    return {
      kind: "error",
      error: "Unable to verify account status",
      status: 503,
    };
  }
  if (isDisabledProfileStatus(profile?.status)) {
    return { kind: "error", error: "Account is not active", status: 401 };
  }
  if (!profile?.tenant_id) {
    return { kind: "error", error: "No tenant for user", status: 403 };
  }

  return {
    kind: "user",
    userId: userData.user.id,
    tenantId: profile.tenant_id as string,
  };
}

// ---------------------------------------------------------------------------
// Per-caller sliding-window rate limit (per warm instance). This is a
// best-effort abuse brake that bounds how fast a single authenticated user can
// fan out sends from one function instance; the service-role path is exempt
// (trusted internal callers). It is intentionally in-memory (no new table /
// migration) and complements — does not replace — provider-side spend caps.
// ---------------------------------------------------------------------------

const WINDOW_MS = 60_000; // 1 minute
const MAX_PER_WINDOW = 20; // max user-initiated sends per minute per instance
const hits = new Map<string, number[]>();

/**
 * @returns true when the caller is WITHIN the limit (allowed); false when the
 *          limit is exceeded and the caller should be rejected with 429.
 */
export function checkRateLimit(
  key: string,
  now: number = Date.now(),
  max: number = MAX_PER_WINDOW,
  windowMs: number = WINDOW_MS,
): boolean {
  const cutoff = now - windowMs;
  const recent = (hits.get(key) ?? []).filter((t) => t > cutoff);
  if (recent.length >= max) {
    hits.set(key, recent);
    return false;
  }
  recent.push(now);
  hits.set(key, recent);
  return true;
}

/** Test-only: clear the in-memory rate-limit state between cases. */
export function _resetRateLimit(): void {
  hits.clear();
}

/** Constant-time string comparison to avoid leaking the service key via timing. */
function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}
