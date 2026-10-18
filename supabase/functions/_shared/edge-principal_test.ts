import {
  assert,
  assertEquals,
} from "https://deno.land/std@0.220.0/assert/mod.ts";
import {
  allSessionsRevokedToken,
  type EdgePrincipalDependencies,
  isSessionRevokedFromRows,
  validateEdgePrincipal,
} from "./edge-principal.ts";

const USER = "principal-user";
const TENANT = "principal-tenant";
const SESSION = "principal-session";
const ISSUED = 1_800_000_000;

function b64url(value: unknown): string {
  return btoa(JSON.stringify(value)).replace(/\+/g, "-").replace(/\//g, "_")
    .replace(/=+$/, "");
}

function token(): string {
  return `${b64url({ alg: "HS256" })}.${
    b64url({ sub: USER, session_id: SESSION, iat: ISSUED })
  }.verified`;
}

function dependencies(overrides: Partial<{
  authError: unknown;
  profile: { tenant_id?: string | null; status?: unknown } | null;
  profileError: unknown;
  tenant: { status?: unknown; is_active?: unknown } | null;
  tenantError: unknown;
  sessions:
    | Array<{
      session_token: string;
      is_active?: boolean | null;
      ended_at?: string | null;
    }>
    | null;
  sessionsError: unknown;
}> = {}): EdgePrincipalDependencies {
  return {
    token: token(),
    getUser: () =>
      Promise.resolve({
        data: { user: { id: USER, email: "principal@example.test" } },
        error: overrides.authError ?? null,
      }),
    fetchProfile: () =>
      Promise.resolve({
        data: overrides.profile === undefined
          ? { tenant_id: TENANT, status: "active" }
          : overrides.profile,
        error: overrides.profileError ?? null,
      }),
    fetchTenant: () =>
      Promise.resolve({
        data: overrides.tenant === undefined
          ? { status: "active", is_active: true }
          : overrides.tenant,
        error: overrides.tenantError ?? null,
      }),
    fetchSessions: () =>
      Promise.resolve({
        data: overrides.sessions === undefined ? [] : overrides.sessions,
        error: overrides.sessionsError ?? null,
      }),
  };
}

Deno.test("INV-SEC-012 preservation: a live active principal still succeeds", async () => {
  const result = await validateEdgePrincipal(dependencies({
    sessions: [{ session_token: SESSION, is_active: true, ended_at: null }],
  }));
  assert(result.ok);
  assertEquals(result.userId, USER);
  assertEquals(result.tenantId, TENANT);
  assertEquals(result.email, "principal@example.test");
});

Deno.test("INV-SEC-012 rejects every terminal account status", async () => {
  for (const status of ["locked", "suspended", "archived", "disabled"]) {
    const result = await validateEdgePrincipal(
      dependencies({ profile: { tenant_id: TENANT, status } }),
    );
    assertEquals(result.ok, false);
    assertEquals(!result.ok && result.status, 401, status);
  }
});

Deno.test("INV-SEC-012 rejects inactive and decommissioned tenants", async () => {
  for (
    const tenant of [
      { status: "active", is_active: false },
      { status: "decommissioned", is_active: true },
      { status: "suspended", is_active: true },
      null,
    ]
  ) {
    const result = await validateEdgePrincipal(dependencies({ tenant }));
    assertEquals(result.ok, false);
    assertEquals(!result.ok && result.status, 401);
  }
});

Deno.test("INV-SEC-012 rejects an exact revoked device and both logout cutoffs", async () => {
  const afterIssue = new Date((ISSUED + 30) * 1000).toISOString();
  for (
    const session_token of [
      SESSION,
      allSessionsRevokedToken(),
      allSessionsRevokedToken(TENANT),
    ]
  ) {
    const result = await validateEdgePrincipal(dependencies({
      sessions: [{ session_token, is_active: false, ended_at: afterIssue }],
    }));
    assertEquals(result.ok, false, session_token);
    assertEquals(!result.ok && result.status, 401);
  }
});

Deno.test("INV-SEC-012 preserves a new sign-in after an old logout cutoff", async () => {
  const result = await validateEdgePrincipal(dependencies({
    sessions: [{
      session_token: allSessionsRevokedToken(TENANT),
      is_active: false,
      ended_at: new Date((ISSUED - 30) * 1000).toISOString(),
    }],
  }));
  assert(result.ok);
});

Deno.test("INV-SEC-012 lifecycle read outages remain 503, not valid or 403", async () => {
  for (
    const deps of [
      dependencies({ profileError: { message: "timeout" } }),
      dependencies({ tenantError: { message: "timeout" } }),
      dependencies({ sessions: null, sessionsError: { message: "timeout" } }),
      dependencies({
        authError: { status: 503, name: "AuthRetryableFetchError" },
      }),
    ]
  ) {
    const result = await validateEdgePrincipal(deps);
    assertEquals(result.ok, false);
    assertEquals(!result.ok && result.status, 503);
  }

  for (
    const dependency of [
      "getUser",
      "fetchProfile",
      "fetchTenant",
      "fetchSessions",
    ] as const
  ) {
    const deps = dependencies();
    deps[dependency] = (() =>
      Promise.reject(new Error("network down"))) as never;
    const result = await validateEdgePrincipal(deps);
    assertEquals(result.ok, false);
    assertEquals(!result.ok && result.status, 503, dependency);
  }
});

Deno.test("session revocation remains no-opinion when a verified legacy token has no claims", () => {
  assertEquals(
    isSessionRevokedFromRows(
      [{
        session_token: SESSION,
        is_active: false,
        ended_at: new Date().toISOString(),
      }],
      { sessionId: null, issuedAtSeconds: null },
      TENANT,
    ),
    false,
  );
});

for (
  const functionName of [
    "bulk-create-users",
    "bulk-import-execute",
    "bulk-import-validate",
    "webauthn-register",
    "webauthn-verify",
    "generate-pdf-report",
    "create-stripe-payment-intent",
    "download-submissions",
  ]
) {
  Deno.test(`INV-SEC-012 wiring: ${functionName} uses the shared current principal`, async () => {
    const source = await Deno.readTextFile(
      new URL(`../${functionName}/index.ts`, import.meta.url),
    );
    const sharedPrincipal = source.includes("resolveCallerTenant") &&
      (source.includes("resolveCallerTenant(req)") ||
        source.includes("dependencies.resolveCaller(req)"));
    const strongerProvisioningPrincipal = [
      "bulk-create-users",
      "bulk-import-execute",
    ].includes(functionName) &&
      source.includes("resolveProvisioningPrincipal(req)");
    assert(
      sharedPrincipal || strongerProvisioningPrincipal,
      `${functionName} must not recreate a JWT/profile-only boundary`,
    );
  });
}
