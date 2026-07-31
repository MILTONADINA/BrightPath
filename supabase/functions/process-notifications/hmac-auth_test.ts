// Regression test for R4-12: process-notifications HMAC auth MUST fail closed.
//
// Before the fix, auth was gated on `hmacSecret && signature` with NO
// else-reject, so an unset secret OR a missing x-signature header skipped
// authentication entirely and let an attacker spoof service-role notifications.
// These cases assert that each of those paths is now REJECTED (503 / 401).
//
// Run: deno test supabase/functions/process-notifications/hmac-auth_test.ts
import {
  assert,
  assertEquals,
} from "https://deno.land/std@0.220.0/assert/mod.ts";
import { verifyHmacAuth } from "./hmac-auth.ts";

const SECRET = "test_secret_key_for_hmac_verification";
const BODY = JSON.stringify({
  notifications: [{ recipient_id: "u1", title: "x", message: "y" }],
});

// Produce a valid base64 HMAC-SHA256 signature over `${timestamp}.${body}`,
// matching exactly what verifyHmacAuth verifies.
async function sign(
  secret: string,
  timestamp: string,
  body: string,
): Promise<string> {
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const sigBytes = await crypto.subtle.sign(
    "HMAC",
    key,
    encoder.encode(`${timestamp}.${body}`),
  );
  return btoa(String.fromCharCode(...new Uint8Array(sigBytes)));
}

Deno.test("R4-12: unset secret fails closed with 503 (no auth bypass)", async () => {
  const res = await verifyHmacAuth(undefined, "anything", "1700000000", BODY);
  assertEquals(res.ok, false);
  assert(!res.ok && res.status === 503);
});

Deno.test("R4-12: missing x-signature header is rejected with 401 (was fail-open)", async () => {
  const now = Math.floor(Date.now() / 1000).toString();
  const res = await verifyHmacAuth(SECRET, null, now, BODY);
  assertEquals(res.ok, false);
  assert(!res.ok && res.status === 401);
  assert(!res.ok && res.error === "Missing signature");
});

Deno.test("R4-12: missing x-timestamp header is rejected with 401", async () => {
  const res = await verifyHmacAuth(SECRET, "anysig", null, BODY);
  assertEquals(res.ok, false);
  assert(!res.ok && res.status === 401);
  assert(!res.ok && res.error === "Missing timestamp");
});

Deno.test("R4-12: invalid signature is rejected with 401", async () => {
  const now = Math.floor(Date.now() / 1000).toString();
  const wrong = await sign("the_wrong_secret", now, BODY);
  const res = await verifyHmacAuth(SECRET, wrong, now, BODY);
  assertEquals(res.ok, false);
  assert(!res.ok && res.status === 401 && res.error === "Invalid signature");
});

Deno.test("R4-12: malformed (non-base64) signature is rejected, never bypassed", async () => {
  const now = Math.floor(Date.now() / 1000).toString();
  const res = await verifyHmacAuth(SECRET, "***not base64***", now, BODY);
  assertEquals(res.ok, false);
  assert(!res.ok && res.status === 401 && res.error === "Invalid signature");
});

Deno.test("R4-12: non-numeric timestamp is rejected (NaN must not slip the replay window)", async () => {
  const ts = "not_a_number";
  const sig = await sign(SECRET, ts, BODY);
  const res = await verifyHmacAuth(SECRET, sig, ts, BODY);
  assertEquals(res.ok, false);
  assert(!res.ok && res.status === 401 && res.error === "Invalid timestamp");
});

Deno.test("R4-12: expired (stale) timestamp is rejected with 401", async () => {
  const now = Math.floor(Date.now() / 1000);
  const stale = (now - 600).toString(); // 10 minutes ago
  const sig = await sign(SECRET, stale, BODY);
  const res = await verifyHmacAuth(SECRET, sig, stale, BODY, now);
  assertEquals(res.ok, false);
  assert(!res.ok && res.status === 401 && res.error === "Request expired");
});

Deno.test("R4-12: future timestamp beyond the window is rejected with 401", async () => {
  const now = Math.floor(Date.now() / 1000);
  const future = (now + 600).toString(); // 10 minutes ahead
  const sig = await sign(SECRET, future, BODY);
  const res = await verifyHmacAuth(SECRET, sig, future, BODY, now);
  assertEquals(res.ok, false);
  assert(!res.ok && res.status === 401 && res.error === "Request expired");
});

Deno.test("R4-12: valid signature + fresh timestamp is accepted", async () => {
  const now = Math.floor(Date.now() / 1000);
  const ts = now.toString();
  const sig = await sign(SECRET, ts, BODY);
  const res = await verifyHmacAuth(SECRET, sig, ts, BODY, now);
  assertEquals(res.ok, true);
});

Deno.test("R97-32: handler reserves the signed payload before notification side effects", async () => {
  const source = await Deno.readTextFile(
    new URL("./index.ts", import.meta.url),
  );
  const reserveIndex = source.indexOf("reserveNotificationReplay(");
  const insertIndex = source.indexOf('.from("notifications")');
  assert(reserveIndex >= 0, "a fresh HMAC alone is not replay protection");
  assert(
    reserveIndex < insertIndex,
    "the atomic replay claim must happen before the first notification insert",
  );
  assert(
    source.includes("completeNotificationReplay("),
    "the first response must be cached for safe retries",
  );
});
