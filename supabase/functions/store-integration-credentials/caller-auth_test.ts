// Regression + preservation tests for F1236 / F1194: the integration-credential
// edge pair must reject locked, de-provisioned and signed-out sessions BEFORE
// evaluating roles, and must report lookup outages as outages.
//
// Pre-fix, both index.ts files did exactly this and nothing more:
//     const { data: { user } } = await supabase.auth.getUser(token);
//     .from("profiles").select("tenant_id").eq("id", user.id).single()
//     .from("user_roles").select("role")... -> isAdmin
// so every case below marked REGRESSION returned "authorized" (or a misleading
// 403/500) against the pre-fix code.
//
// Run:
//   deno test --no-lock --no-check --allow-all \
//     supabase/functions/store-integration-credentials/caller-auth_test.ts
import {
  assert,
  assertEquals,
  assertFalse,
} from "https://deno.land/std@0.220.0/assert/mod.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

import {
  ALL_SESSIONS_REVOKED_TOKEN,
  authorizeCredentialCaller,
  decodeJwtClaims,
  hasTenantWideCredentialRole,
} from "./caller-auth.ts";

// ---------------------------------------------------------------------------
// Fixtures. Values are tagged so a wrong-source value cannot pass by accident.
// ---------------------------------------------------------------------------
const CALLER_ID = "caller-user-F1236";
const CALLER_TENANT = "tenant-of-caller-F1236";
const SESSION_ID = "session-F1236-abc";

type Scenario = {
  user?: { id: string } | null;
  profile?: Record<string, unknown> | null;
  profileHttpStatus?: number;
  securitySettings?: Record<string, unknown> | null;
  sessions?: Record<string, unknown>[];
  sessionsHttpStatus?: number;
  roles?: { role: string; organization_id?: string | null }[];
  rolesHttpStatus?: number;
};

const realFetch = globalThis.fetch;
/** Every PostgREST/auth URL the client requested, for scoping assertions. */
let requestedUrls: string[] = [];

function installFetchStub(s: Scenario) {
  requestedUrls = [];
  globalThis.fetch = ((input: Request | URL | string) => {
    const url = typeof input === "string"
      ? input
      : input instanceof URL
      ? input.toString()
      : input.url;
    requestedUrls.push(url);

    const rows = (body: unknown, status = 200) =>
      Promise.resolve(
        new Response(JSON.stringify(body), {
          status,
          headers: { "Content-Type": "application/json" },
        }),
      );

    if (url.includes("/auth/v1/user")) {
      if (s.user === null) {
        return rows({ msg: "invalid token" }, 401);
      }
      return rows({
        id: (s.user ?? { id: CALLER_ID }).id,
        aud: "authenticated",
      });
    }
    if (url.includes("/rest/v1/profiles")) {
      return rows(s.profile ? [s.profile] : [], s.profileHttpStatus ?? 200);
    }
    if (url.includes("/rest/v1/tenant_security_settings")) {
      return rows(s.securitySettings ? [s.securitySettings] : []);
    }
    if (url.includes("/rest/v1/user_sessions")) {
      return rows(s.sessions ?? [], s.sessionsHttpStatus ?? 200);
    }
    if (url.includes("/rest/v1/user_roles")) {
      return rows(s.roles ?? [], s.rolesHttpStatus ?? 200);
    }
    return rows({});
  }) as typeof fetch;
}

function restoreFetch() {
  globalThis.fetch = realFetch;
}

function client() {
  return createClient("https://stub.supabase.co", "service-stub-key");
}

/** Build an unsigned token carrying the claims the fix reads. */
function tokenWith(claims: Record<string, unknown>): string {
  const enc = (o: unknown) =>
    btoa(JSON.stringify(o)).replace(/\+/g, "-").replace(/\//g, "_").replace(
      /=+$/,
      "",
    );
  return `${enc({ alg: "HS256", typ: "JWT" })}.${enc(claims)}.stub-signature`;
}

const ISSUED_AT_SECONDS = 1_800_000_000;
const ADMIN_TOKEN = tokenWith({
  sub: CALLER_ID,
  session_id: SESSION_ID,
  iat: ISSUED_AT_SECONDS,
});
const ADMIN_ROLES = [{ role: "school_admin" }];

Deno.test("REGRESSION: tenant credentials require a tenant-wide role row", () => {
  assertFalse(
    hasTenantWideCredentialRole([
      { role: "school_admin", organization_id: "school-a" },
    ]),
  );
  assert(
    hasTenantWideCredentialRole([
      { role: "owner", organization_id: null },
    ]),
  );
  assertFalse(
    hasTenantWideCredentialRole([
      { role: "school_admin", organization_id: "school-a" },
      { role: "teacher", organization_id: null },
    ]),
  );
});

async function authorize(s: Scenario, token = ADMIN_TOKEN, now?: Date) {
  installFetchStub(s);
  try {
    return await authorizeCredentialCaller(client(), `Bearer ${token}`, {
      now,
    });
  } finally {
    restoreFetch();
  }
}

