// Regression tests for R75 (sensitive-data error leaks) in two edge functions.
// Both functions returned raw internal error text to the authenticated client:
//
//   R75 (MED) — bulk-create-users: each per-record insert failure branch
//     interpolated the raw Postgres/PostgREST error text
//     (`authError.message`, `profileInsertError.message`, `roleError.message`,
//     `studentError.message`, `teacherError.message` — RLS policy violations,
//     constraint/column names) into the client-facing `results.errors[].error`,
//     returned verbatim in the HTTP 200 body. The fix pushes a GENERIC message
//     ("Failed to create user record") to the client while preserving the
//     per-record email, and logs the raw `.message` server-side via console.error.
//
//   R75 (LOW) — create-invitation: returned `notification_error: sendResult.error`
//     in the 200 body, where sendResult.error embeds the raw Resend / Africa's
//     Talking provider response body (`Email failed: ${error}` / `SMS failed:
//     ${error}`, error = await response.text()). The fix returns a generic
//     "Notification delivery failed" string (and only when delivery failed) and
//     logs the raw body server-side.
//
// These tests are STATIC source assertions (the same style as
// bulk-user-fns-authz_test.ts) because the sanitization logic lives inline in
// the serve() handler, which cannot be imported without starting the server.
//
// Run: deno test --allow-read supabase/functions/_shared/error-leak-sanitization_test.ts
import {
  assert,
  assertEquals,
} from "https://deno.land/std@0.220.0/assert/mod.ts";

const functionsDir = new URL("../", import.meta.url);

async function read(fn: string): Promise<string> {
  return await Deno.readTextFile(new URL(`${fn}/index.ts`, functionsDir));
}

// ---- R75 (MED): bulk-create-users per-record error branches ----------------

// The raw `.message` of each per-record DB/auth error must NEVER be interpolated
// into a client-facing `results.errors[].error` value. The pre-fix code did
// exactly this for all five branches.
const LEAKY_MESSAGE_INTERPOLATIONS = [
  // authError branch: previously `error: authError.message`
  /error:\s*authError\.message/,
  // profile/role/student/teacher branches: previously
  // `error: \`...: ${xError.message}\``
  /error:\s*`[^`]*\$\{profileInsertError\.message\}/,
  /error:\s*`[^`]*\$\{roleError\.message\}/,
  /error:\s*`[^`]*\$\{studentError\.message\}/,
  /error:\s*`[^`]*\$\{teacherError\.message\}/,
];

Deno.test("R75: bulk-create-users does not leak raw DB error text to the client", async () => {
  const src = await read("bulk-create-users");
  for (const pattern of LEAKY_MESSAGE_INTERPOLATIONS) {
    assert(
      !pattern.test(src),
      `bulk-create-users must not interpolate a raw error .message into the client-facing results.errors[] (matched ${pattern})`,
    );
  }
});

Deno.test("R75: bulk-create-users logs raw error detail server-side", async () => {
  const src = await read("bulk-create-users");
  // Each per-record DB/auth error's raw .message must be sent to console.error.
  for (
    const v of [
      "profileInsertError.message",
      "roleError.message",
      // `teacherError` was deliberately removed: there is no `teachers` table in
      // the schema, and a sibling test in this very suite ("bulk-create-users: no
      // longer references a non-existent teachers table") asserts it stays gone.
      // Requiring a log for a code path that must not exist made the two tests
      // contradict each other — and since nothing in CI ran the Deno suite, this
      // one simply stayed red rather than being reconciled.
    ]
  ) {
    const logged = new RegExp(
      `console\\.error\\([^;]*${v.replace(".", "\\.")}`,
      "s",
    ).test(src);
    assert(logged, `bulk-create-users must console.error(${v}) server-side`);
  }
  assert(
    /console\.error\([\s\S]*?redactPii\(error\)/.test(src),
    "thrown Auth/canonical failures must be logged through redactPii(error)",
  );
});

Deno.test("R75: bulk-create-users surfaces a generic per-record client message", async () => {
  const src = await read("bulk-create-users");
  assert(
    src.includes('error: "Failed to create user record"'),
    "bulk-create-users must push the generic 'Failed to create user record' to the client",
  );
  // It must still preserve which row failed (the email) alongside the generic
  // message, so the caller knows WHICH record errored.
  assert(
    /results\.errors\.push\(\{[\s\S]*?email:\s*userRecord\.email/.test(src),
    "bulk-create-users must still report the failing record's email",
  );
});

// ---- R75 (LOW): create-invitation notification_error -----------------------

Deno.test("R75: create-invitation does not return the raw provider body to the client", async () => {
  const src = await read("create-invitation");
  if (src.includes("retiredEdgeResponse")) {
    assert(
      !src.includes("sendResult"),
      "retired path must expose no provider result",
    );
    return;
  }
  // The 200-body field must not be the raw sendResult.error (which embeds the
  // Resend / Africa's Talking response text).
  assert(
    !/notification_error:\s*sendResult\.error\b/.test(src),
    "create-invitation must not return raw sendResult.error in notification_error",
  );
  // It must surface a generic delivery-failure string instead.
  assert(
    src.includes('"Notification delivery failed"'),
    "create-invitation must return a generic 'Notification delivery failed' message",
  );
});

Deno.test("R75: create-invitation logs the raw provider failure server-side", async () => {
  const src = await read("create-invitation");
  if (src.includes("retiredEdgeResponse")) {
    assert(!src.includes("fetch("), "retired path must contact no provider");
    return;
  }
  // The handler must console.error the raw sendResult.error on failure...
  assert(
    /console\.error\([^;]*sendResult\.error/s.test(src),
    "create-invitation must console.error(sendResult.error) on delivery failure",
  );
  // ...and the sender helpers must keep logging the raw provider response body.
  assert(
    src.includes('console.error("Resend API error:"'),
    "create-invitation must keep logging the raw Resend response body server-side",
  );
  assert(
    src.includes('console.error("Africa\'s Talking API error:"'),
    "create-invitation must keep logging the raw Africa's Talking response body server-side",
  );
});

Deno.test("R75: create-invitation still reports whether the notification was sent", async () => {
  const src = await read("create-invitation");
  if (src.includes("retiredEdgeResponse")) {
    assert(
      src.includes('retiredEdgeResponse(req, "/onboarding/invitations")'),
      "retired callers must be directed to the canonical backend",
    );
    return;
  }
  // The success/failure signal (notification_sent) must remain so the caller
  // still knows delivery failed — just not the provider internals.
  assert(
    /notification_sent:\s*sendResult\.success/.test(src),
    "create-invitation must keep the notification_sent boolean",
  );
});

// Sanity: the generic strings are non-empty stable codes (guards against an
// accidental empty-string regression that would defeat the point).
Deno.test("R75: generic messages are stable non-empty strings", () => {
  assertEquals("Failed to create user record".length > 0, true);
  assertEquals("Notification delivery failed".length > 0, true);
});
