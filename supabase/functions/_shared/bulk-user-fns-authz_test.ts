// Regression tests for R7-11 / R7-12 / R7-13 in the bulk user-provisioning
// edge functions. Both functions run under the service-role key (RLS bypassed),
// so the in-code role check is the ONLY authZ backstop.
//
//   R7-11 (bulk-create-users): the "Verify the requesting user has permission"
//     comment guarded nothing — the code only checked that the caller's profile
//     existed, never their role, then created users and wrote user_roles rows
//     with the attacker-controlled role. Any tenant member (student/parent)
//     could mass-create users and assign arbitrary roles (same-tenant vertical
//     privilege escalation).
//
//   R7-12 (bulk-import-execute): selected `profile.role` but never read it, then
//     mass-provisioned staff (`row.role || "teacher"`) and parent auth accounts.
//     Same escalation hole as R7-11.
//
//   R7-13 (bulk-import-execute): the initial account password used Math.random()
//     (V8 xorshift128+, non-CSPRNG, ~31 effective bits, recoverable state) with
//     email_confirm:false — an attacker who observed one batch password could
//     predict the rest and take over freshly-created accounts.
//
// The fix routes every caller role through helpers backed by canInviteRole
// (the same capability gate create-bulk-invitations uses for R6-10), binds that
// capability to organization scope where accounts are created, and generates
// the temp password with crypto.getRandomValues. These tests:
//   (a) statically assert the real source wires the gate + CSPRNG (fails against
//       the pre-fix code), and
//   (b) unit-assert canInviteRole blocks the exact escalation vectors the
//       finding describes while still allowing legitimate management callers.
//
// Run: deno test --allow-read supabase/functions/_shared/bulk-user-fns-authz_test.ts
import {
  assert,
  assertEquals,
} from "https://deno.land/std@0.220.0/assert/mod.ts";
import { canInviteRole } from "./invitation-roles.ts";

const functionsDir = new URL("../", import.meta.url);

async function read(fn: string): Promise<string> {
  return await Deno.readTextFile(new URL(`${fn}/index.ts`, functionsDir));
}

// Functions that create auth accounts / assign roles under the service-role key
// and must therefore gate the caller's full role set from user_roles.
const ROLE_GATED_FNS = ["bulk-create-users", "bulk-import-execute"];