// ---------------------------------------------------------------------------
// PRESERVATION — the legitimate admin path still works
// ---------------------------------------------------------------------------

Deno.test("PRESERVATION: an active admin is authorized and gets its OWN tenant", async () => {
  const res = await authorize({
    profile: { tenant_id: CALLER_TENANT, status: "active", updated_at: null },
    sessions: [],
    roles: ADMIN_ROLES,
  });
  assert(res.ok, `expected authorization, got ${JSON.stringify(res)}`);
  assertEquals(res.tenantId, CALLER_TENANT);
  assertEquals(res.userId, CALLER_ID);

  // Non-vacuous scoping proof: the session lookup was scoped to this user and
  // did ask about the logout-all sentinel.
  assert(requestedUrls.length > 0, "no requests were made — stub is broken");
  const sessionUrl = requestedUrls.find((u) => u.includes("/user_sessions"));
  assert(sessionUrl, "the session-revocation lookup never happened");
  assert(
    sessionUrl.includes(`user_id=eq.${CALLER_ID}`),
    `session lookup not scoped to the caller: ${sessionUrl}`,
  );
  assert(
    decodeURIComponent(sessionUrl).includes(ALL_SESSIONS_REVOKED_TOKEN),
    `session lookup ignored the logout-all cutoff: ${sessionUrl}`,
  );
});

Deno.test("PRESERVATION: a 'pending' profile is NOT treated as de-provisioned", async () => {
  const res = await authorize({
    profile: { tenant_id: CALLER_TENANT, status: "pending", updated_at: null },
    sessions: [],
    roles: ADMIN_ROLES,
  });
  assert(res.ok, "a pending (not disabled) admin must still be authorized");
  assertEquals(res.tenantId, CALLER_TENANT);
});

Deno.test("PRESERVATION: a lock older than the tenant's window auto-unlocks", async () => {
  const now = new Date("2026-08-15T12:00:00.000Z");
  const res = await authorize(
    {
      profile: {
        tenant_id: CALLER_TENANT,
        status: "locked",
        // Locked 40 minutes ago; the tenant configured a 15-minute lockout.
        updated_at: new Date(now.getTime() - 40 * 60_000).toISOString(),
      },
      securitySettings: { lockout_duration_minutes: 15 },
      sessions: [],
      roles: ADMIN_ROLES,
    },
    ADMIN_TOKEN,
    now,
  );
  assert(
    res.ok,
    `an expired lock must auto-unlock like SupabaseStrategy does, got ${
      JSON.stringify(res)
    }`,
  );
  assertEquals(res.tenantId, CALLER_TENANT);
});

Deno.test("PRESERVATION: a token minted AFTER sign-out-everywhere is still valid", async () => {
  const res = await authorize({
    profile: { tenant_id: CALLER_TENANT, status: "active", updated_at: null },
    sessions: [
      {
        session_token: ALL_SESSIONS_REVOKED_TOKEN,
        is_active: false,
        // Cutoff is one hour BEFORE this token was issued -> fresh sign-in.
        ended_at: new Date((ISSUED_AT_SECONDS - 3600) * 1000).toISOString(),
      },
    ],
    roles: ADMIN_ROLES,
  });
  assert(res.ok, "re-authentication after logout-all must not be trapped");
});

Deno.test("PRESERVATION: a non-admin tenant member is still a plain 403", async () => {
  const res = await authorize({
    profile: { tenant_id: CALLER_TENANT, status: "active", updated_at: null },
    sessions: [],
    roles: [{ role: "teacher" }],
  });
  assertFalse(res.ok);
  assertEquals((res as { status: number }).status, 403);
  assertEquals((res as { error: string }).error, "Forbidden");
});

// ---------------------------------------------------------------------------
// REGRESSION — every case the pre-fix gate admitted
// ---------------------------------------------------------------------------

Deno.test("REGRESSION F1236: a locked account cannot write integration credentials", async () => {
  const now = new Date("2026-08-15T12:00:00.000Z");
  const res = await authorize(
    {
      profile: {
        tenant_id: CALLER_TENANT,
        status: "locked",
        updated_at: new Date(now.getTime() - 60_000).toISOString(),
      },
      securitySettings: { lockout_duration_minutes: 30 },
      sessions: [],
      roles: ADMIN_ROLES,
    },
    ADMIN_TOKEN,
    now,
  );
  assertFalse(res.ok, "a locked admin was authorized");
  assertEquals((res as { status: number }).status, 401);
  // The role lookup must not even be reached for a blocked account.
  assertFalse(
    requestedUrls.some((u) => u.includes("/user_roles")),
    "roles were evaluated for a locked account",
  );
});

Deno.test("REGRESSION F1194: suspended / archived / disabled profiles are rejected", async () => {
  for (const status of ["suspended", "archived", "disabled"]) {
    const res = await authorize({
      profile: { tenant_id: CALLER_TENANT, status, updated_at: null },
      sessions: [],
      roles: ADMIN_ROLES,
    });
    assertFalse(res.ok, `status=${status} was authorized`);
    assertEquals((res as { status: number }).status, 401);
  }
});

