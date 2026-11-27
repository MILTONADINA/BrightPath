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
// Run: bash scripts/test-edge-functions.sh supabase/functions/_shared/send-invitation-sms-update_test.ts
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

Deno.test("source requires confirmed read and write results", async () => {
  const src = await readSource();
  assert(
    /data:\s*inviteRow,\s*error:\s*readError/.test(src) &&
      /if \(readError \|\| !inviteRow\)/.test(src),
    "must distinguish a SELECT failure or missing row from empty metadata",
  );
  assert(
    /data:\s*updatedInvite,\s*error:\s*updateError/.test(src) &&
      /if \(updateError \|\| !updatedInvite\)/.test(src),
    "must require the tracking update to affect its tenant-scoped row",
  );
});

Deno.test("REGRESSION: tracking preflight occurs before the billable invoke", async () => {
  const src = await readSource();
  const read = src.indexOf("data: inviteRow, error: readError");
  const invoke = src.search(
    /supabase\.functions\s*\.invoke\(\s*["']send-sms["']/,
  );
  assert(
    read >= 0 && invoke > read,
    "a missing tracking row must stop dispatch",
  );
});

// Regression for the no-op delivery-tracking write.
//
// `user_invitations` has no top-level sms_sent / sms_sent_at / sms_message_id
// columns (only id/tenant_id/email/role/invited_by/token/status/expires_at/
// accepted_at/accepted_by/metadata/created_at/updated_at). Writing those
// columns silently updated nothing, so delivery tracking was never persisted.
// The fix merges the tracking into the existing `metadata` jsonb bag via a
// tenant-scoped read-modify-write.
Deno.test("source no longer writes non-existent top-level sms_* columns", async () => {
  const src = await readSource();
  assertFalse(
    /\.update\(\s*\{[^}]*sms_sent\s*:/.test(src),
    "must not .update({ sms_sent: ... }) — no such column on user_invitations",
  );
});

Deno.test("source merges sms tracking into the metadata jsonb bag", async () => {
  const src = await readSource();
  assert(
    /\.select\(\s*["']metadata["']\s*\)/.test(src),
    "must read the existing metadata bag before writing",
  );
  assert(
    /\.update\(\s*\{\s*metadata\s*\}\s*\)/.test(src),
    "must write the merged metadata object back",
  );
  assert(
    /sms_sent\s*:\s*true/.test(src) &&
      /sms_sent_at\s*:/.test(src) &&
      /sms_message_id\s*:\s*smsResult\.message_id/.test(src),
    "merged metadata must carry sms_sent / sms_sent_at / sms_message_id",
  );
});

// --- Reproduce the postgrest-js PromiseLike builder semantics ---------------
// A builder that defines only `then` (resolves to { error }) and has no `.catch`.
function makeBuilder(
  result: { error: unknown },
): PromiseLike<{ error: unknown }> {
  return {
    then<TResult1 = { error: unknown }, TResult2 = never>(
      onfulfilled?:
        | ((value: { error: unknown }) => TResult1 | PromiseLike<TResult1>)
        | null,
      _onrejected?:
        | ((reason: unknown) => TResult2 | PromiseLike<TResult2>)
        | null,
    ): PromiseLike<TResult1 | TResult2> {
      return Promise.resolve(
        onfulfilled ? onfulfilled(result) : (result as never),
      );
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
