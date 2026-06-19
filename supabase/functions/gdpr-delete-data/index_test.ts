// Regression test for R9-21: the GDPR right-to-erasure edge function reported
// success even when the durable deletion-request record failed to persist.
//
// The pre-fix code:
//   - ran the profiles UPDATE without checking its returned { error }, and
//   - terminated the gdpr_requests INSERT with `.catch(() => {})`,
// then unconditionally returned HTTP 200 / { success: true }. The portal keys
// toast.success on the 200, so a user whose request was never recorded was
// falsely told their data would be deleted — a legally-mandated (GDPR / Kenya
// DPA) compliance failure with zero error signal.
//
// The fix FAILS CLOSED: it destructures { error } from BOTH awaited writes and
// returns a 500 (which fires the portal's onError) when either fails. These
// static-source assertions lock that behavior in and would FAIL against the
// pre-fix source (which contained `.catch(() => {})` and no error checks).
//
// (The handler is registered via serve() and cannot be imported directly, so —
// matching the bulk-user-fns-authz_test.ts convention in this repo — we assert
// against the function source.)
//
// Run: deno test --allow-read supabase/functions/gdpr-delete-data/index_test.ts
import {
  assert,
  assertEquals,
} from "https://deno.land/std@0.220.0/assert/mod.ts";

const SRC_URL = new URL("./index.ts", import.meta.url);

async function readSrc(): Promise<string> {
  return await Deno.readTextFile(SRC_URL);
}

Deno.test("R9-21: the gdpr_requests insert is no longer silently swallowed", async () => {
  const src = await readSrc();
  assertFalseIncludes(
    src,
    ".catch(() => {})",
    "the durable gdpr_requests insert must not swallow its failure",
  );
});

Deno.test("R9-21: the profiles UPDATE result is error-checked", async () => {
  const src = await readSrc();
  assert(
    /const\s*{\s*error:\s*profileError\s*}\s*=\s*await\s+supabase\s*\n?\s*\.from\("profiles"\)/.test(
      src.replace(/\s+/g, " "),
    ) || src.includes("error: profileError"),
    "the profiles update must capture { error: profileError }",
  );
  assert(
    src.includes("if (profileError)"),
    "a failed profiles update must short-circuit",
  );
});

Deno.test("R9-21: the gdpr_requests INSERT result is error-checked", async () => {
  const src = await readSrc();
  assert(
    src.includes("error: requestError"),
    "the gdpr_requests insert must capture { error: requestError }",
  );
  assert(
    src.includes("if (requestError)"),
    "a failed gdpr_requests insert must short-circuit",
  );
});

Deno.test("R9-21: a failed durable write returns a 500 (fires the portal onError)", async () => {
  const src = await readSrc();
  // Both fail-closed branches must respond with status 500 so the portal's
  // onError handler fires instead of toast.success on a false 200.
  const count500 = (src.match(/status:\s*500/g) ?? []).length;
  assert(
    count500 >= 3,
    `expected >=3 status:500 responses (profileError, requestError, catch), got ${count500}`,
  );
});

Deno.test("R9-21: success:true is only returned after both writes are checked", async () => {
  const src = await readSrc();
  const successIdx = src.indexOf("success: true");
  const profileGuardIdx = src.indexOf("if (profileError)");
  const requestGuardIdx = src.indexOf("if (requestError)");
  assert(successIdx > -1, "expected a success:true response");
  assert(
    profileGuardIdx > -1 && profileGuardIdx < successIdx,
    "the profileError guard must precede the success response",
  );
  assert(
    requestGuardIdx > -1 && requestGuardIdx < successIdx,
    "the requestError guard must precede the success response",
  );
});

Deno.test("R9-21: the caller JWT is still verified before any write", async () => {
  const src = await readSrc();
  assertEquals(
    src.includes("supabase.auth.getUser()"),
    true,
    "the function must still verify the caller's identity",
  );
});

function assertFalseIncludes(haystack: string, needle: string, msg: string) {
  assert(!haystack.includes(needle), msg);
}
