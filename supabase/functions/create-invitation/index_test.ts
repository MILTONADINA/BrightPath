// Regression tests for the create-invitation "every invite 400s" bug.
//
// ROOT CAUSE: index.ts resolved the inviter's privilege via
//   supabase.from("profiles").select("tenant_id, role").eq("id", user.id).single()
// but the `profiles` table has NO `role` column (the canonical role source is the
// `user_roles` table). PostgREST rejects the unknown column with error 42703 and
// returns data=null, so `inviterProfile` read as null and the function returned
// HTTP 400 "No tenant context" for EVERY caller — invitation creation was fully
// broken. The role gate was also fed `undefined`, failing closed regardless.
//
// THE FIX mirrors the canonical sibling create-bulk-invitations: select ONLY
// tenant_id from profiles (inspecting the PostgREST error -> 500), resolve the
// caller's role(s) from `user_roles` scoped to (user, tenant), and gate via
// canAnyRoleInvite (allows if ANY held role may grant the target; fails closed
// on a query error). Behavioral coverage of the gate itself lives in
// supabase/functions/_shared/invitation-authz_test.ts; the static assertions
// below lock in that this function WIRES the fix — every one fails against the
// pre-fix source.
//
// Run: deno test --allow-read supabase/functions/create-invitation/index_test.ts
import {
  assert,
  assertFalse,
} from "https://deno.land/std@0.220.0/assert/mod.ts";

const SRC_URL = new URL("./index.ts", import.meta.url);
const src = await Deno.readTextFile(SRC_URL);
const retired = src.includes("retiredEdgeResponse");

Deno.test("create-invitation: never selects the non-existent profiles.role column", () => {
  // The pre-fix `.select("tenant_id, role")` is the 42703-error source that made
  // every request 400. It (and any other profiles role select) must be gone.
  assertFalse(
    src.includes('"tenant_id, role"'),
    "profiles must not be queried for a `role` column (it does not exist)",
  );
  assertFalse(
    /\.from\("profiles"\)[\s\S]{0,80}role/.test(src),
    "the profiles read must not reference `role`",
  );
});

Deno.test("create-invitation: selects ONLY tenant_id from profiles and inspects the error", () => {
  if (retired) {
    assertFalse(src.includes("createClient"));
    return;
  }
  assert(
    src.includes('.from("profiles")') && src.includes('.select("tenant_id")'),
    "profiles must be read for tenant_id only",
  );
  // A genuine query failure must surface as 500, not a misleading 400.
  assert(
    src.includes("profileError"),
    "the profiles query error must be captured and handled",
  );
});

Deno.test("create-invitation: resolves caller roles from user_roles scoped to (user, tenant)", () => {
  if (retired) {
    assertFalse(src.includes("createClient"));
    return;
  }
  assert(
    src.includes('.from("user_roles")') &&
      src.includes('.eq("user_id", user.id)') &&
      src.includes('.eq("tenant_id", targetTenantId)'),
    "the inviter's roles must come from user_roles scoped to the user and tenant",
  );
});

Deno.test("create-invitation: gates via canAnyRoleInvite, fails closed on a roles-query error", () => {
  if (retired) {
    assertFalse(src.includes("createClient"));
    return;
  }
  assert(
    src.includes('from "../_shared/invitation-authz.ts"') &&
      src.includes("canAnyRoleInvite(callerRoles, role, !!rolesError)"),
    "the role gate must use canAnyRoleInvite with the user_roles rows and the error flag",
  );
  // The pre-fix gate fed the (now removed) profiles role into canInviteRole.
  assertFalse(
    src.includes("canInviteRole(inviterProfile?.role"),
    "the pre-fix canInviteRole(inviterProfile?.role, …) gate must be gone",
  );
});
