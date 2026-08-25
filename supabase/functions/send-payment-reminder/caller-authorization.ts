// Caller authorization for send-payment-reminder (F1222).
//
// The handler authenticated with `supabase.auth.getUser(token)` and then checked
// only `profiles.tenant_id` + `user_roles.role`. NOTHING consulted the canonical
// device-session revocation state in `public.user_sessions`, so a finance user
// whose session was revoked — "sign out everywhere", staff offboarding, user
// de-provisioning, the lockout path — kept dispatching billable SMS / email /
// WhatsApp fee reminders and kept fabricating `fee_reminder_logs` delivery rows
// until the Supabase access token expired. The Nest strategy checks
// `isSessionRevoked` for exactly this reason
// (backend/src/auth/supabase.strategy.ts:164-179), but this edge URL bypasses
// every Nest guard, and the downstream send-* functions receive THIS function's
// service-role credential, so they cannot recover the original caller's session
// state either.
//
// This module is the single authorization decision for the function, ordered so
// that no privileged read or provider invocation happens before the gate:
//   verified identity -> profile status -> tenant -> SESSION REVOCATION -> role.
//
// Every read failure is an OUTAGE, never an authorization verdict: a failed
// `user_sessions` read must not read as "not revoked", and a failed `user_roles`
// read must not read as "no roles". Both fail closed with 503.
//
// The revocation semantics mirror backend/src/auth/session-tracking.helper.ts
// exactly (an exact terminal row revokes one device; a logout-all sentinel
// revokes tokens minted at or before its cutoff; an absent row is no-opinion so
// untracked pre-existing sessions and post-cutoff re-logins keep working).

import { isDisabledProfileStatus } from "../_shared/profile-access.ts";
import { normalizeRole } from "../_shared/invitation-roles.ts";

/** Per-user logout-all cutoff sentinel written by revokeAllUserSessions(). */
export const ALL_SESSIONS_REVOKED_TOKEN = "__brightpath_revoke_all__";

/** Tenant-scoped cutoff sentinel (per-session uniqueness needs a distinct key). */
export function allSessionsRevokedToken(tenantId?: string | null): string {
  return tenantId
    ? `${ALL_SESSIONS_REVOKED_TOKEN}:${tenantId}`
    : ALL_SESSIONS_REVOKED_TOKEN;
}

/** Mirrors FIN_ROLES in finance-fee-reminders.controller.ts. */
export const FIN_ROLES = ["admin", "finance", "bursar"];

function hasCanonicalFinanceRole(role: unknown): boolean {
  const normalized = typeof role === "string" ? normalizeRole(role) : null;
  return normalized !== null && FIN_ROLES.includes(normalized);
}

export interface SupabaseErrorLike {
  message?: string;
}

export interface SessionRow {
  session_token: string;
  is_active?: boolean | null;
  ended_at?: string | null;
}

export interface SessionClaims {
  sessionId: string | null;
  issuedAtSeconds: number | null;
}

export interface ReminderAuthDeps {
  /** The raw bearer token, already stripped of the "Bearer " prefix. */
  token: string;
  getUser(token: string): Promise<{
    data: { user: { id: string } | null } | null;
    error: unknown;
  }>;
  fetchProfile(userId: string): Promise<{
    data: { tenant_id?: string | null; status?: unknown } | null;
    error: SupabaseErrorLike | null;
  }>;
  fetchSessions(userId: string, sessionTokens: string[]): Promise<{
    data: SessionRow[] | null;
    error: SupabaseErrorLike | null;
  }>;
  fetchRoles(userId: string, tenantId: string): Promise<{
    data: ReminderRoleRow[] | null;
    error: SupabaseErrorLike | null;
  }>;
}

export type ReminderAuthResult =
  | { ok: true; userId: string; tenantId: string; roles: ReminderRoleRow[] }
  | { ok: false; error: string; status: number };

function decodeBase64UrlSegment(segment: string): string {
  const normalized = segment.replace(/-/g, "+").replace(/_/g, "/");
  const padded = normalized + "=".repeat((4 - (normalized.length % 4)) % 4);
  const binary = atob(padded);
  return new TextDecoder().decode(
    Uint8Array.from(binary, (char) => char.charCodeAt(0)),
  );
}

/**
 * Read the `session_id` / `iat` claims from an access token whose signature
 * `supabase.auth.getUser()` has ALREADY verified. Malformed input yields nulls
 * (no opinion) rather than throwing, matching sessionIdFromPayload().
 */
export function sessionClaimsFromAccessToken(token: string): SessionClaims {
  const segments = token.split(".");
  if (segments.length < 2 || !segments[1]) {
    return { sessionId: null, issuedAtSeconds: null };
  }
  try {
    const payload = JSON.parse(
      decodeBase64UrlSegment(segments[1]),
    ) as Record<string, unknown>;
    const rawSession = payload.session_id;
    const rawIssuedAt = payload.iat;
    return {
      sessionId: typeof rawSession === "string" && rawSession.length > 0
        ? rawSession
        : null,
      issuedAtSeconds: typeof rawIssuedAt === "number" &&
          Number.isFinite(rawIssuedAt)
        ? rawIssuedAt
        : null,
    };
  } catch {
    return { sessionId: null, issuedAtSeconds: null };
  }
}

