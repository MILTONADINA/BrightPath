// Regression test for the platform-admin role gate shared by the provider
// connection-test edge functions (test-stripe/mpesa/sms/email/whatsapp).
//
// These functions run under the service-role key (RLS bypassed), so the in-code
// role check in isPlatformAdmin() is the ONLY authZ backstop. The pre-fix code
// gated on `profiles.role`, but the profiles table has NO `role` column (the
// canonical role source is the user_roles table). PostgREST returns error 42703
// with data=null for the unknown column, so the profile was always null and
// isPlatformAdmin() was permanently false — real platform_admins got 403 from
// test-email/stripe/whatsapp and the mpesa/sms platform-credential path was dead.
//
// The fix resolves the caller's role from user_roles (count, fails closed),
// mirroring get-platform-stripe-settings. These tests statically assert the
// corrected source so a regression that reintroduces the profiles.role gate is
// caught.
//
// Run: deno test --allow-read supabase/functions/_shared/test-connection-auth_test.ts
import {
  assert,
  assertEquals,
  assertRejects,
} from "https://deno.land/std@0.220.0/assert/mod.ts";
import {
  connectionTestFailureStatus,
  isPlatformAdmin,
  PlatformRoleLookupUnavailableError,
} from "./test-connection-auth.ts";

const authFile = new URL("./test-connection-auth.ts", import.meta.url);

async function readAuth(): Promise<string> {
  return await Deno.readTextFile(authFile);
}

Deno.test("isPlatformAdmin gates on user_roles, not the non-existent profiles.role", async () => {
  const src = await readAuth();
  assert(
    /\.from\(\s*['"]user_roles['"]\s*\)/.test(src),
    "must resolve the caller's role from the user_roles table",
  );
  assert(
    /\.in\(\s*['"]role['"]/.test(src) &&
      src.includes("PLATFORM_ADMIN_ROLE_VALUES"),
    "must filter user_roles through the canonical platform role aliases",
  );
  assert(
    /\.eq\(\s*['"]user_id['"]\s*,\s*userId\s*\)/.test(src),
    "must scope the user_roles probe to the authenticated user",
  );
});

Deno.test("isPlatformAdmin no longer reads the phantom profiles.role column", async () => {
  const src = await readAuth();
  assert(
    !/\.from\(\s*['"]profiles['"]\s*\)[\s\S]*?\.select\(\s*['"][^'"]*\brole\b[^'"]*['"]\s*\)/
      .test(src),
    "must NOT select `role` from profiles (no such column — always false)",
  );
  assert(
    !/profile\.role/.test(src),
    "must NOT branch on profile.role (the column does not exist)",
  );
});

Deno.test("INV-SEC-039: isPlatformAdmin distinguishes a failed count from an honest zero", async () => {
  const src = await readAuth();
  assert(
    /count:\s*['"]?exact['"]?/.test(src) &&
      src.includes("if (error || count === null)") &&
      src.includes("return count > 0"),
    "zero means no role, while an error/null count must surface as unavailable",
  );

  const query = {
    select() {
      return query;
    },
    eq() {
      return query;
    },
    is() {
      return query;
    },
    in() {
      return Promise.resolve({ count: null, error: { message: "down" } });
    },
  };
  const client = { from: () => query };
  await assertRejects(
    () => isPlatformAdmin(client as never, "user-1"),
    Error,
    "Platform role lookup unavailable",
  );
});

Deno.test("INV-SEC-039: isPlatformAdmin queries every canonical platform-admin alias", async () => {
  let queriedRoles: unknown[] = [];
  const nullColumns: string[] = [];
  const query = {
    select() {
      return query;
    },
    eq() {
      return query;
    },
    is(column: string, value: unknown) {
      assertEquals(value, null);
      nullColumns.push(column);
      return query;
    },
    in(_column: string, roles: unknown[]) {
      queriedRoles = roles;
      return Promise.resolve({ count: 1, error: null });
    },
  };

  assertEquals(
    await isPlatformAdmin({ from: () => query } as never, "user-1"),
    true,
  );
  assertEquals(queriedRoles, ["platform_admin", "super_admin"]);
  // user_roles has no school_id column (renamed to organization_id by
  // migration 20260504000001); asking for it errors the whole query.
  assertEquals(nullColumns, ["tenant_id", "organization_id"]);
});

Deno.test("verifyUser rejects the anon/publishable key explicitly", async () => {
  const src = await readAuth();
  // The public anon key is a structurally valid JWT that identifies no user;
  // it must be rejected via constant-time compare before getUser is trusted.
  assert(
    /timingSafeEqual\(\s*token\s*,\s*anonKey\s*\)/.test(src),
    "must constant-time compare the token against the anon key and reject it",
  );
});

Deno.test("connectionTestFailureStatus: a role-lookup outage is 503, any other error 500", () => {
  assertEquals(
    connectionTestFailureStatus(new PlatformRoleLookupUnavailableError()),
    503,
  );
  assertEquals(connectionTestFailureStatus(new Error("boom")), 500);
  assertEquals(connectionTestFailureStatus("boom"), 500);
});

Deno.test("sms connection test answers a role-lookup outage with the shared status", async () => {
  // WhatsApp's outage status is asserted behaviourally in
  // test-whatsapp-connection/handler_test.ts (503, no probe).
  for (const fn of ["test-sms-connection"]) {
    const src = await Deno.readTextFile(
      new URL(`../${fn}/index.ts`, import.meta.url),
    );
    // INV-SEC-042: the outage status comes from the shared grammar (a 503 via
    // platformRoleOutageResponse) before the generic catch-all 500 is built.
    const outageAt = src.indexOf("platformRoleOutageResponse(error, req)");
    assert(outageAt >= 0, `${fn} does not route a role-lookup outage`);
    assert(
      outageAt < src.indexOf("connectionTestJson(req, 500"),
      `${fn} answers 500 before routing a role-lookup outage`,
    );
    assert(!src.includes("status: 500"), `${fn} hardcodes 500`);
  }
});
