import {
  assert,
  assertEquals,
  assertRejects,
} from "https://deno.land/std@0.220.0/assert/mod.ts";
import {
  completeOtpVerificationReceipt,
  findOtpVerificationReceipt,
  OtpVerificationReceiptError,
  type OtpVerificationReceiptPayload,
  reconcileOtpVerification,
  reserveOtpVerificationReceipt,
} from "./verification-receipt.ts";
import { handleSendEmailOtp } from "../send-email-otp/index.ts";
import { handleVerifyEmailOtp } from "./index.ts";
import {
  assertRefusedWithoutSend,
  jsonPost,
  observeRetired,
} from "../_shared/testing/retired-email-harness.ts";

const payload: OtpVerificationReceiptPayload = {
  kind: "email_otp_verification_v1",
  operation_id: "11111111-1111-4111-8111-111111111111",
  verification_id: "22222222-2222-4222-8222-222222222222",
  email: "learner@example.test",
  otp_hash: "hash-314159",
};

function fakeDb() {
  const receipts: Record<string, Record<string, unknown>> = {};
  return {
    receipts,
    from(table: string) {
      if (table !== "idempotency_keys") throw new Error(`wrong table ${table}`);
      let action: "read" | "insert" | "update" = "read";
      let inserted: Record<string, unknown> = {};
      let updated: Record<string, unknown> = {};
      const filters: Record<string, unknown> = {};
      const chain = {
        select(_columns: string) {
          if (action === "update") {
            const row = receipts[String(filters.key)];
            if (
              row &&
              Object.entries(filters).every(([key, value]) =>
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
          const row = Object.values(receipts).find((candidate) =>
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

Deno.test("an exact OTP operation retry reuses one immutable pending receipt", async () => {
  const db = fakeDb();
  const first = await reserveOtpVerificationReceipt({ db, payload });
  const retry = await reserveOtpVerificationReceipt({ db, payload });

  assert(first.created);
  assertEquals(retry.created, false);
  assertEquals(retry.key, first.key);
  assertEquals(Object.keys(db.receipts).length, 1);
});

Deno.test("a distinct operation cannot inherit a consumed OTP receipt", async () => {
  const db = fakeDb();
  await reserveOtpVerificationReceipt({ db, payload });
  await assertRejects(
    () =>
      reserveOtpVerificationReceipt({
        db,
        payload: {
          ...payload,
          operation_id: "33333333-3333-4333-8333-333333333333",
        },
      }),
    OtpVerificationReceiptError,
    "different verification operation",
  );
});

Deno.test("a pending receipt reconciles a prior consume and becomes replayable", async () => {
  const db = fakeDb();
  const receipt = await reserveOtpVerificationReceipt({ db, payload });
  let consumed = 0;
  const result = await reconcileOtpVerification({
    receipt,
    loadOtp: () =>
      Promise.resolve({
        id: payload.verification_id,
        used: true,
        expires_at: new Date(Date.now() + 60_000).toISOString(),
      }),
    consumeOtp: () => {
      consumed += 1;
      return Promise.resolve(true);
    },
    complete: () => completeOtpVerificationReceipt({ db, receipt }),
  });

  assertEquals(result, "verified");
  assertEquals(consumed, 0);
  const replay = await findOtpVerificationReceipt({ db, payload });
  assertEquals(replay?.completed, true);
});

Deno.test("a pending receipt consumes an unexpired OTP before completion", async () => {
  const db = fakeDb();
  const receipt = await reserveOtpVerificationReceipt({ db, payload });
  const calls: string[] = [];
  const result = await reconcileOtpVerification({
    receipt,
    loadOtp: () =>
      Promise.resolve({
        id: payload.verification_id,
        used: false,
        expires_at: new Date(Date.now() + 60_000).toISOString(),
      }),
    consumeOtp: (_otp, _nowIso) => {
      calls.push("consume");
      return Promise.resolve(true);
    },
    complete: async () => {
      calls.push("complete");
      await completeOtpVerificationReceipt({ db, receipt });
    },
  });

  assertEquals(result, "verified");
  assertEquals(calls, ["consume", "complete"]);
});

Deno.test("retired verify/send handlers consume and issue no OTP receipts", async () => {
  const [verify, send] = await Promise.all([
    Deno.readTextFile(new URL("./index.ts", import.meta.url)),
    Deno.readTextFile(new URL("../send-email-otp/index.ts", import.meta.url)),
  ]);
  // verify-email-otp is retired: NestJS /auth/verification/verify owns the
  // challenge. Replaces the former active-wiring assertions (receipt reserved
  // before consumption, verification_id/operation_id bound): the entrypoint now
  // wires none of the receipt path and answers the fixed 410 with no effect.
  assertEquals(verify.includes("reserveOtpVerificationReceipt("), false);
  assertEquals(verify.includes("finishReceiptVerification("), false);
  assertEquals(verify.includes("verification_id"), false);
  assertEquals(verify.includes("operation_id"), false);
  const verifyOutcome = await observeRetired(
    handleVerifyEmailOtp,
    jsonPost("https://edge.test/verify-email-otp", {
      email: "user@example.test",
      code: "123456",
    }),
  );
  assertRefusedWithoutSend(verifyOutcome, "/auth/verification/verify");
  // send-email-otp is retired: it no longer issues the verification_id this
  // handler consumes (replaces the former
  // `send.includes("verification_id: otpRowId")` assertion). It must answer the
  // fixed 410 refusal and make no OTP write or delivery.
  assertEquals(send.includes("verification_id: otpRowId"), false);
  const outcome = await observeRetired(
    handleSendEmailOtp,
    jsonPost("https://edge.test/send-email-otp", {
      email: "user@example.test",
    }),
  );
  assertRefusedWithoutSend(outcome, "/auth/verification/generate");
});
