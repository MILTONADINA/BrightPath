// Fail-closed caller authorization for the integration-credential edge pair
// (store-integration-credentials + get-integration-credentials).
//
// SECURITY (F1236 / F1194). Both functions previously admitted ANY unexpired
// Supabase access token whose user still had an admin role row:
//
//     const { data: { user } } = await supabase.auth.getUser(token);
//     ... .from("profiles").select("tenant_id") ...      // status NEVER read
//     ... .from("user_roles").select("role") ...         // -> isAdmin
//
// `profiles.status` and the local `user_sessions` revocation state were never
// consulted, so every control that deliberately KEEPS the user's role rows was
// a no-op on this URL:
//   * account lockout        — SecurityLockoutService sets profiles.status='locked'
//                              and revokes sessions, roles untouched;
//   * "sign out everywhere"  — revokeAllUserSessions plants a per-user cutoff row;
//   * de-provisioning        — profiles.status suspended / archived / disabled.
// A locked, signed-out or suspended admin session could still overwrite the
// tenant's M-Pesa keys, SMS/WhatsApp credentials, WhatsApp inbound routing and
// SMTP password, or read integration settings, through the public edge URL.
// NestJS's SupabaseStrategy enforces all three, but it never runs for an edge
// function invoked directly at its own URL with the service-role client.
//
// This mirrors backend/src/auth/supabase.strategy.ts#validate:
//   - disabled status (suspended/archived/disabled)            -> 401
//   - 'locked' inside the tenant's configured auto-unlock window -> 401
//     (past the window the account auto-unlocks, exactly as the strategy does,
//      so a legitimately expired lock is NOT a permanent denial)
//   - exact revoked session row, or a logout-all cutoff at/after the token's
//     `iat`                                                     -> 401
//   - any LOOKUP FAILURE                                        -> 503
// The 503s matter: an outage must never be reported as "account inactive" and
// must never be silently treated as "authorized".

import { isDisabledProfileStatus } from "../_shared/profile-access.ts";
import { normalizeRole } from "../_shared/invitation-roles.ts";

/** Only these roles may read or write tenant integration credentials. */
export const CREDENTIAL_ADMIN_ROLES = [
  "owner",
  "school_owner",
  "org_admin",
  "admin",
  "school_admin",
  "platform_admin",
];

/** Mirrors backend/src/auth/session-tracking.helper.ts. */
export const ALL_SESSIONS_REVOKED_TOKEN = "__brightpath_revoke_all__";

/** Mirrors DEFAULT_LOCKOUT_POLICY.autoUnlockMinutes in the backend. */
export const DEFAULT_AUTO_UNLOCK_MINUTES = 30;

export type CredentialCaller =
  | { ok: true; userId: string; tenantId: string }
  | { ok: false; error: string; status: number };

export function hasTenantWideCredentialRole(
  rows:
    | ReadonlyArray<{ role?: unknown; organization_id?: unknown }>
    | null
    | undefined,
): boolean {
  return (rows ?? []).some((row) => {
    // INV-AUTHZ-002: compare the CANONICAL role. `user_roles.role` is free-form
    // and the backend admits the alias `super_admin` (-> platform_admin) via
    // normalizeRole; a raw lowercase comparison 403'd a platform operator whose
    // row carries the alias spelling. Unknown/absent roles fail closed (null).
    const canonical = normalizeRole(typeof row.role === "string" ? row.role : null);
    return canonical !== null &&
      CREDENTIAL_ADMIN_ROLES.includes(canonical) &&
      row.organization_id == null;
  });
}

interface SessionRow {
  session_token: string;
  is_active: boolean | null;
  ended_at: string | null;
}

/**
 * Read the claims of an ALREADY-VERIFIED access token.
 *
 * The signature was validated by `supabase.auth.getUser(token)` before this is
 * called; the claims are only used to make the revocation check STRICTER
 * (which session, and when it was minted). An unreadable payload degrades to
 * "no session claims", which is the same no-opinion state the backend uses.
 */
