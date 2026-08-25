import {
  assert,
  assertEquals,
} from "https://deno.land/std@0.224.0/assert/mod.ts";
import {
  anyRoleHasAttendanceReportPrivilege,
  ATTENDANCE_REPORT_STAFF_ROLES,
  hasAttendanceReportRole,
} from "./attendance-report-roles.ts";
import { getRoleLevel, MAX_INVITER_LEVEL } from "./invitation-roles.ts";

/**
 * A class-wide attendance report exposes student NAMES plus per-student
 * attendance history. The original gate was `getRoleLevel(role) <=
 * MAX_INVITER_LEVEL`, i.e. a RANK, so every level-35 role passed — including
 * money roles that already hold student identifiers from invoicing.
 *
 * That was fixed once inside get-attendance-report, but the identical projection
 * in generate-pdf-report kept the level gate and stayed reachable at a different
 * URL. The capability now has ONE definition, and this suite pins it.
 */
Deno.test("REGRESSION: money roles are denied even though they pass the old level gate", () => {
  for (
    const role of [
      "bursar",
      "finance",
      "finance_officer",
      "accountant",
      "university_bursar",
    ]
  ) {
    // Precondition: each of these DID pass the rank gate that was in place.
    assert(
      getRoleLevel(role) <= MAX_INVITER_LEVEL,
      `${role} was expected to pass the old level gate (precondition of this test)`,
    );
    assert(
      !hasAttendanceReportRole(role),
      `${role} must NOT carry the attendance-reporting capability`,
    );
  }
});

Deno.test("REGRESSION: platform/vendor and co-curricular roles are denied", () => {
  for (
    const role of [
      "vendor",
      "platform_admin",
      "exam_officer",
      "games_master",
      "discipline_master",
      "industrial_liaison",
      "attachment_coordinator",
    ]
  ) {
    assert(!hasAttendanceReportRole(role), `${role} must be denied`);
  }
});

Deno.test("REGRESSION: the teaching tier gets no tenant-wide grant", () => {
  // Teachers mark attendance for their OWN classes; a blanket grant is the wrong
  // shape and belongs to a per-section assignment check.
  for (
    const role of [
      "teacher",
      "class_teacher",
      "professor",
      "lecturer",
      "instructor",
      "tutorial_assistant",
    ]
  ) {
    assert(!hasAttendanceReportRole(role), `${role} must be denied`);
  }
});

Deno.test("PRESERVATION: organization-wide leadership is allowed", () => {
  for (
    const role of [
      "owner",
      "org_admin",
      "admin",
      "principal",
      "deputy_principal",
      "director_of_studies",
      "registrar",
    ]
  ) {
    assert(hasAttendanceReportRole(role), `${role} must be allowed`);
  }
});

Deno.test("PRESERVATION: aliases resolve into the allowlist", () => {
  assertEquals(hasAttendanceReportRole("school_admin"), true);
  assertEquals(hasAttendanceReportRole("headmaster"), true);
});

Deno.test("academic-unit roles receive no organization-wide attendance grant", () => {
  for (
    const role of [
      "dean",
      "associate_dean",
      "department_chair",
      "hod",
      "head_of_department",
      "hod_tvet",
      "program_coordinator",
    ]
  ) {
    assert(
      !hasAttendanceReportRole(role),
      `${role} requires unit relationship scope`,
    );
  }
});

Deno.test("fails CLOSED for unknown, empty and null roles", () => {
  for (const role of ["", "  ", "not_a_role", null, undefined]) {
    assert(
      !hasAttendanceReportRole(role as string),
      `${String(role)} must be denied`,
    );
  }
});

Deno.test("a caller passes when ANY held role carries the mandate", () => {
  assert(
    anyRoleHasAttendanceReportPrivilege([{ role: "bursar" }, {
      role: "principal",
    }]),
    "a principal who also holds bursar must still be allowed",
  );
  assert(
    !anyRoleHasAttendanceReportPrivilege([{ role: "bursar" }, {
      role: "vendor",
    }]),
    "no held role carries the mandate -> denied",
  );
  assert(!anyRoleHasAttendanceReportPrivilege([]), "no roles -> denied");
  assert(!anyRoleHasAttendanceReportPrivilege(null), "null -> denied");
});

Deno.test("the allowlist contains no money, platform or teaching role", () => {
  // Guards against a future 'convenience' addition re-opening the leak.
  for (
    const forbidden of [
      "bursar",
      "finance",
      "accountant",
      "vendor",
      "platform_admin",
      "teacher",
      "professor",
      "exam_officer",
    ]
  ) {
    assert(
      !ATTENDANCE_REPORT_STAFF_ROLES.has(forbidden),
      `${forbidden} must never be added to ATTENDANCE_REPORT_STAFF_ROLES`,
    );
  }
});

/**
 * Static wiring contract. The capability existing in _shared is not enough — the
 * whole reason this leak survived one fix is that a sibling function kept its own
 * rank-based gate. These assertions fail if either attendance path stops using
 * the shared capability, or reintroduces a level comparison.
 */
const read = (p: string) => Deno.readTextFileSync(new URL(p, import.meta.url));

Deno.test("generate-pdf-report derives organization scope from the shared attendance capability", () => {
  const src = read("../generate-pdf-report/index.ts");
  const authz = read("../generate-pdf-report/report-authz.ts");
  assert(
    /attendanceReportScope\(/.test(src),
    "generate-pdf-report must gate attendance through attendanceReportScope",
  );
  // The scoped gate must sit in the attendance branch, not merely be imported.
  const attendanceCase = src.slice(src.indexOf('case "attendance"'));
  assert(
    /const scope = attendanceReportScope\(callerRoles\)/.test(
      attendanceCase.slice(0, 1400),
    ),
    "the attendance branch itself must derive the caller's authorized scope",
  );
  assert(
    /return capabilityScope\(roles, hasAttendanceReportRole\)/.test(authz),
    "attendanceReportScope must derive scope from the canonical attendance capability",
  );
  assert(
    /student\.organization_id["']\s*,\s*scope\.organizationIds/.test(
      attendanceCase.slice(0, 2600),
    ),
    "organization-scoped attendance roles must constrain the student query",
  );
});

/** Strip line and block comments so prose describing the OLD defect (which is
 *  deliberately documented in these files) cannot trip a code-shape assertion. */
const codeOnly = (src: string) =>
  src.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");

Deno.test("neither attendance path gates on a hierarchy LEVEL", () => {
  for (
    const f of [
      "../get-attendance-report/authz.ts",
      "../_shared/attendance-report-roles.ts",
    ]
  ) {
    assert(
      !/getRoleLevel\([^)]*\)\s*<=\s*MAX_INVITER_LEVEL/.test(codeOnly(read(f))),
      `${f} must not gate a capability on an invitation RANK`,
    );
  }
});

Deno.test("the allowlist has exactly one definition", () => {
  // A second copy is how the two paths drifted apart in the first place.
  const shared = read("./attendance-report-roles.ts");
  const local = read("../get-attendance-report/authz.ts");
  assert(
    /export const ATTENDANCE_REPORT_STAFF_ROLES/.test(shared),
    "the canonical allowlist must live in _shared",
  );
  assert(
    !/export const ATTENDANCE_REPORT_STAFF_ROLES:\s*ReadonlySet<string>\s*=\s*new Set/
      .test(local),
    "get-attendance-report must re-export, never redefine, the allowlist",
  );
});
