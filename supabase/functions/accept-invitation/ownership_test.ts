// Regression test for R8-22: accept-invitation MUST NOT re-home a pre-existing
// account into the inviter's tenant unless the caller PROVES they own that
// account. Before the fix the existing-user branch ran with no authentication
// at all — holding the invitation token (which the inviting admin also has)
// silently moved the account between tenants.
//
// callerOwnsExistingAccount() captures the rule the runtime now enforces:
// proof via matching authenticated id, matching authenticated email, or a
// verified password sign-in — never the token alone.
//
// Run: deno test supabase/functions/accept-invitation/ownership_test.ts
import { assertEquals } from "https://deno.land/std@0.220.0/assert/mod.ts";
import { callerOwnsExistingAccount } from "./ownership.ts";

const EXISTING_ID = "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa";
const OTHER_ID = "bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb";
const EMAIL = "Invitee@Example.com";

Deno.test("R8-22: holding the token alone (no caller, no password) is NOT ownership", () => {
  // This is the exact hijack: anonymous token submission against an existing account.
  assertEquals(
    callerOwnsExistingAccount({
      invitationEmail: EMAIL,
      existingUserId: EXISTING_ID,
      caller: null,
    }),
    false,
  );
});

Deno.test("R8-22: a DIFFERENT authenticated user cannot claim the account", () => {
  assertEquals(
    callerOwnsExistingAccount({
      invitationEmail: EMAIL,
      existingUserId: EXISTING_ID,
      caller: { id: OTHER_ID, email: "someone-else@example.com" },
    }),
    false,
  );
});

Deno.test("R8-22: authenticated caller whose id matches owns the account", () => {
  assertEquals(
    callerOwnsExistingAccount({
      invitationEmail: EMAIL,
      existingUserId: EXISTING_ID,
      caller: { id: EXISTING_ID, email: null },
    }),
    true,
  );
});

Deno.test("R8-22: authenticated caller whose email matches (case-insensitive) owns it", () => {
  assertEquals(
    callerOwnsExistingAccount({
      invitationEmail: EMAIL,
      existingUserId: EXISTING_ID,
      caller: { id: OTHER_ID, email: "invitee@example.com" },
    }),
    true,
  );
});

Deno.test("R8-22: a verified password sign-in AS the existing account proves ownership", () => {
  assertEquals(
    callerOwnsExistingAccount({
      invitationEmail: EMAIL,
      existingUserId: EXISTING_ID,
      caller: null,
      passwordVerifiedAsUserId: EXISTING_ID,
    }),
    true,
  );
});

Deno.test("R8-22: a password that signed in as a DIFFERENT id is not ownership", () => {
  assertEquals(
    callerOwnsExistingAccount({
      invitationEmail: EMAIL,
      existingUserId: EXISTING_ID,
      caller: null,
      passwordVerifiedAsUserId: OTHER_ID,
    }),
    false,
  );
});
