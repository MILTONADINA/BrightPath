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
// The fix in both functions routes the caller's role through canInviteRole
// (the same gate create-bulk-invitations uses for R6-10) and generates the temp
// password with crypto.getRandomValues. These tests:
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
// and must therefore gate the caller's role with canInviteRole.
const ROLE_GATED_FNS = ["bulk-create-users", "bulk-import-execute"];

for (const fn of ROLE_GATED_FNS) {
  Deno.test(`R7: ${fn} imports the canInviteRole authZ gate`, async () => {
    const src = await read(fn);
    assert(
      src.includes('from "../_shared/invitation-roles.ts"') &&
        src.includes("canInviteRole"),
      `${fn} must import + use canInviteRole to gate the caller's role`,
    );
  });

  Deno.test(`R7: ${fn} reads the caller's role from the profile`, async () => {
    const src = await read(fn);
    // The profile select must include `role` so the gate has something to check.
    assert(
      /\.select\(\s*["'][^"']*\brole\b[^"']*["']\s*\)/.test(src),
      `${fn} must select the caller's role from profiles`,
    );
  });

  Deno.test(`R7: ${fn} actually invokes canInviteRole on the caller's role`, async () => {
    const src = await read(fn);
    assert(
      /canInviteRole\(\s*(?:profile\.role|callerRole)\b/.test(src),
      `${fn} must call canInviteRole(profile.role|callerRole, target)`,
    );
  });
}

// R7-13: bulk-import-execute must use a CSPRNG, not Math.random(), for the
// initial account password.
Deno.test("R7-13: bulk-import-execute uses crypto.getRandomValues, not Math.random", async () => {
  const src = await read("bulk-import-execute");
  assert(
    src.includes("crypto.getRandomValues"),
    "bulk-import-execute must generate temp passwords with a CSPRNG",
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
  const studentsInsert = src.slice(src.indexOf('.from("students")'));
  assert(
    /organization_id\s*:/.test(studentsInsert),
    "students insert must supply organization_id (the canonical NOT NULL FK)",
  );
  // No `school_id:` key inside the students insert object (students has no such
  // column). school_id may still appear in the profiles insert, so scope to the
  // students insert slice up to the studentError handling.
  const insertObject = studentsInsert.slice(0, studentsInsert.indexOf("studentError"));
  assert(
    !/school_id\s*:/.test(insertObject),
    "students insert must NOT write school_id (no such column on students)",
  );
});

Deno.test("bulk-create-users: students insert supplies all NOT NULL columns", async () => {
  const src = await read("bulk-create-users");
  const studentsInsert = src.slice(src.indexOf('.from("students")'));
  const insertObject = studentsInsert.slice(0, studentsInsert.indexOf("studentError"));
  for (const col of [
    "first_name",
    "last_name",
    "date_of_birth",
    "gender",
    "enrollment_date",
  ]) {
    assert(
      new RegExp(`${col}\\s*[:,]`).test(insertObject),
      `students insert must supply NOT NULL column ${col}`,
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

// ---- Invitation-email contract regression: bulk-create-users ----------------
// The send_invitation_email path created an UNCONFIRMED account (email_confirm:
// false) and then invoked send-invitation-email with the WRONG body shape
// { full_name, temporary_password } — send-invitation-email requires
// invitation_url and rejects its absence with 400, ignoring full_name/
// temporary_password. So the invoke always failed, the failure was swallowed,
// and the invitee got NO email while the temp password was lost: a silently
// stranded, login-impossible account counted as success. These tests lock the
// corrected contract (token persisted + invitation_url sent + failure surfaced)
// into the real source.

Deno.test("bulk-create-users: invitation email sends the contract-required invitation_url", async () => {
  const src = await read("bulk-create-users");
  const inviteCall = src.slice(src.indexOf('"send-invitation-email"'));
  assert(
    /invitation_url\s*:/.test(inviteCall),
    "send-invitation-email invoke must supply invitation_url (the contract-required field)",
  );
  // The dead pre-fix fields must be gone — send-invitation-email ignores them
  // and their presence signalled the broken contract.
  assert(
    !/temporary_password\s*:/.test(inviteCall) &&
      !/full_name\s*:/.test(inviteCall),
    "send-invitation-email invoke must NOT pass full_name/temporary_password (ignored by the contract)",
  );
});

Deno.test("bulk-create-users: persists a pending invitation token before sending", async () => {
  const src = await read("bulk-create-users");
  // The table is `user_invitations` — schema.prisma has no `invitations` model,
  // and accept-invitation / create-invitation / create-bulk-invitations all
  // read and write `user_invitations`. This assertion anchored on the literal
  // "invitations" quote-to-quote, so it could never match the real table name
  // and was red from the day it was written; nothing in CI ran the Deno suite,
  // so it never surfaced.
  assert(
    /\.from\(\s*["']user_invitations["']\s*\)/.test(src),
    "must persist a user_invitations row (token) like the canonical callers",
  );
  // The invitation_url must embed a freshly minted token via accept-invitation,
  // not the lost temp password.
  assert(
    /accept-invitation\?token=\$\{token\}/.test(src),
    "invitation_url must point at /accept-invitation?token=<token>",
  );
  assert(
    /crypto\.randomUUID\(\)/.test(src),
    "must mint the invitation token with crypto.randomUUID()",
  );
});

Deno.test("bulk-create-users: surfaces invitation-email delivery failures (not swallowed)", async () => {
  const src = await read("bulk-create-users");
  // The failure must be recorded for the admin, not just console.error'd.
  assert(
    /email_warnings/.test(src),
    "delivery failures must be surfaced in results.email_warnings",
  );
  assert(
    /User created but invitation email failed to send/.test(src),
    "a failed invite must push an explicit per-email warning",
  );
  // The invoke result must be inspected (error / data.success), not fire-and-
  // forget inside a bare try/catch that ignores the outcome.
  const inviteSlice = src.slice(src.indexOf('"send-invitation-email"'));
  assert(
    /\.success\b/.test(inviteSlice) || /if\s*\(\s*error\s*\)/.test(inviteSlice),
    "the send-invitation-email invoke result (error/data.success) must be inspected",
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
  assertEquals(canInviteRole("parent", "staff" /* unknown -> denied */).ok, false);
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
