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

Deno.test("audit ordering: a failed request insert leaves the profile unarchived", async () => {
  const src = await readSrc();
  const requestInsertIdx = src.indexOf('.from("gdpr_requests")');
  const requestGuardIdx = src.indexOf("if (requestError)", requestInsertIdx);
  const profileArchiveIdx = src.indexOf("const { error: profileError }");

  assert(requestInsertIdx > -1, "expected a gdpr_requests insert");
  assert(
    requestGuardIdx > requestInsertIdx,
    "the request insert must be followed by its fail-closed error guard",
  );
  assert(
    profileArchiveIdx > requestGuardIdx,
    "the request insert and guard must run before profiles is archived",
  );

  // The guard's return occurs before the archive call, so PostgREST returning
  // { error } for the insert cannot leave an inactive profile with no durable
  // compliance audit record.
  const requestFailurePath = src.slice(requestGuardIdx, profileArchiveIdx);
  assert(
    requestFailurePath.includes("return new Response"),
    "a failed request insert must return before the profile archive executes",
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

Deno.test("dead-ui: the profiles UPDATE targets columns that exist on the schema", async () => {
  const src = await readSrc();
  // Pre-fix the function wrote profiles.deletion_requested_at / is_active —
  // neither column exists on public.profiles, so PostgREST rejected the write
  // and the whole erasure path failed closed with a 500 for every user.
  assertFalseIncludes(
    src,
    "deletion_requested_at",
    "profiles has no deletion_requested_at column — the update would fail closed",
  );
  assertFalseIncludes(
    src,
    "is_active",
    "profiles has no is_active column — the update would fail closed",
  );
  assert(
    src.includes('status: "inactive"'),
    "the soft-delete must set the existing profiles.status column",
  );
  assert(
    src.includes("archived_at:"),
    "the soft-delete must stamp the existing profiles.archived_at column",
  );
});

Deno.test("dead-ui: the gdpr_requests insert is tenant-scoped and records the reason", async () => {
  const src = await readSrc();
  // The request log row must carry the caller's tenant (resolved server-side
  // from their own profile, never trusted from the body) and the supplied
  // reason so the 30-day batch job has a durable, tenant-scoped artifact.
  assert(
    src.includes("tenant_id: profile?.tenant_id"),
    "the gdpr_requests row must be tenant-scoped from the caller's profile",
  );
  assert(
    src.includes("reason:"),
    "the gdpr_requests row must persist the user-supplied reason",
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
