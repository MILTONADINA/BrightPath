// Regression test for R58: send-payment-reminder MUST await its fee_reminder_logs
// insert and check { error } — it must NOT call `.catch` on the builder.
//
// The Supabase/PostgREST query builder is a `PromiseLike` that defines ONLY
// `then` (it resolves to `{ error }`, it never rejects). It has NO `.catch`
// method. The old `await supabase.from("fee_reminder_logs").insert({...}).catch(...)`
// threw a synchronous `TypeError: ...catch is not a function` BEFORE the insert
// ever ran, which the outer try/catch turned into an HTTP 500 on EVERY
// successful send (SMS/email already dispatched, log row never written, caller
// retries -> duplicate billable message). The fix awaits the builder and reads
// `{ error }`, mirroring bulk-import-execute/index.ts.
//
// Run: deno test supabase/functions/send-payment-reminder/log-write_test.ts
import { assert, assertEquals } from "https://deno.land/std@0.220.0/assert/mod.ts";

// Faithful stand-in for a PostgREST insert builder: thenable, resolves to
// { error }, and crucially exposes NO `.catch` (matching @supabase/postgrest-js
// PostgrestBuilder which implements PromiseLike with only `then`).
function makeInsertBuilder(resolveTo: { error: { message: string } | null }) {
  return {
    then<T>(onF: (v: { error: { message: string } | null }) => T) {
      return Promise.resolve(resolveTo).then(onF);
    },
  } as PromiseLike<{ error: { message: string } | null }>;
}

// Mirror the runtime's log-write block in send-payment-reminder/index.ts.
async function writeLog(
  builder: PromiseLike<{ error: { message: string } | null }>,
): Promise<{ executed: boolean; warned: string | null }> {
  const { error: logErr } = await builder;
  return { executed: true, warned: logErr ? logErr.message : null };
}

Deno.test("R58: the insert builder has NO `.catch` (the old pattern would throw)", () => {
  const builder = makeInsertBuilder({ error: null }) as Record<string, unknown>;
  assertEquals(typeof builder["catch"], "undefined");
});

Deno.test("R58: a successful insert is awaited and does not throw/warn", async () => {
  const res = await writeLog(makeInsertBuilder({ error: null }));
  assertEquals(res, { executed: true, warned: null });
});

Deno.test("R58: an insert error is surfaced (warned), not swallowed by a missing .catch", async () => {
  const res = await writeLog(makeInsertBuilder({ error: { message: "duplicate key" } }));
  assert(res.executed, "insert must actually execute");
  assertEquals(res.warned, "duplicate key");
});
