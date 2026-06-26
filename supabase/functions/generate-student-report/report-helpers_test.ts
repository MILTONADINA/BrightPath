// Regression test for the dead generate-student-report read path (R-edge):
//   1. The embedded select previously asked for profiles.first_name/last_name —
//      columns that DON'T EXIST on `profiles` (only full_name). PostgREST 42703
//      → studentError truthy → every request 404'd. The name now comes from the
//      students row (first_name/last_name), so buildStudentName must produce a
//      real name from those columns.
//   2. callerRole was read from a non-existent `profiles.role` column → always
//      null → the privileged-staff authZ branch was dead. selectCallerRole now
//      resolves the caller's most-privileged role from user_roles rows.
//
// Run: deno test supabase/functions/generate-student-report/report-helpers_test.ts
import {
  assert,
  assertEquals,
} from "https://deno.land/std@0.220.0/assert/mod.ts";
import { isReportPrivileged } from "../generate-pdf-report/report-projection.ts";
import { buildStudentName, selectCallerRole } from "./report-helpers.ts";

Deno.test("buildStudentName: builds from the students row first_name/last_name", () => {
  assertEquals(
    buildStudentName({ first_name: "Ada", last_name: "Obi" }),
    "Ada Obi",
  );
});

Deno.test("buildStudentName: falls back to profile.full_name when student names are blank", () => {
  assertEquals(
    buildStudentName({
      first_name: "",
      last_name: null,
      profile: { full_name: "Ada Obi" },
    }),
    "Ada Obi",
  );
});

Deno.test("buildStudentName: never references first_name/last_name on profile", () => {
  // Returns "" rather than throwing / leaking, proving the name does NOT come
  // from the non-existent profiles.first_name/last_name columns.
  assertEquals(buildStudentName({ profile: { full_name: null } }), "");
  assertEquals(buildStudentName({}), "");
});

Deno.test("selectCallerRole: picks the most-privileged user_roles row", () => {
  const role = selectCallerRole([{ role: "teacher" }, { role: "admin" }]);
  assertEquals(role, "admin");
  assert(isReportPrivileged(role));
});

Deno.test("selectCallerRole: returns a held non-privileged role (gate then denies)", () => {
  const role = selectCallerRole([{ role: "student" }]);
  assertEquals(role, "student");
  assertEquals(isReportPrivileged(role), false);
});

Deno.test("selectCallerRole: fail-closed null for empty / null / missing roles", () => {
  assertEquals(selectCallerRole([]), null);
  assertEquals(selectCallerRole(null), null);
  assertEquals(selectCallerRole(undefined), null);
  assertEquals(selectCallerRole([{ role: null }]), null);
});
