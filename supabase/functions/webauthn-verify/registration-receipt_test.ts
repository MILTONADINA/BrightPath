import {
  assert,
  assertEquals,
  assertRejects,
} from "https://deno.land/std@0.220.0/assert/mod.ts";
import {
  completeRegistrationReceipt,
  registeredCredentialDisposition,
  RegistrationReceiptError,
  reserveRegistrationReceipt,
  type RegistrationReceiptPayload,
} from "./registration-receipt.ts";

const payload: RegistrationReceiptPayload = {
  kind: "webauthn_registration_v1",
  user_id: "user-1",
  tenant_id: "tenant-1",
  credential_id: "credential-1",
  challenge: "challenge-1",
  public_key: "attestation-1",
  counter: 7,
  name: "Laptop passkey",
};

function fakeDb() {
  const receipts: Record<string, Record<string, unknown>> = {};
  const credentials: Record<string, unknown>[] = [];

  return {
    receipts,
    credentials,
    from(table: string) {
      let action: "read" | "insert" | "update" = "read";
      let inserted: Record<string, unknown> = {};
      let updated: Record<string, unknown> = {};
      const filters: Record<string, unknown> = {};
      const chain = {
        select(_columns: string) {
          if (action === "update") {
            const row = receipts[String(filters.key)];
            if (
              row && Object.entries(filters).every(([key, value]) =>
                row[key] === value
              )
            ) {
              Object.assign(row, updated);
              return Promise.resolve({ data: [{ key: row.key }], error: null });
            }
            return Promise.resolve({ data: [], error: null });
          }
          return chain;
        },
        eq(column: string, value: unknown) {
          filters[column] = value;
          return chain;
        },
        insert(row: Record<string, unknown>) {
          action = "insert";
          inserted = row;
          return chain;
        },
        update(row: Record<string, unknown>) {
          action = "update";
          updated = row;
          return chain;
        },
        maybeSingle() {
          if (action === "insert") {
            if (receipts[String(inserted.key)]) {
              return Promise.resolve({
                data: null,
                error: { code: "23505", message: "duplicate" },
              });
            }
            receipts[String(inserted.key)] = { ...inserted };
            return Promise.resolve({
              data: { key: inserted.key },
              error: null,
            });
          }
          const rows = table === "idempotency_keys"
            ? Object.values(receipts)
            : credentials;
          const row = rows.find((candidate) =>
            Object.entries(filters).every(([key, value]) =>
              candidate[key] === value
            )
          );
          return Promise.resolve({ data: row ?? null, error: null });
        },
      };
      return chain;
    },
  };
}

Deno.test("an exact registration retry reuses one immutable pending receipt", async () => {
  const db = fakeDb();
  const first = await reserveRegistrationReceipt({
    db,
    payload,
    nowMs: Date.parse("2026-08-24T20:00:00Z"),
  });
  const retry = await reserveRegistrationReceipt({
    db,
    payload,
    nowMs: Date.parse("2026-08-24T20:01:00Z"),
  });

  assert(first.created);
  assertEquals(retry.created, false);
  assertEquals(retry.key, first.key);
  assertEquals(Object.keys(db.receipts).length, 1);
  assertEquals(db.receipts[first.key].status_code, 102);
});

Deno.test("a changed credential cannot claim an existing registration receipt", async () => {
  const db = fakeDb();
  await reserveRegistrationReceipt({ db, payload });
  await assertRejects(
    () =>
      reserveRegistrationReceipt({
        db,
        payload: { ...payload, credential_id: "attacker-credential" },
      }),
    RegistrationReceiptError,
    "does not match",
  );
});

Deno.test("a committed exact credential completes and recovers the receipt", async () => {
  const db = fakeDb();
  const receipt = await reserveRegistrationReceipt({ db, payload });
  db.credentials.push({
    user_id: payload.user_id,
    tenant_id: payload.tenant_id,
    credential_id: payload.credential_id,
    public_key: payload.public_key,
  });
  assertEquals(
    await registeredCredentialDisposition({ db, payload }),
    "exact",
  );
  await completeRegistrationReceipt({ db, receipt });
  assertEquals(db.receipts[receipt.key].status_code, 200);

  const replay = await reserveRegistrationReceipt({ db, payload });
  assert(replay.completed);
});

Deno.test("registration wiring reserves before challenge consumption and supports exact client retry", async () => {
  const [handler, portal] = await Promise.all([
    Deno.readTextFile(new URL("./index.ts", import.meta.url)),
    Deno.readTextFile(
      new URL("../../../apps/portal/src/lib/auth/passkey.ts", import.meta.url),
    ),
  ]);
  assert(
    handler.indexOf("reserveRegistrationReceipt({") <
      handler.indexOf("consumeChallengeBeforeCommit("),
  );
  assert(handler.includes("registeredCredentialDisposition({"));
  assert(portal.includes("retryPasskeyRegistrationVerification"));
});
