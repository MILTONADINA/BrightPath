// Regression test for R6-12 / R6-13 / R6-27 (+ siblings): report edge functions
// MUST validate the caller's JWT and derive the tenant from the authenticated
// identity — never trust a body-supplied id. The shared control point is
// `resolveCallerTenant`. These cases assert it FAILS CLOSED:
//   - missing Authorization header        -> 401
//   - invalid/expired JWT (getUser fails) -> 401
//   - authenticated user with no tenant   -> 403
//   - valid user with a tenant            -> { userId, tenantId }
//
// Before the fix the functions only checked header PRESENCE (or called
// supabase.auth.getUser but never scoped queries by the caller's tenant), so a
// tenant-A user could read tenant-B students/grades/payments by enumerating a
// body id. These tests would not even compile against the pre-fix code, which
// never imported resolveCallerTenant.
//
// Run: deno test --allow-env supabase/functions/_shared/resolve-caller-tenant_test.ts
import {
  assert,
  assertEquals,
} from "https://deno.land/std@0.220.0/assert/mod.ts";
import { resolveCallerTenant } from "./supabase-client.ts";

// ---------------------------------------------------------------------------
// fetch stub: the supabase-js client makes HTTP calls under the hood.
//   - GET  /auth/v1/user      -> getUser()   (returns 200 user or 401)
//   - GET  /rest/v1/profiles  -> tenant lookup (returns the profile row)
// We drive those responses per-scenario to exercise every branch of the gate.
// ---------------------------------------------------------------------------

type Scenario = {
  /** null => getUser() returns no user (invalid/expired token). */
  user: { id: string } | null;
  /** the profile row returned for the user, or [] when there is no tenant. */
  profile: { tenant_id: string | null; status?: string | null } | null;
  profileHttpStatus?: number;
};

const realFetch = globalThis.fetch;

function installFetchStub(s: Scenario) {
  globalThis.fetch = ((input: Request | URL | string) => {
    const url = typeof input === "string"
      ? input
      : input instanceof URL
      ? input.toString()
      : input.url;

    // auth.getUser()
    if (url.includes("/auth/v1/user")) {
      if (!s.user) {
        return Promise.resolve(
          new Response(JSON.stringify({ msg: "invalid token" }), {
            status: 401,
          }),
        );
      }
      return Promise.resolve(
        new Response(JSON.stringify({ id: s.user.id, aud: "authenticated" }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        }),
      );
    }

    // profiles tenant lookup (PostgREST). maybeSingle() reads an array body.
    if (url.includes("/rest/v1/profiles")) {
      const rows = s.profile ? [s.profile] : [];
      return Promise.resolve(
        new Response(JSON.stringify(rows), {
          status: s.profileHttpStatus ?? 200,
          headers: { "Content-Type": "application/json" },
        }),
      );
    }

    return Promise.resolve(new Response("{}", { status: 200 }));
  }) as typeof fetch;
}

function restoreFetch() {
  globalThis.fetch = realFetch;
}

function setEnv() {
  Deno.env.set("SUPABASE_URL", "https://stub.supabase.co");
  Deno.env.set("SUPABASE_ANON_KEY", "anon-stub-key");
  Deno.env.set("SUPABASE_SERVICE_ROLE_KEY", "service-stub-key");
}

const reqWith = (auth?: string) =>
  new Request("https://fn.local/report", {
    method: "POST",
    headers: auth ? { Authorization: auth } : {},
    body: JSON.stringify({ class_section_id: "victim-section" }),
  });

Deno.test("R6: missing Authorization header is rejected 401 (header presence is not auth)", async () => {
  setEnv();
  installFetchStub({ user: { id: "u1" }, profile: { tenant_id: "t1" } });
  try {
    const res = await resolveCallerTenant(reqWith(undefined));
    assert("error" in res, "expected a short-circuit error");
    assertEquals((res as { status: number }).status, 401);
  } finally {
    restoreFetch();
  }
});

Deno.test("R6: an invalid/expired JWT is rejected 401 (was: any non-empty header passed)", async () => {
  setEnv();
  installFetchStub({ user: null, profile: null });
  try {
    const res = await resolveCallerTenant(reqWith("Bearer garbage-or-expired"));
    assert("error" in res);
    assertEquals((res as { status: number }).status, 401);
  } finally {
    restoreFetch();
  }
});

Deno.test("R6: an authenticated user with no tenant is rejected 403 (no tenant context)", async () => {
  setEnv();
  installFetchStub({ user: { id: "u2" }, profile: { tenant_id: null } });
  try {
    const res = await resolveCallerTenant(reqWith("Bearer valid"));
    assert("error" in res);
    assertEquals((res as { status: number }).status, 403);
  } finally {
    restoreFetch();
  }
});

Deno.test("R6: a valid user resolves the tenant FROM THE IDENTITY (never the body)", async () => {
  setEnv();
  // The request body names 'victim-section' (a cross-tenant id). The gate must
  // ignore the body entirely and return the caller's OWN tenant from the profile.
  installFetchStub({
    user: { id: "u3" },
    profile: { tenant_id: "caller-tenant" },
  });
  try {
    const res = await resolveCallerTenant(reqWith("Bearer valid"));
    assert(!("error" in res), "expected success");
    assertEquals((res as { userId: string; tenantId: string }).userId, "u3");
    assertEquals(
      (res as { userId: string; tenantId: string }).tenantId,
      "caller-tenant",
    );
  } finally {
    restoreFetch();
  }
});

Deno.test("a still-valid JWT cannot authorize a disabled profile", async () => {
  setEnv();
  for (const status of ["suspended", "archived", "disabled"]) {
    installFetchStub({
      user: { id: "revoked-user" },
      profile: { tenant_id: "tenant-1", status },
    });
    try {
      const res = await resolveCallerTenant(reqWith("Bearer still-valid"));
      assert("error" in res);
      assertEquals((res as { status: number }).status, 401);
    } finally {
      restoreFetch();
    }
  }
});

Deno.test("profile lookup outage is a retryable 503, not a revoked-session 401", async () => {
  setEnv();
  installFetchStub({
    user: { id: "active-user" },
    profile: null,
    profileHttpStatus: 503,
  });
  try {
    const res = await resolveCallerTenant(reqWith("Bearer valid"));
    assert("error" in res);
    assertEquals((res as { status: number }).status, 503);
  } finally {
    restoreFetch();
  }
});
