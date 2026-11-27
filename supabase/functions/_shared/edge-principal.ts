import { isDisabledProfileStatus } from "./profile-access.ts";

/** Logout-all sentinels written by the canonical Nest session store. */
export const ALL_SESSIONS_REVOKED_TOKEN = "__brightpath_revoke_all__";

export function allSessionsRevokedToken(tenantId?: string | null): string {
  return tenantId
    ? `${ALL_SESSIONS_REVOKED_TOKEN}:${tenantId}`
    : ALL_SESSIONS_REVOKED_TOKEN;
}

export interface EdgeSessionClaims {
  sessionId: string | null;
  issuedAtSeconds: number | null;
}

export interface EdgeSessionRow {
  session_token: string;
  is_active?: boolean | null;
  ended_at?: string | null;
}

export interface EdgePrincipalDependencies {
  token: string;
  getUser(token: string): Promise<{
    data: { user: { id: string; email?: string } | null } | null;
    error: unknown;
  }>;
  fetchProfile(userId: string): Promise<{
    data: { tenant_id?: string | null; status?: unknown } | null;
    error: unknown;
  }>;
  fetchSessions(userId: string, tokens: string[]): Promise<{
    data: EdgeSessionRow[] | null;
    error: unknown;
  }>;
  fetchTenant(tenantId: string): Promise<{
    data: { status?: unknown; is_active?: unknown } | null;
    error: unknown;
  }>;
}

export type EdgePrincipalResult =
  | { ok: true; userId: string; tenantId: string; email?: string }
  | { ok: false; error: string; status: number };

function decodeBase64Url(segment: string): string {
  const normalized = segment.replace(/-/g, "+").replace(/_/g, "/");
  const padded = normalized + "=".repeat((4 - normalized.length % 4) % 4);
  const binary = atob(padded);
  return new TextDecoder().decode(
    Uint8Array.from(binary, (character) => character.charCodeAt(0)),
  );
}

/** Claims are trusted only after getUser has verified the same token. */
export function sessionClaimsFromAccessToken(
  token: string,
): EdgeSessionClaims {
  const segments = token.split(".");
  if (segments.length < 2 || !segments[1]) {
    return { sessionId: null, issuedAtSeconds: null };
  }
  try {
    const payload = JSON.parse(decodeBase64Url(segments[1])) as Record<
      string,
      unknown
    >;
    return {
      sessionId: typeof payload.session_id === "string" && payload.session_id
        ? payload.session_id
        : null,
      issuedAtSeconds: typeof payload.iat === "number" &&
          Number.isFinite(payload.iat)
        ? payload.iat
        : null,
    };
  } catch {
    return { sessionId: null, issuedAtSeconds: null };
  }
}

export function revocationLookupTokens(
  sessionId: string | null,
  tenantId: string,
): string[] {
  const cutoffs = [
    ALL_SESSIONS_REVOKED_TOKEN,
    allSessionsRevokedToken(tenantId),
  ];
  return sessionId ? [sessionId, ...cutoffs] : cutoffs;
}

/** Mirrors backend/src/auth/session-tracking.helper.ts. */
export function isSessionRevokedFromRows(
  rows: readonly EdgeSessionRow[],
  claims: EdgeSessionClaims,
  tenantId: string,
): boolean {
  if (!claims.sessionId && claims.issuedAtSeconds === null) return false;
  if (
    rows.some((row) =>
      row.session_token === claims.sessionId &&
      (row.is_active === false || row.ended_at != null)
    )
  ) return true;

  const cutoffs = new Set([
    ALL_SESSIONS_REVOKED_TOKEN,
    allSessionsRevokedToken(tenantId),
  ]);
  const issuedAtMs = claims.issuedAtSeconds === null
    ? null
    : claims.issuedAtSeconds * 1000;
  return rows.some((row) => {
    if (!cutoffs.has(row.session_token) || !row.ended_at) return false;
    const endedAtMs = Date.parse(row.ended_at);
    if (!Number.isFinite(endedAtMs)) return true;
    return issuedAtMs === null || issuedAtMs <= endedAtMs;
  });
}

