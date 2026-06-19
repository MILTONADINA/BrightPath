// Regression test for R6-34: WhatsApp webhook verification MUST fail closed and
// compare secrets in constant time.
//
// Before the fix:
//   - GET verification fell back to a hardcoded literal "brightpath_verify_token"
//     when WHATSAPP_VERIFY_TOKEN was unset, so anyone reading the public repo
//     could pass Meta's subscription challenge (fail OPEN).
//   - POST verification used `signature !== expectedSignature` (variable-time),
//     an exploitable timing side-channel for forging X-Hub-Signature-256.
//
// These cases assert: unset verify token -> 503 (no hardcoded fallback), token
// mismatch -> 403, valid token -> challenge echoed; unset app secret -> 503,
// missing/invalid signature -> 403, valid signature -> ok; and that the
// constant-time comparator is correct.
//
// Run: deno test supabase/functions/whatsapp-webhook/verify_test.ts
import {
  assert,
  assertEquals,
} from "https://deno.land/std@0.220.0/assert/mod.ts";
import {
  timingSafeEqual,
  verifyGetSubscription,
  verifyPostSignature,
} from "./verify.ts";

const VERIFY_TOKEN = "configured_verify_token_value";
const APP_SECRET = "test_whatsapp_app_secret";
const BODY = JSON.stringify({ object: "whatsapp_business_account", entry: [] });

// Produce the X-Hub-Signature-256 exactly as Meta / the handler computes it.
async function signBody(secret: string, body: string): Promise<string> {
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const sig = await crypto.subtle.sign("HMAC", key, encoder.encode(body));
  return (
    "sha256=" +
    Array.from(new Uint8Array(sig))
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("")
  );
}

// --- GET subscription verification (fail-closed verify token) --------------

Deno.test("R6-34: GET fails closed with 503 when WHATSAPP_VERIFY_TOKEN is unset (no hardcoded fallback)", () => {
  const res = verifyGetSubscription(
    undefined,
    "subscribe",
    "brightpath_verify_token", // the old committed literal must NOT work
    "challenge-123",
  );
  assertEquals(res.ok, false);
  assert(!res.ok && res.status === 503);
});

Deno.test("R6-34: GET with the old hardcoded literal is rejected when a real token is configured", () => {
  const res = verifyGetSubscription(
    VERIFY_TOKEN,
    "subscribe",
    "brightpath_verify_token",
    "challenge-123",
  );
  assertEquals(res.ok, false);
  assert(!res.ok && res.status === 403);
});

Deno.test("R6-34: GET with wrong mode is rejected with 403", () => {
  const res = verifyGetSubscription(
    VERIFY_TOKEN,
    "unsubscribe",
    VERIFY_TOKEN,
    "c",
  );
  assertEquals(res.ok, false);
  assert(!res.ok && res.status === 403);
});

Deno.test("R6-34: GET with null token is rejected with 403", () => {
  const res = verifyGetSubscription(VERIFY_TOKEN, "subscribe", null, "c");
  assertEquals(res.ok, false);
  assert(!res.ok && res.status === 403);
});

Deno.test("R6-34: GET with the correct configured token echoes the challenge", () => {
  const res = verifyGetSubscription(
    VERIFY_TOKEN,
    "subscribe",
    VERIFY_TOKEN,
    "challenge-xyz",
  );
  assert(res.ok);
  assertEquals(res.ok && res.challenge, "challenge-xyz");
});

// --- POST X-Hub-Signature-256 verification (fail-closed + constant-time) ---

Deno.test("R6-34: POST fails closed with 503 when WHATSAPP_APP_SECRET is unset", async () => {
  const res = await verifyPostSignature(undefined, "sha256=deadbeef", BODY);
  assertEquals(res.ok, false);
  assert(!res.ok && res.status === 503);
});

Deno.test("R6-34: POST with a missing signature header is rejected with 403", async () => {
  const res = await verifyPostSignature(APP_SECRET, null, BODY);
  assertEquals(res.ok, false);
  assert(!res.ok && res.status === 403);
});

Deno.test("R6-34: POST with a forged signature is rejected with 403", async () => {
  const res = await verifyPostSignature(
    APP_SECRET,
    "sha256=" + "0".repeat(64),
    BODY,
  );
  assertEquals(res.ok, false);
  assert(!res.ok && res.status === 403);
});

Deno.test("R6-34: POST with a signature for a different body is rejected with 403", async () => {
  const wrong = await signBody(APP_SECRET, "tampered body");
  const res = await verifyPostSignature(APP_SECRET, wrong, BODY);
  assertEquals(res.ok, false);
  assert(!res.ok && res.status === 403);
});

Deno.test("R6-34: POST with a valid signature is accepted", async () => {
  const valid = await signBody(APP_SECRET, BODY);
  const res = await verifyPostSignature(APP_SECRET, valid, BODY);
  assert(res.ok);
});

// --- constant-time comparator correctness ----------------------------------

Deno.test("R6-34: timingSafeEqual is correct for equal, unequal, and length-mismatched inputs", () => {
  assert(timingSafeEqual("abc", "abc"));
  assert(!timingSafeEqual("abc", "abd"));
  assert(!timingSafeEqual("abc", "ab")); // shorter
  assert(!timingSafeEqual("ab", "abc")); // longer
  assert(!timingSafeEqual("", "x"));
  assert(timingSafeEqual("", ""));
});
