import {
  assert,
  assertEquals,
  assertMatch,
} from "https://deno.land/std@0.220.0/assert/mod.ts";

import {
  hashInvitationToken,
  INVITATION_EXPIRY_HOURS,
  INVITATION_EXPIRY_MS,
  issueInvitationToken,
} from "./invitation-token.ts";

Deno.test("invitation expiry is the fixed 72-hour window (OWNER-INVITE-001)", () => {
  assertEquals(INVITATION_EXPIRY_HOURS, 72);
  assertEquals(INVITATION_EXPIRY_MS, 72 * 60 * 60 * 1000);
});

Deno.test("issued tokens are 64 lowercase hex characters and unique", () => {
  const a = issueInvitationToken();
  const b = issueInvitationToken();
  assertMatch(a, /^[0-9a-f]{64}$/);
  assert(a !== b, "two issued tokens must differ");
});


// Known-answer vector: HMAC-SHA256 keyed by ENCRYPTION_KEY over "invitation-token:v1\0abc",
// computed independently with node:crypto (OWNER-INVITE-001 keyed hash).
Deno.test("token digest is a keyed HMAC-SHA256 under ENCRYPTION_KEY, matching backend invitation-token.helper.ts", async () => {
  Deno.env.set("ENCRYPTION_KEY", "invitation-token-test-encryption-key");
  assertEquals(
    await hashInvitationToken("abc"),
    "32f28dac1a1483e048368be0fb837453944bfe5f390bf23f93753690a361ef0f",
  );
});
