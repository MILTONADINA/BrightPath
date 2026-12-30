/**
 * Feature 42 US-42.3 (AC BP-BLUEPRINT-0107-R01-AC-001): in BFF mode the
 * profile and roles are re-read through the same-origin cookie transport on
 * every session transition, so a role, tenant or elevation narrowed between
 * login and the first request is never rendered from stale data.
 *
 * The roles half goes through the one session-scoped shared read
 * (`lib/auth/session-roles`): it is still a live server read on the transition
 * that created the principal, but it is not repeated by every other portal
 * consumer in the same session — that repetition was the /auth/roles burst
 * that spent the backend short-window throttle. Sign-in, sign-out, a principal
 * change or an explicit invalidation still forces a fresh read.
 *
 * Both reads are safe (GET) cookie requests: no Authorization header and no
 * provider token. A 401/403 is surfaced as `denied` so the caller locks
 * content and asks for a fresh sign-in.
 */
import type { Profile, UserRole } from "@/contexts/auth-types";
import { normalizeRoles } from "@/contexts/auth-utils";
import { retryAfterHeaderOf } from "@/lib/api/throttle-retry";
import { isNoProfileAnswer } from "@/lib/auth/no-profile";
import {
  readSessionRoles,
  SessionRolesHttpError,
  type SessionRoles,
} from "@/lib/auth/session-roles";
import { boundedFetch } from "./bounded-fetch";
import type { FetchLike } from "./bff-session-http";

export type PrincipalDataResult =
  | { kind: "ok"; profile: Profile | null; roles: UserRole[]; grantSchools: string[] }
  | { kind: "denied" }
  /** 403 MFA_REQUIRED: the NestJS MFA ceremony (/auth/mfa) must run first. */
  | { kind: "mfa_required" }
  | { kind: "unavailable" };

const API_BASE = "/api/v1";

interface JsonAnswer {
  status: number;
  body: unknown;
  /** The tier-named Retry-After header (e.g. `Retry-After-short`), if any. */
  retryAfter: string | null;
}

async function getJson(fetcher: FetchLike, path: string): Promise<JsonAnswer> {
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
    return {
      status: response.status,
      body,
      retryAfter: retryAfterHeaderOf(response.headers),
    };
  } catch {
    return { status: 0, body: null, retryAfter: null };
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

function parseProfile(body: unknown, userId: string): Profile | null | "mismatch" {
  const raw = unwrap(body) as Profile | null;
  if (!raw || typeof raw !== "object") return null;
  // A profile for another identity is never rendered (cross-principal guard).
  if (raw.id !== userId) return "mismatch";
  return raw;
}

/**
 * Roles go through the ONE session-scoped shared read, so this provider adds
 * no second concurrent `/auth/roles` request. A refusal keeps its status (and
 * MFA code) so the caller still distinguishes denied / mfa_required.
 */
async function readRoles(fetcher: FetchLike): Promise<unknown> {
  const response = await getJson(fetcher, "/auth/roles");
  if (response.status === 401 || response.status === 403) {
    throw new SessionRolesHttpError(
      response.status,
      isMfaRequired(response.body) ? "MFA_REQUIRED" : null,
      response.retryAfter,
    );
  }
  if (response.status !== 200) {
    throw new SessionRolesHttpError(response.status, null, response.retryAfter);
  }
  return response.body;
}

function rolesOf(snapshot: SessionRoles): UserRole[] {
  return normalizeRoles(snapshot.roles.map((role) => ({ role })));
}

/** What a refused or unavailable roles read means for this provider. */
function refusalOf(error: unknown): PrincipalDataResult | null {
  if (!(error instanceof SessionRolesHttpError)) return null;
  if (error.code === "MFA_REQUIRED") return { kind: "mfa_required" };
  if (error.status === 401 || error.status === 403) return { kind: "denied" };
  return { kind: "unavailable" };
}

export async function loadPrincipalData(
  userId: string,
  unbounded: FetchLike = (input, init) => globalThis.fetch(input, init),
): Promise<PrincipalDataResult> {
  // Feature 42 FR-012: bounded (headers and body) like the session requests, so a hung read ends `unavailable` and
  // never holds the session-shared roles read in flight for ever (bounded-fetch.ts).
  const fetcher = boundedFetch(unbounded);
  const [profileRes, rolesResult] = await Promise.all([
    getJson(fetcher, "/users/me/profile"),
    readSessionRoles(() => readRoles(fetcher), { subject: userId }).then(
      (snapshot) => ({
        kind: "roles" as const,
        roles: rolesOf(snapshot),
        grantSchools: snapshot.grantSchools,
      }),
      (error: unknown) => ({ kind: "error" as const, error }),
    ),
  ]);
  // MFA in BFF mode runs only through the NestJS MFA ceremony (FR-001 /
  // FR-010, /auth/mfa page); never a provider MFA call. Matched by code.
  if (isMfaRequired(profileRes.body)) return { kind: "mfa_required" };
  if (profileRes.status === 401 || profileRes.status === 403) return { kind: "denied" };
  if (rolesResult.kind === "error") {
    return refusalOf(rolesResult.error) ?? { kind: "unavailable" };
  }
  let profile: Profile | null = null;
  if (profileRes.status === 200) {
    const parsed = parseProfile(profileRes.body, userId);
    if (parsed === "mismatch") return { kind: "denied" };
    profile = parsed;
  } else if (!isNoProfileAnswer(profileRes.status, profileRes.body)) {
    return { kind: "unavailable" };
  }
  return {
    kind: "ok",
    profile,
    roles: rolesResult.roles,
    grantSchools: rolesResult.grantSchools,
  };
}
