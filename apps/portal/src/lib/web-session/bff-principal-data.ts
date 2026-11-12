/**
 * Feature 42 US-42.3 (AC BP-BLUEPRINT-0107-R01-AC-001): in BFF mode the
 * profile and roles are re-read from live server state on every session
 * transition, through the same-origin cookie transport. There is no client
 * role cache, so a role, tenant or elevation narrowed between login and the
 * first request is never rendered from stale data.
 *
 * Both reads are safe (GET) cookie requests: no Authorization header and no
 * provider token. A 401/403 is surfaced as `denied` so the caller locks
 * content and asks for a fresh sign-in.
 */
import type { Profile, UserRole } from "@/contexts/auth-types";
import { normalizeRoles } from "@/contexts/auth-utils";
import type { FetchLike } from "./bff-session-http";

export type PrincipalDataResult =
  | { kind: "ok"; profile: Profile | null; roles: UserRole[] }
  | { kind: "denied" }
  /** 403 MFA_REQUIRED: the NestJS MFA ceremony (/auth/mfa) must run first. */
  | { kind: "mfa_required" }
  | { kind: "unavailable" };

const API_BASE = "/api/v1";

async function getJson(fetcher: FetchLike, path: string): Promise<{ status: number; body: unknown }> {
  try {
    const response = await fetcher(`${API_BASE}${path}`, {
      method: "GET",
      credentials: "same-origin",
      cache: "no-store",
      redirect: "error",
      headers: { Accept: "application/json" },
    });
    let body: unknown = null;
    try {
      body = await response.json();
    } catch {
      body = null;
    }
    return { status: response.status, body };
  } catch {
    return { status: 0, body: null };
  }
}

function unwrap(body: unknown): unknown {
  if (typeof body === "object" && body !== null && "data" in body) {
    return (body as { data: unknown }).data;
  }
  return body;
}

function isMfaRequired(body: unknown): boolean {
  const error = (body as { error?: { code?: unknown } } | null)?.error;
  return typeof error === "object" && error !== null && error.code === "MFA_REQUIRED";
}

function parseRoles(body: unknown): UserRole[] {
  const raw = unwrap(body);
  if (Array.isArray(raw)) return normalizeRoles(raw as { role?: string }[]);
  const names = (raw as { roles?: unknown } | null)?.roles;
  if (!Array.isArray(names)) return [];
  return normalizeRoles(names.filter((n): n is string => typeof n === "string").map((role) => ({ role })));
}

function parseProfile(body: unknown, userId: string): Profile | null | "mismatch" {
  const raw = unwrap(body) as Profile | null;
  if (!raw || typeof raw !== "object") return null;
  // A profile for another identity is never rendered (cross-principal guard).
  if (raw.id !== userId) return "mismatch";
  return raw;
}

export async function loadPrincipalData(
  userId: string,
  fetcher: FetchLike = (input, init) => globalThis.fetch(input, init),
): Promise<PrincipalDataResult> {
  const [profileRes, rolesRes] = await Promise.all([
    getJson(fetcher, "/users/me/profile"),
    getJson(fetcher, "/auth/roles"),
  ]);
  for (const res of [profileRes, rolesRes]) {
    // MFA in BFF mode runs only through the NestJS MFA ceremony (FR-001 /
    // FR-010, /auth/mfa page); never a provider MFA call. Matched by code.
    if (isMfaRequired(res.body)) return { kind: "mfa_required" };
    if (res.status === 401 || res.status === 403) return { kind: "denied" };
  }
  if (rolesRes.status !== 200) return { kind: "unavailable" };
  let profile: Profile | null = null;
  if (profileRes.status === 200) {
    const parsed = parseProfile(profileRes.body, userId);
    if (parsed === "mismatch") return { kind: "denied" };
    profile = parsed;
  } else if (profileRes.status !== 404) {
    return { kind: "unavailable" };
  }
  return { kind: "ok", profile, roles: parseRoles(rolesRes.body) };
}
