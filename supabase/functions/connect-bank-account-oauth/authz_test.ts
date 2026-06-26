// Regression test for the connect-bank-account-oauth role-gate
// (R-edge dead-ui/HIGH): before the fix the runtime resolved finance privilege
// via profiles.select('role'), but `profiles` has NO `role` column — PostgREST
// returned error 42703 + data=null, so callerProfile was always null, the gate
// always fired, and EVERY caller (including legitimate finance admins) got a 403.
// The whole "Connect Bank Account" feature was dead. The fix reads roles from
// `user_roles` and gates via hasBankConnectPrivilege, which fails closed on
// query error / no roles.
//
// Run: deno test supabase/functions/connect-bank-account-oauth/authz_test.ts
import {
  assert,
  assertEquals,
} from "https://deno.land/std@0.220.0/assert/mod.ts";
import { FINANCE_ADMIN_ROLES, hasBankConnectPrivilege } from "./authz.ts";

Deno.test("finance/admin-tier roles from user_roles are allowed", () => {
  for (const role of FINANCE_ADMIN_ROLES) {
    assert(
      hasBankConnectPrivilege([{ role }], false),
      `${role} should be allowed`,
    );
  }
});

Deno.test("a caller holding multiple roles is allowed if ANY is finance/admin", () => {
  assert(
    hasBankConnectPrivilege([{ role: "teacher" }, { role: "bursar" }], false),
    "bursar among roles should grant access",
  );
});

Deno.test("non-finance / unknown roles are DENIED", () => {
  for (
    const role of [
      "student",
      "parent",
      "nurse",
      "librarian",
      "teacher",
      "security",
      "exam_officer",
      "not_a_role",
      "",
    ]
  ) {
    assertEquals(
      hasBankConnectPrivilege([{ role }], false),
      false,
      `${role} must be denied`,
    );
  }
});

Deno.test("fail-closed: no roles in tenant -> denied", () => {
  assertEquals(hasBankConnectPrivilege([], false), false);
  assertEquals(hasBankConnectPrivilege(null, false), false);
  assertEquals(hasBankConnectPrivilege(undefined, false), false);
  assertEquals(hasBankConnectPrivilege([{ role: null }], false), false);
});

Deno.test("fail-closed: user_roles query errored -> denied even for admin", () => {
  // The old bug masqueraded as this: a DB error must NEVER fall through to allow,
  // and (the inverse of the old bug) a valid finance admin must NOT be silently
  // blocked unless the query genuinely errored.
  assertEquals(hasBankConnectPrivilege([{ role: "admin" }], true), false);
});
