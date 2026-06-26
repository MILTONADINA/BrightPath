// Regression test for the get-attendance-report role-gate (R-edge dead-ui/HIGH):
// before the fix the runtime resolved privilege via profiles.select('role'), but
// `profiles` has NO `role` column — PostgREST returned error 42703 + data=null,
// so isReportPrivileged(undefined) was always false and EVERY caller (including
// legitimate admins/principals) got a 403. The whole attendance-report feature
// was dead. The fix reads roles from `user_roles` and gates via
// hasAttendanceReportPrivilege, which fails closed on query error / no roles.
//
// Run: deno test supabase/functions/get-attendance-report/authz_test.ts
import {
  assert,
  assertEquals,
} from "https://deno.land/std@0.220.0/assert/mod.ts";
import { hasAttendanceReportPrivilege } from "./authz.ts";

Deno.test("management-tier roles from user_roles are allowed", () => {
  for (const role of [
    "admin",
    "school_admin",
    "principal",
    "finance",
    "bursar",
    "exam_officer",
    "owner",
  ]) {
    assert(
      hasAttendanceReportPrivilege([{ role }], false),
      `${role} should be allowed`,
    );
  }
});

Deno.test("a caller holding multiple roles is allowed if ANY is privileged", () => {
  assert(
    hasAttendanceReportPrivilege([{ role: "parent" }, { role: "principal" }], false),
    "principal among roles should grant access",
  );
});

Deno.test("end users / weak support / unknown roles are DENIED", () => {
  for (const role of ["student", "parent", "nurse", "librarian", "teacher", "security", "not_a_role", ""]) {
    assertEquals(
      hasAttendanceReportPrivilege([{ role }], false),
      false,
      `${role} must be denied`,
    );
  }
});

Deno.test("fail-closed: no roles in tenant -> denied", () => {
  assertEquals(hasAttendanceReportPrivilege([], false), false);
  assertEquals(hasAttendanceReportPrivilege(null, false), false);
  assertEquals(hasAttendanceReportPrivilege(undefined, false), false);
});

Deno.test("fail-closed: user_roles query errored -> denied even for admin", () => {
  // The old bug masqueraded as this: a DB error must NEVER fall through to allow,
  // and (the inverse of the old bug) a valid admin must NOT be silently blocked
  // unless the query genuinely errored.
  assertEquals(hasAttendanceReportPrivilege([{ role: "admin" }], true), false);
});