export function decodeJwtClaims(token: string): Record<string, unknown> {
  const parts = token.split(".");
  if (parts.length < 2) return {};
  try {
    const b64 = parts[1].replace(/-/g, "+").replace(/_/g, "/");
    const padded = b64.padEnd(b64.length + ((4 - (b64.length % 4)) % 4), "=");
    const json = new TextDecoder().decode(
      Uint8Array.from(atob(padded), (c) => c.charCodeAt(0)),
    );
    const parsed = JSON.parse(json);
    return parsed && typeof parsed === "object"
      ? parsed as Record<string, unknown>
      : {};
  } catch {
    return {};
  }
}

/** `session_id` is a required Supabase access-token claim when present. */
function sessionIdFromClaims(claims: Record<string, unknown>): string | null {
  const raw = claims.session_id;
  return typeof raw === "string" && raw.length > 0 ? raw : null;
}

function issuedAtMsFromClaims(claims: Record<string, unknown>): number | null {
  const iat = claims.iat;
  return typeof iat === "number" && Number.isFinite(iat) ? iat * 1000 : null;
}

function clampMinutes(value: unknown, fallback: number): number {
  if (typeof value !== "number" || !Number.isFinite(value)) return fallback;
  return Math.min(Math.max(Math.trunc(value), 1), 24 * 60);
}

/**
 * The tenant's configured lockout duration, defaulting exactly like the
 * backend's resolveLockoutPolicy (which never throws: losing the lockout check
 * is the failure mode that matters, so a settings outage falls back to 30min
 * rather than skipping the check).
 */
async function resolveAutoUnlockMinutes(
  // deno-lint-ignore no-explicit-any
  supabase: any,
  tenantId: string,
): Promise<number> {
  try {
    const { data } = await supabase
      .from("tenant_security_settings")
      .select("lockout_duration_minutes")
      .eq("tenant_id", tenantId)
      .maybeSingle();
    return clampMinutes(
      data?.lockout_duration_minutes,
      DEFAULT_AUTO_UNLOCK_MINUTES,
    );
  } catch {
    return DEFAULT_AUTO_UNLOCK_MINUTES;
  }
}

/**
 * Has this device session been revoked (single-session revoke, "sign out
 * everywhere", lockout, offboarding)? Mirrors isSessionRevoked in
 * backend/src/auth/session-tracking.helper.ts, including the rule that a
 * NEWER token (iat after the cutoff) is still valid so re-authentication is
 * never trapped.
 *
 * Returns "unavailable" when the lookup itself failed — the caller turns that
 * into a 503 rather than assuming "not revoked".
 */
export async function checkSessionRevoked(
  // deno-lint-ignore no-explicit-any
  supabase: any,
  userId: string,
  claims: Record<string, unknown>,
  tenantId: string | null,
): Promise<"revoked" | "active" | "unavailable"> {
  const sessionId = sessionIdFromClaims(claims);
  const issuedAtMs = issuedAtMsFromClaims(claims);
  if (!sessionId && issuedAtMs === null) return "active";

  const cutoffTokens = [
    ALL_SESSIONS_REVOKED_TOKEN,
    ...(tenantId ? [`${ALL_SESSIONS_REVOKED_TOKEN}:${tenantId}`] : []),
  ];
  const wanted = [...(sessionId ? [sessionId] : []), ...cutoffTokens];

  const { data, error } = await supabase
    .from("user_sessions")
    .select("session_token, is_active, ended_at")
    .eq("user_id", userId)
    .in("session_token", wanted);
  if (error) return "unavailable";

  const rows = (data ?? []) as SessionRow[];

  const exactIsTerminal = rows.some((row) =>
    row.session_token === sessionId &&
    (row.is_active === false || row.ended_at !== null)
  );
  if (exactIsTerminal) return "revoked";

  const cutoffHit = rows.some((row) => {
    if (!cutoffTokens.includes(row.session_token) || !row.ended_at) {
      return false;
    }
    // A token without `iat` cannot prove it was minted after logout-all.
    return issuedAtMs === null ||
      issuedAtMs <= new Date(row.ended_at).getTime();
  });
  return cutoffHit ? "revoked" : "active";
}