const INACTIVE_TENANT_STATUSES = new Set([
  "decommissioned",
  "suspended",
  "cancelled",
  "terminated",
]);

export function isInactiveTenant(
  tenant: { status?: unknown; is_active?: unknown } | null,
): boolean {
  if (!tenant || tenant.is_active === false) return true;
  return typeof tenant.status === "string" &&
    INACTIVE_TENANT_STATUSES.has(tenant.status.trim().toLowerCase());
}

/** Distinguish provider/network outages from confirmed invalid tokens. */
export function authFailureStatus(error: unknown): 401 | 503 {
  if (!error || typeof error !== "object") return 401;
  const record = error as Record<string, unknown>;
  const status = typeof record.status === "number" ? record.status : null;
  if (status === 0 || (status !== null && status >= 500)) return 503;
  const classification = `${record.name ?? ""} ${record.code ?? ""} ${
    record.message ?? ""
  }`;
  return /(retryable|fetch|network|timeout|temporar|unavailable)/i.test(
      classification,
    )
    ? 503
    : 401;
}

/**
 * One direct-Edge principal decision: token -> account -> tenant -> session.
 * Every resolved read error is an outage, never an authorization verdict.
 */
export async function validateEdgePrincipal(
  dependencies: EdgePrincipalDependencies,
): Promise<EdgePrincipalResult> {
  let auth: Awaited<ReturnType<EdgePrincipalDependencies["getUser"]>>;
  try {
    auth = await dependencies.getUser(dependencies.token);
  } catch {
    return {
      ok: false,
      error: "Authentication service unavailable",
      status: 503,
    };
  }
  const user = auth.data?.user;
  if (auth.error || !user) {
    const status = auth.error ? authFailureStatus(auth.error) : 401;
    return {
      ok: false,
      error: status === 503
        ? "Authentication service unavailable"
        : "Unauthorized",
      status,
    };
  }

  let profile: Awaited<ReturnType<EdgePrincipalDependencies["fetchProfile"]>>;
  try {
    profile = await dependencies.fetchProfile(user.id);
  } catch {
    return { ok: false, error: "Unable to verify account status", status: 503 };
  }
  if (profile.error) {
    return { ok: false, error: "Unable to verify account status", status: 503 };
  }
  const profileStatus = typeof profile.data?.status === "string"
    ? profile.data.status.trim().toLowerCase()
    : "";
  if (profileStatus === "locked" || isDisabledProfileStatus(profileStatus)) {
    return { ok: false, error: "Account is not active", status: 401 };
  }
  const tenantId = profile.data?.tenant_id;
  if (typeof tenantId !== "string" || !tenantId) {
    return { ok: false, error: "No tenant for user", status: 403 };
  }

  let tenant: Awaited<ReturnType<EdgePrincipalDependencies["fetchTenant"]>>;
  try {
    tenant = await dependencies.fetchTenant(tenantId);
  } catch {
    return { ok: false, error: "Unable to verify tenant status", status: 503 };
  }
  if (tenant.error) {
    return { ok: false, error: "Unable to verify tenant status", status: 503 };
  }
  if (isInactiveTenant(tenant.data)) {
    return { ok: false, error: "Organisation is not active", status: 401 };
  }

  const claims = sessionClaimsFromAccessToken(dependencies.token);
  let sessions: Awaited<ReturnType<EdgePrincipalDependencies["fetchSessions"]>>;
  try {
    sessions = await dependencies.fetchSessions(
      user.id,
      revocationLookupTokens(claims.sessionId, tenantId),
    );
  } catch {
    return { ok: false, error: "Unable to verify session state", status: 503 };
  }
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

  return { ok: true, userId: user.id, tenantId, email: user.email };
}