Deno.test("REGRESSION F1236: sign-out-everywhere blocks an older still-valid token", async () => {
  const res = await authorize({
    profile: { tenant_id: CALLER_TENANT, status: "active", updated_at: null },
    sessions: [
      {
        session_token: ALL_SESSIONS_REVOKED_TOKEN,
        is_active: false,
        // Cutoff one hour AFTER this token was issued.
        ended_at: new Date((ISSUED_AT_SECONDS + 3600) * 1000).toISOString(),
      },
    ],
    roles: ADMIN_ROLES,
  });
  assertFalse(res.ok, "a signed-out session was authorized");
  assertEquals((res as { status: number }).status, 401);
});

Deno.test("REGRESSION F1236: a per-tenant logout-all cutoff also revokes", async () => {
  const res = await authorize({
    profile: { tenant_id: CALLER_TENANT, status: "active", updated_at: null },
    sessions: [
      {
        session_token: `${ALL_SESSIONS_REVOKED_TOKEN}:${CALLER_TENANT}`,
        is_active: false,
        ended_at: new Date((ISSUED_AT_SECONDS + 60) * 1000).toISOString(),
      },
    ],
    roles: ADMIN_ROLES,
  });
  assertFalse(res.ok);
  assertEquals((res as { status: number }).status, 401);
});

Deno.test("REGRESSION F1236: an individually revoked device session is rejected", async () => {
  const res = await authorize({
    profile: { tenant_id: CALLER_TENANT, status: "active", updated_at: null },
    sessions: [
      { session_token: SESSION_ID, is_active: false, ended_at: null },
    ],
    roles: ADMIN_ROLES,
  });
  assertFalse(res.ok, "a revoked device session was authorized");
  assertEquals((res as { status: number }).status, 401);
});

Deno.test("an invalid/expired token is 401, not a 500", async () => {
  const res = await authorize({ user: null });
  assertFalse(res.ok);
  assertEquals((res as { status: number }).status, 401);
});

// ---------------------------------------------------------------------------
// Outages must never read as a legitimate value or a permission verdict
// ---------------------------------------------------------------------------

Deno.test("a profile-lookup outage is a retryable 503, not an inactive account", async () => {
  const res = await authorize({ profile: null, profileHttpStatus: 503 });
  assertFalse(res.ok);
  assertEquals((res as { status: number }).status, 503);
});

Deno.test("a session-lookup outage is 503, never 'not revoked'", async () => {
  const res = await authorize({
    profile: { tenant_id: CALLER_TENANT, status: "active", updated_at: null },
    sessionsHttpStatus: 503,
    roles: ADMIN_ROLES,
  });
  assertFalse(res.ok, "a failed revocation lookup was treated as 'active'");
  assertEquals((res as { status: number }).status, 503);
});

Deno.test("a roles-lookup outage is 503, not a Forbidden verdict", async () => {
  const res = await authorize({
    profile: { tenant_id: CALLER_TENANT, status: "active", updated_at: null },
    sessions: [],
    rolesHttpStatus: 503,
  });
  assertFalse(res.ok);
  assertEquals((res as { status: number }).status, 503);
  assertEquals(
    (res as { error: string }).error,
    "Unable to verify permissions",
  );
});

Deno.test("a profile with no tenant is 403", async () => {
  const res = await authorize({
    profile: { tenant_id: null, status: "active", updated_at: null },
    roles: ADMIN_ROLES,
  });
  assertFalse(res.ok);
  assertEquals((res as { status: number }).status, 403);
});

Deno.test("decodeJwtClaims reads session_id/iat and never throws on garbage", () => {
  const claims = decodeJwtClaims(ADMIN_TOKEN);
  assertEquals(claims.session_id, SESSION_ID);
  assertEquals(claims.iat, ISSUED_AT_SECONDS);
  assertEquals(decodeJwtClaims("not-a-jwt"), {});
  assertEquals(decodeJwtClaims("a.b.c"), {});
});

// ---------------------------------------------------------------------------
// WIRING — the gate is actually the one both entrypoints use
// ---------------------------------------------------------------------------

const FUNCTIONS_DIR = new URL("../", import.meta.url);

async function source(fn: string): Promise<string> {
  return await Deno.readTextFile(new URL(`${fn}/index.ts`, FUNCTIONS_DIR));
}

for (
  const fn of ["store-integration-credentials", "get-integration-credentials"]
) {
  Deno.test(`WIRING: ${fn} authorizes through authorizeCredentialCaller`, async () => {
    const src = await source(fn);
    assert(
      /authorizeCredentialCaller\(\s*supabase,\s*authHeader/.test(src),
      `${fn} must gate on authorizeCredentialCaller(supabase, authHeader)`,
    );
    // The pre-fix inline gate must be gone: a bare getUser + tenant_id-only
    // profile select is precisely what skipped status and session revocation.
    assertFalse(
      /supabase\.auth\.getUser\(/.test(src),
      `${fn} must not re-implement identity checks inline`,
    );
    assertFalse(
      /\.select\("tenant_id"\)/.test(src),
      `${fn} must not select tenant_id without status`,
    );
  });
}