/** The exact session row plus both logout-all sentinels, for one `.in()` read. */
export function revocationLookupTokens(
  sessionId: string | null,
  tenantId?: string | null,
): string[] {
  const cutoffs = [
    ALL_SESSIONS_REVOKED_TOKEN,
    ...(tenantId ? [allSessionsRevokedToken(tenantId)] : []),
  ];
  return sessionId ? [sessionId, ...cutoffs] : cutoffs;
}

/**
 * Has this caller's session been revoked?
 *
 * PostgREST returns `ended_at` as an ISO string (not a Date), so it is parsed
 * here; an unparseable tombstone fails closed.
 */
export function isSessionRevokedFromRows(
  rows: SessionRow[],
  claims: SessionClaims,
  tenantId?: string | null,
): boolean {
  if (!claims.sessionId && claims.issuedAtSeconds === null) return false;

  const exactIsTerminal = rows.some((row) =>
    claims.sessionId !== null &&
    row.session_token === claims.sessionId &&
    (row.is_active === false || (row.ended_at ?? null) !== null)
  );
  if (exactIsTerminal) return true;

  const cutoffTokens = [
    ALL_SESSIONS_REVOKED_TOKEN,
    ...(tenantId ? [allSessionsRevokedToken(tenantId)] : []),
  ];
  const issuedAtMs = claims.issuedAtSeconds === null
    ? null
    : claims.issuedAtSeconds * 1000;
  return rows.some((row) => {
    if (!cutoffTokens.includes(row.session_token) || !row.ended_at) {
      return false;
    }
    const endedAtMs = Date.parse(row.ended_at);
    if (Number.isNaN(endedAtMs)) return true;
    // A token without `iat` cannot prove it was minted after logout-all.
    return issuedAtMs === null || issuedAtMs <= endedAtMs;
  });
}

/** The role gate: any one finance-tier role in the caller's tenant suffices. */
export function hasFinanceRole(
  callerRoles: Array<{ role?: unknown }> | null | undefined,
): boolean {
  return (callerRoles ?? []).some((row) => hasCanonicalFinanceRole(row?.role));
}

export interface ReminderRoleRow {
  role?: unknown;
  /** NULL/absent is an explicitly tenant-wide user_roles row. */
  organization_id?: unknown;
}

/** Require finance capability and target-school scope on the SAME role row. */
export function hasFinanceRoleForOrganization(
  callerRoles: ReminderRoleRow[] | null | undefined,
  organizationId: string | null | undefined,
): boolean {
  const target = typeof organizationId === "string" && organizationId.trim()
    ? organizationId.trim()
    : null;
  return (callerRoles ?? []).some((row) => {
    if (!hasCanonicalFinanceRole(row?.role)) {
      return false;
    }
    if (row.organization_id == null) return true;
    return target !== null && typeof row.organization_id === "string" &&
      row.organization_id.trim() === target;
  });
}

export async function authorizeReminderCaller(
  deps: ReminderAuthDeps,
): Promise<ReminderAuthResult> {
  const authResult = await deps.getUser(deps.token);
  const userId = authResult.data?.user?.id;
  if (authResult.error || !userId) {
    return { ok: false, error: "Unauthorized", status: 401 };
  }

  // Resolve the caller's tenant from `profiles`. The table has NO `role` column
  // — the canonical role source is `user_roles` — so only tenant_id/status are
  // selected. A read failure is an outage, not "no tenant association".
  const profile = await deps.fetchProfile(userId);
  if (profile.error) {
    return { ok: false, error: "Unable to verify account status", status: 503 };
  }
  if (isDisabledProfileStatus(profile.data?.status)) {
    return { ok: false, error: "Account is not active", status: 401 };
  }
  const tenantId = profile.data?.tenant_id;
  if (!tenantId) {
    return {
      ok: false,
      error: "User has no tenant association",
      status: 403,
    };
  }

  // --- Session revocation gate (F1222). Before ANY invoice read or provider
  // invocation, so a revoked token can neither send nor log. ---
  const claims = sessionClaimsFromAccessToken(deps.token);
  const sessions = await deps.fetchSessions(
    userId,
    revocationLookupTokens(claims.sessionId, tenantId),
  );
  if (sessions.error || sessions.data === null) {
    return { ok: false, error: "Unable to verify session state", status: 503 };
  }
  if (isSessionRevokedFromRows(sessions.data, claims, tenantId)) {
    return {
      ok: false,
      error: "This session has been signed out. Please sign in again.",
      status: 401,
    };
  }

  // --- Role gate: service-role bypasses RLS and there is no NestJS RolesGuard
  // here, so without this any authenticated tenant member could trigger real
  // outbound reminders for any enumerable invoice_id in their tenant. ---
  const roles = await deps.fetchRoles(userId, tenantId);
  if (roles.error || roles.data === null) {
    return { ok: false, error: "Unable to verify caller roles", status: 503 };
  }
  if (!hasFinanceRole(roles.data)) {
    return { ok: false, error: "Forbidden", status: 403 };
  }

  return { ok: true, userId, tenantId, roles: roles.data };
}
