// Regression test for the platform-admin role gate in get-platform-stripe-settings.
//
// The function runs under the service-role key (RLS bypassed), so the in-code
// role check is the ONLY authZ backstop. The pre-fix code gated on
// `profiles.role`, but the profiles table has NO `role` column (the canonical
// role source is the user_roles table). PostgREST returns error 42703 with
// data=null for the unknown column, so `profile` was always null and EVERY
// caller — including legitimate platform_admins — received 403. The endpoint
// (fetching the Stripe publishable key) was permanently non-functional.
//
// The fix resolves the caller's role from user_roles (count, fails closed),
// mirroring get-network-usage. These tests statically assert the corrected
// source so a regression that reintroduces the profiles.role gate is caught.
//
// Run: deno test --allow-read supabase/functions/_shared/platform-stripe-settings-authz_test.ts
import { assert } from "https://deno.land/std@0.220.0/assert/mod.ts";

const functionsDir = new URL("../", import.meta.url);

async function read(fn: string): Promise<string> {
  return await Deno.readTextFile(new URL(`${fn}/index.ts`, functionsDir));
}

Deno.test("get-platform-stripe-settings gates on user_roles, not the non-existent profiles.role", async () => {
  const src = await read("get-platform-stripe-settings");
  // The authZ probe must query the canonical user_roles table for the caller.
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
    /\.eq\(\s*['"]user_id['"]\s*,\s*user\.id\s*\)/.test(src),
    "must scope the user_roles probe to the authenticated user",
  );
});

Deno.test("get-platform-stripe-settings no longer reads the phantom profiles.role column", async () => {
  const src = await read("get-platform-stripe-settings");
  assert(
    !/\.from\(\s*['"]profiles['"]\s*\)[\s\S]*?\.select\(\s*['"][^'"]*\brole\b[^'"]*['"]\s*\)/
      .test(
        src,
      ),
    "must NOT select `role` from profiles (no such column — always 403)",
  );
  assert(
    !/profile\.role/.test(src),
    "must NOT branch on profile.role (the column does not exist)",
  );
});

Deno.test("get-platform-stripe-settings distinguishes denial from role-store outage", async () => {
  const src = await read("get-platform-stripe-settings");
  assert(
    /count:\s*isPlatformAdmin,\s*error:\s*roleError/.test(src) &&
      src.includes("platformAdminLookupDecision") &&
      src.includes('roleDecision === "unavailable"') &&
      src.includes('roleDecision === "denied"'),
    "must return service-unavailable for a role read failure and 403 only for proven denial",
  );
});

Deno.test("get-platform-stripe-settings never returns Stripe secrets to the client", async () => {
  const src = await read("get-platform-stripe-settings");
  // The response payload may expose the publishable key only — never secrets.
  const responseObject = src.slice(src.indexOf("const settings"));
  assert(
    !/secret_key|webhook_secret|STRIPE_SECRET_KEY\s*\)\s*\|\|/.test(
      responseObject.slice(0, responseObject.indexOf("return")),
    ),
    "settings payload must not include any Stripe secret value",
  );
});
