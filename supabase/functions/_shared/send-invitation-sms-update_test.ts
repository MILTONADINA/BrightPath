// Regression test for the send-invitation-sms happy-path 500.
//
// Root cause: after a successful SMS send the function flips the invitation
// delivery-status flags on `user_invitations`. It built the Supabase update
// query then called `await updateQuery.catch((err) => {...})`. The Supabase /
// postgrest-js query builder is a `PromiseLike` that defines only `then` — it
// has NO `.catch` method and never rejects (it resolves to `{ error }`). So
// `updateQuery.catch` was `undefined`, and invoking it threw
// `TypeError: updateQuery.catch is not a function`. That throw was swallowed by
// the outer try/catch, which returned 500 "Failed to send SMS invitation" even
// though the SMS had already been sent — and the sms_sent / sms_sent_at /
// sms_message_id flags were never persisted.
//
// The fix awaits the builder and inspects the returned `{ error }`, matching the
// already-applied bulk-import-execute fix.
//
// This test:
//   (a) statically asserts the real source no longer chains `.catch` on the
//       query builder and uses the `await ... { error: ... }` pattern (fails
//       against the pre-fix code), and
//   (b) reproduces the PromiseLike-builder semantics to prove the old pattern
//       throws while the new one resolves cleanly.
//
// Run: deno test --allow-read supabase/functions/_shared/send-invitation-sms-update_test.ts
import {
  assert,
  assertEquals,
  assertFalse,
} from "https://deno.land/std@0.220.0/assert/mod.ts";

const SOURCE = new URL(
  "../send-invitation-sms/index.ts",
  import.meta.url,
);

async function readSource(): Promise<string> {
  return await Deno.readTextFile(SOURCE);
}

Deno.test("source no longer calls .catch on the update query builder", async () => {
  const src = await readSource();
  assertFalse(
    /updateQuery\.catch/.test(src),
    "updateQuery.catch must be removed — the Supabase builder has no .catch",
  );
});

Deno.test("source awaits the builder and inspects the returned { error }", async () => {
  const src = await readSource();
  assert(
    /const\s*\{\s*error:\s*updateError\s*\}\s*=\s*await\s+updateQuery/.test(src),
    "must await updateQuery and destructure { error: updateError }",
  );
  assert(
    /if\s*\(\s*updateError\s*\)/.test(src),
    "must inspect updateError and log on failure",
  );
});

// --- Reproduce the postgrest-js PromiseLike builder semantics ---------------
// A builder that defines only `then` (resolves to { error }) and has no `.catch`.
function makeBuilder(result: { error: unknown }): PromiseLike<{ error: unknown }> {
  return {
    then<TResult1 = { error: unknown }, TResult2 = never>(
      onfulfilled?:
        | ((value: { error: unknown }) => TResult1 | PromiseLike<TResult1>)
        | null,
      _onrejected?: ((reason: unknown) => TResult2 | PromiseLike<TResult2>) | null,
    ): PromiseLike<TResult1 | TResult2> {
      return Promise.resolve(onfulfilled ? onfulfilled(result) : (result as never));
    },
  };
}

Deno.test("old pattern (.catch) throws TypeError on the PromiseLike builder", () => {
  const builder = makeBuilder({ error: null }) as unknown as {
    catch: (fn: (e: unknown) => void) => unknown;
  };
  assertEquals(typeof builder.catch, "undefined");
});

Deno.test("new pattern (await { error }) resolves cleanly and surfaces errors", async () => {
  const ok = await makeBuilder({ error: null });
  assertEquals(ok.error, null);

  const failed = await makeBuilder({ error: { message: "boom" } });
  assert(failed.error, "error from the builder must be observable");
});