/**
 * Authorize a caller of the integration-credential functions.
 *
 * Order matters and mirrors the canonical strategy: identity -> account status
 * -> session revocation -> role. A blocked account is rejected BEFORE its role
 * rows are even consulted, because lockout and logout-all deliberately leave
 * those rows in place.
 */
export async function authorizeCredentialCaller(
  // deno-lint-ignore no-explicit-any
  supabase: any,
  token: string,
  options: { now?: Date } = {},
): Promise<CredentialCaller> {
  const bearer = token.replace(/^Bearer\s+/i, "").trim();
  if (!bearer) {
    return { ok: false, error: "Missing authorization", status: 401 };
  }

  const { data: userData, error: userError } = await supabase.auth.getUser(
    bearer,
  );
  const user = userData?.user;
  if (userError || !user) {
    return { ok: false, error: "Invalid authorization", status: 401 };
  }

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("tenant_id, status, updated_at")
    .eq("id", user.id)
    .maybeSingle();
  if (profileError) {
    return { ok: false, error: "Unable to verify account status", status: 503 };
  }

  if (isDisabledProfileStatus(profile?.status)) {
    return { ok: false, error: "Account is not active", status: 401 };
  }

  const tenantId = typeof profile?.tenant_id === "string"
    ? profile.tenant_id
    : null;

  if (
    typeof profile?.status === "string" &&
    profile.status.trim().toLowerCase() === "locked"
  ) {
    const autoUnlockMinutes = tenantId
      ? await resolveAutoUnlockMinutes(supabase, tenantId)
      : DEFAULT_AUTO_UNLOCK_MINUTES;
    const now = (options.now ?? new Date()).getTime();
    const lockedAtRaw = profile?.updated_at;
    const lockedAt = typeof lockedAtRaw === "string"
      ? new Date(lockedAtRaw).getTime()
      : NaN;
    // An unreadable lock timestamp cannot prove the lock expired -> stay locked.
    const minutesSinceLock = Number.isFinite(lockedAt)
      ? (now - lockedAt) / 60000
      : 0;
    if (minutesSinceLock < autoUnlockMinutes) {
      return { ok: false, error: "Account is locked", status: 401 };
    }
  }

  if (!tenantId) {
    return { ok: false, error: "No tenant found", status: 403 };
  }

  const revocation = await checkSessionRevoked(
    supabase,
    user.id,
    decodeJwtClaims(bearer),
    tenantId,
  );
  if (revocation === "unavailable") {
    return { ok: false, error: "Unable to verify session", status: 503 };
  }
  if (revocation === "revoked") {
    return { ok: false, error: "Session has been signed out", status: 401 };
  }

  const { data: callerRoles, error: rolesError } = await supabase
    .from("user_roles")
    .select("role, organization_id")
    .eq("user_id", user.id)
    .eq("tenant_id", tenantId);
  // A roles-lookup outage is NOT "no roles": reporting 403 would mislabel an
  // outage as a permission decision, and the pre-fix code ignored this error
  // entirely (an empty result from a failed query).
  if (rolesError) {
    return { ok: false, error: "Unable to verify permissions", status: 503 };
  }
  // Settings rows are tenant-wide (unique on tenant_id). A school-scoped admin
  // role cannot overwrite the payment/messaging credentials used by sibling
  // schools; capability and tenant-wide scope must come from the same role row.
  const isAdmin = hasTenantWideCredentialRole(callerRoles);
  if (!isAdmin) {
    return { ok: false, error: "Forbidden", status: 403 };
  }

  return { ok: true, userId: user.id, tenantId };
}