for (const fn of ROLE_GATED_FNS) {
  Deno.test(`R7: ${fn} reads checked organization-scoped user_roles`, async () => {
    const src = await read(fn);
    assert(
      src.includes('.from("user_roles")') &&
        src.includes('.select("role, organization_id")'),
      `${fn} must read role capability and organization scope from user_roles`,
    );
    assert(
      /error:\s*callerRolesError/.test(src) &&
        /if\s*\(callerRolesError\)/.test(src),
      `${fn} must check the resolved user_roles SELECT error`,
    );
  });

  Deno.test(`R7: ${fn} never trusts a profile role`, async () => {
    const src = await read(fn);
    const profileRead = src.slice(
      src.indexOf('.from("profiles")'),
      src.indexOf('.from("user_roles")'),
    );
    assert(
      !/\.select\(\s*["'][^"']*\brole\b[^"']*["']\s*\)/.test(profileRead),
      `${fn} must not read the canonical role from profiles`,
    );
  });

  Deno.test(`R7: ${fn} gates on EVERY role the caller holds`, async () => {
    const src = await read(fn);
    // Must evaluate the caller's full role set. Collapsing to one role broke
    // real users: the gate is a capability set, not a monotone function of
    // hierarchy level, so an admin who also held games_master was judged as the
    // sports role and hard-403'd, and a same-level tie made the verdict depend
    // on PostgREST row order.
    assert(
      /(?:canAnyRoleInvite|canProvisionRoleInOrganization)\(\s*(?:callerRoles|callerRoleRows)\b/
        .test(
          src,
        ),
      `${fn} must evaluate the complete callerRoles set so a permitting role row wins`,
    );
    // And must NOT reduce the role rows back down to a single winner.
    assert(
      !/reduce<string \| null>/.test(src),
      `${fn} must not collapse the caller's roles to one before gating`,
    );
  });
}

Deno.test("R7: bulk-create binds provisioning capability to target organization", async () => {
  const src = await read("bulk-create-users");
  assert(
    src.includes('from "../_shared/scoped-provisioning-authz.ts"') &&
      /canProvisionRoleInOrganization\(\s*callerRoles/.test(src),
    "bulk-create must authorize capability and organization on the same role row",
  );
  assert(
    /organization_id:\s*targetOrganizationId/.test(src),
    "bulk-create must persist the authorized organization on created roles",
  );
});

Deno.test("R7: parent import delegates child organization authority to the canonical route", async () => {
  const src = await read("bulk-import-execute");
  const parent = src.slice(src.indexOf("async function importParent("));
  assert(
    /invokeCanonicalProvisioning\(\s*["']guardians\/import-link["']/.test(
      parent,
    ),
    "parent import must delegate the child lookup and organization authorization to NestJS",
  );
  assert(
    /admission_number:\s*linkInput\.admissionNumber/.test(parent) &&
      /relationship:\s*linkInput\.relationship/.test(parent),
    "the canonical route must receive the child identity and guardian relationship",
  );
});

// R7-13: bulk-import-execute must use a CSPRNG, not Math.random(), for the
// initial account password.
Deno.test("R7-13: bulk-import-execute delegates credentials and never uses Math.random", async () => {
  const src = await read("bulk-import-execute");
  assert(
    src.includes('from "../_shared/canonical-provisioning.ts"') &&
      src.includes("await invokeCanonicalProvisioning("),
    "bulk-import-execute must delegate account credentials to canonical provisioning",
  );
  // No Math.random() anywhere that could feed a credential (the only allowed
  // mention is the explanatory comment, which does not call it).
  assert(
    !/Math\.random\s*\(/.test(src),
    "bulk-import-execute must not call Math.random() for any credential",
  );
});

// bulk-create-users already used a CSPRNG — lock that in so a regression that
// reintroduces Math.random() is caught.
Deno.test("R7-13: bulk-create-users keeps its CSPRNG password generator", async () => {
  const src = await read("bulk-create-users");
  assert(
    src.includes("crypto.getRandomValues"),
    "bulk-create-users must keep generating passwords with a CSPRNG",
  );
  assert(
    !/Math\.random\s*\(/.test(src),
    "bulk-create-users must not call Math.random() for any credential",
  );
});

// ---- Column-contract regression: bulk-create-users role-specific inserts ----
// The students table has NO `school_id` column (FK is organization_id, NOT NULL)
// and there is no `teachers` table at all. The pre-fix code inserted school_id
// into students, omitted required NOT NULL columns, and targeted a non-existent
// `teachers` table — so every student-with-admission-number and every
// teacher-with-employee_id silently rolled back as "Failed to create user
// record". These tests lock the corrected column contract into the real source.

Deno.test("bulk-create-users: students insert uses organization_id, not school_id", async () => {
  const src = await read("bulk-create-users");
  const studentProvisioning = src.slice(
    src.indexOf('"students/provisioned-account"'),
    src.indexOf("studentCreated = true"),
  );
  assert(
    /organization_id\s*:\s*organizationId/.test(studentProvisioning),
    "canonical student provisioning must supply organization_id",
  );
  assert(
    !/\.from\(\s*["']students["']\s*\)/.test(src) &&
      !/school_id\s*:/.test(studentProvisioning),
    "students insert must NOT write school_id (no such column on students)",
  );
});

Deno.test("bulk-create-users: students insert supplies all NOT NULL columns", async () => {
  const src = await read("bulk-create-users");
  const studentProvisioning = src.slice(
    src.indexOf('"students/provisioned-account"'),
    src.indexOf("studentCreated = true"),
  );
  for (
    const col of [
      "first_name",
      "last_name",
      "date_of_birth",
      "gender",
      "enrollment_date",
    ]
  ) {
    assert(
      new RegExp(`${col}\\s*[:,]`).test(studentProvisioning),
      `canonical student provisioning must supply NOT NULL column ${col}`,
    );
  }
});

Deno.test("bulk-create-users: no longer references a non-existent teachers table", async () => {
  const src = await read("bulk-create-users");
  assert(
    !/\.from\(\s*["']teachers["']\s*\)/.test(src),
    "bulk-create-users must not insert into a non-existent `teachers` table",
  );
});

// ---- Account-setup delivery regression: bulk-create-users ------------------
// A random initial password is deliberately never exposed. Account creation
// must therefore be gated on the shared recovery-link delivery + compensation
// helper, not an optional legacy invitation token whose accept edge is retired.

Deno.test("bulk-create-users: requires secure account-setup delivery", async () => {
  const src = await read("bulk-create-users");
  assert(
    src.includes('from "../_shared/provisioning-attempt.ts"') &&
      src.includes("await completeProvisioningWithDelivery"),
    "bulk-create must generate/deliver a recovery setup link before success",
  );
  assert(
    !/if\s*\(\s*send_invitation_email\s*\)/.test(src),
    "secure credential delivery must never be optional",
  );
});

Deno.test("bulk-create-users: no longer creates dead legacy invitation tokens", async () => {
  const src = await read("bulk-create-users");
  assert(
    !/\.from\(\s*["']user_invitations["']\s*\)/.test(src) &&
      !/accept-invitation\?token=/.test(src),
    "account setup must use Supabase recovery links, not the retired edge invitation flow",
  );
});

Deno.test("bulk-create-users: setup failure is a rolled-back row failure, not a warning", async () => {
  const src = await read("bulk-create-users");
  assert(
    src.includes("Failed to deliver account setup email") &&
      !src.includes("email_warnings.push"),
    "delivery failure must prevent created success and enter results.errors after rollback",
  );
});

// ---- R7-11 / R7-12: the escalation vectors the gate must block --------------

Deno.test("R7-11/12: a student CANNOT mass-create users / assign any role", () => {
  // The exact attacker in the finding: a low-tier tenant member invoking the
  // bulk function. canInviteRole denies them at the baseline probe (student).
  assertEquals(canInviteRole("student", "student").ok, false);
  assertEquals(canInviteRole("student", "teacher").ok, false);
  assertEquals(canInviteRole("student", "owner").ok, false);
});

Deno.test("R7-11/12: a parent CANNOT provision staff/teacher/parent accounts", () => {
  assertEquals(canInviteRole("parent", "teacher").ok, false);
  assertEquals(
    canInviteRole("parent", "staff" /* unknown -> denied */).ok,
    false,
  );
  assertEquals(canInviteRole("parent", "parent").ok, false);
});

Deno.test("R7-11/12: weaker support staff CANNOT use the bulk endpoints", () => {
  // nurse(50)/security(60) are below the management tier; denied at baseline.
  assertEquals(canInviteRole("nurse", "student").ok, false);
  assertEquals(canInviteRole("security", "teacher").ok, false);
});

Deno.test("R7-11: an admin CANNOT escalate by minting an owner/platform_admin", () => {
  // Even a permitted caller may only grant roles <= their own authority.
  assertEquals(canInviteRole("admin", "owner").ok, false);
  assertEquals(canInviteRole("admin", "platform_admin").ok, false);
});

// ---- legitimate management callers still work -------------------------------

Deno.test("R7-11/12: an admin CAN bulk-create teachers/students/parents", () => {
  assertEquals(canInviteRole("admin", "teacher").ok, true);
  assertEquals(canInviteRole("admin", "student").ok, true);
  assertEquals(canInviteRole("admin", "parent").ok, true);
});

Deno.test("R7-11/12: an owner CAN bulk-create admins and below", () => {
  assertEquals(canInviteRole("owner", "admin").ok, true);
  assertEquals(canInviteRole("owner", "teacher").ok, true);
});
