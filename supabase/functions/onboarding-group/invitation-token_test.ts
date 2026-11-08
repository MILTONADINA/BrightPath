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

Deno.test("token digest is SHA-256 hex, matching backend invitation-token.helper.ts", async () => {
  // Known SHA-256 vector; the backend helper uses node:crypto createHash('sha256').
  assertEquals(
    await hashInvitationToken("abc"),
    "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad",
  );
});
