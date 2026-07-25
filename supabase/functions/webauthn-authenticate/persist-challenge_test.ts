// Regression test for the R78 challenge-persistence gap: the
// webauthn_challenges upsert/insert was UNCHECKED while the handler returned
// 200 with credential-request options. supabase-js RESOLVES with { error } and
// never throws, so a failed write silently passed — the client then ran
// navigator.credentials.get() against a challenge that was never stored, and
// webauthn-verify-auth (which looks the challenge up via storedCred.user_id)
// could NEVER verify the assertion: passkey login dead with no visible cause.
//
// The fix routes the write through persistAuthChallenge, which inspects
// { error } and THROWS on failure so the handler's catch returns 500 —
// the client retries instead of receiving unverifiable options. Re-issuing is
// safe: the known-user upsert is idempotent on the (user_id, type) primary key
// (migration 20260620130000_create_webauthn_tables.sql) and discoverable-path
// rows are keyed by a fresh random uuid.
//
// Run: deno test --no-lock --no-check --allow-all supabase/functions/webauthn-authenticate/persist-challenge_test.ts
import {
  assert,
  assertEquals,
  assertRejects,
} from "https://deno.land/std@0.220.0/assert/mod.ts";
import { persistAuthChallenge } from "./index.ts";

const RECORD = {
  challenge: "Y2hhbGxlbmdl",
  type: "authentication",
  user_id: "user-1" as string | null,
  expires_at: "2026-07-25T06:05:00.000Z",
};

function makeClient(
  opts: {
    upsertError?: { message: string } | null;
    insertError?: { message: string } | null;
  } = {},
) {
  const ops: { method: string; row: Record<string, unknown> }[] = [];
  const client = {
    from(table: string) {
      assertEquals(table, "webauthn_challenges");
      return {
        upsert(row: Record<string, unknown>) {
          ops.push({ method: "upsert", row });
          return Promise.resolve({ data: null, error: opts.upsertError ?? null });
        },
        insert(row: Record<string, unknown>) {
          ops.push({ method: "insert", row });
          return Promise.resolve({ data: null, error: opts.insertError ?? null });
        },
      };
    },
  };
  return { client, ops };
}

Deno.test("known user: a confirmed upsert resolves and stores under the real profile id", async () => {
  const { client, ops } = makeClient();
  await persistAuthChallenge(client, RECORD, "user-1");
  assertEquals(ops.length, 1);
  assertEquals(ops[0].method, "upsert");
  assertEquals(ops[0].row.user_id, "user-1");
  assertEquals(ops[0].row.challenge, RECORD.challenge);
});

Deno.test("known user: a resolved { error } on the upsert THROWS (handler 500) instead of passing silently", async () => {
  const { client } = makeClient({
    upsertError: { message: "permission denied for table webauthn_challenges" },
  });
  await assertRejects(
    () => persistAuthChallenge(client, RECORD, "user-1"),
    Error,
    "webauthn_challenges upsert failed for user user-1",
  );
});

Deno.test("discoverable path: inserts a temp challenge under a fresh uuid", async () => {
  const { client, ops } = makeClient();
  await persistAuthChallenge(client, { ...RECORD, user_id: null }, null);
  assertEquals(ops.length, 1);
  assertEquals(ops[0].method, "insert");
  assertEquals(ops[0].row.temp_challenge, true);
  assert(
    typeof ops[0].row.user_id === "string" && ops[0].row.user_id.length > 0,
    "temp challenge must be keyed by a generated uuid",
  );
});

Deno.test("discoverable path: a resolved { error } on the insert THROWS instead of passing silently", async () => {
  const { client } = makeClient({
    insertError: { message: "relation does not exist" },
  });
  await assertRejects(
    () => persistAuthChallenge(client, { ...RECORD, user_id: null }, null),
    Error,
    "webauthn_challenges temp-challenge insert failed",
  );
});

Deno.test("the handler awaits the checked persistence before returning options", async () => {
  const src = await Deno.readTextFile(new URL("./index.ts", import.meta.url));
  assert(
    src.includes("await persistAuthChallenge(supabase, challengeRecord, userId)"),
    "handler must route challenge persistence through the checked helper",
  );
});
