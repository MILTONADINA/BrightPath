// Regression test for R58: send-payment-reminder MUST await its fee_reminder_logs
// insert and check { error } — it must NOT call `.catch` on the builder.
//
// The Supabase/PostgREST query builder is a `PromiseLike` that defines ONLY
// `then` (it resolves to `{ error }`, it never rejects). It has NO `.catch`
// method. The old `await supabase.from("fee_reminder_logs").insert({...}).catch(...)`
// threw a synchronous `TypeError: ...catch is not a function` BEFORE the insert
// ever ran, which the outer try/catch turned into an HTTP 500 on EVERY
// successful send (SMS/email already dispatched, log row never written, caller
// retries -> duplicate billable message).
//
// This exercises the REAL write — writeReminderLog() / buildReminderLogPayload()
// from reminder-dispatch.ts, the functions index.ts calls — against an injected
// client whose insert builder is a bare thenable with NO `.catch`. Reintroducing
// `.catch`, dropping the await, or adding a phantom column turns these tests
// RED. (The previous version re-implemented both the write and the payload
// builder and could not fail.)
//
// Run:
//   deno test --no-lock --no-check --allow-all \
//     supabase/functions/send-payment-reminder/log-write_test.ts
import {
  assert,
  assertEquals,
} from "https://deno.land/std@0.220.0/assert/mod.ts";

import {
  buildReminderLogPayload,
  FEE_REMINDER_LOGS_TABLE,
  type FeeReminderLogRow,
  type LogInsertClient,
  writeReminderLog,
} from "./reminder-dispatch.ts";

type InsertResult = { error: { message: string } | null };

/**
 * Faithful stand-in for the PostgREST client: `insert()` returns a thenable that
 * resolves to `{ error }` and exposes NO `.catch` (matching
 * @supabase/postgrest-js PostgrestBuilder, which implements PromiseLike with
 * only `then`). Any `.catch()` in the runtime is therefore a real TypeError
 * here, exactly as it was in production.
 */
class LogClientStub {
  tables: string[] = [];
  inserted: FeeReminderLogRow[] = [];

  constructor(private readonly resolveTo: InsertResult = { error: null }) {}

  from(table: string) {
    this.tables.push(table);
    const self = this;
    return {
      insert(payload: FeeReminderLogRow) {
        self.inserted.push(payload);
        // Deliberately `then`-only: no catch, no finally.
        return {
          then<T>(onFulfilled: (value: InsertResult) => T) {
            return Promise.resolve(self.resolveTo).then(onFulfilled);
          },
        } as PromiseLike<InsertResult>;
      },
    };
  }

  get asClient(): LogInsertClient {
    return this as unknown as LogInsertClient;
  }
}

const PAYLOAD_ARGS = {
  tenantId: "tenant-1",
  invoiceId: "invoice-1",
  studentId: "student-1",
  channel: "sms" as const,
};

Deno.test("R58: the runtime insert builder exposes NO `.catch`", () => {
  const stub = new LogClientStub();
  const builder = stub.from(FEE_REMINDER_LOGS_TABLE).insert(
    buildReminderLogPayload({ ...PAYLOAD_ARGS, outcome: "delivered" }),
  ) as unknown as Record<string, unknown>;

  assertEquals(typeof builder["then"], "function");
  assertEquals(typeof builder["catch"], "undefined");
});

Deno.test("R58: a successful write is awaited, executes, and reports no error", async () => {
  const stub = new LogClientStub({ error: null });
  const payload = buildReminderLogPayload({
    ...PAYLOAD_ARGS,
    outcome: "delivered",
  });

  const err = await writeReminderLog(stub.asClient, payload);

  assertEquals(err, null);
  assertEquals(stub.tables, [FEE_REMINDER_LOGS_TABLE]);
  assertEquals(stub.inserted, [payload], "the insert must actually execute");
});

Deno.test("R58: an insert error is surfaced, not swallowed and not thrown", async () => {
  const stub = new LogClientStub({ error: { message: "duplicate key" } });

  const err = await writeReminderLog(
    stub.asClient,
    buildReminderLogPayload({ ...PAYLOAD_ARGS, outcome: "delivered" }),
  );

  assertEquals(stub.inserted.length, 1, "insert must actually execute");
  assertEquals(err?.message, "duplicate key");
});

Deno.test("REGRESSION: handler never acknowledges a lost reminder audit row", async () => {
  const source = await Deno.readTextFile(
    new URL("./index.ts", import.meta.url),
  );
  assert(
    /if \(logErr\)[\s\S]{0,600}Reminder delivery could not be recorded[\s\S]{0,300}status: 503/
      .test(
        source,
      ),
    "a resolved fee_reminder_logs insert error must remain retryable",
  );
});

// The real fee_reminder_logs columns (backend/prisma/schema.prisma). A `message`
// key is NOT among them — including it made PostgREST reject the row (42703) and
// silently produced no audit record on every manual reminder.
const FEE_REMINDER_LOGS_COLUMNS = new Set([
  "id",
  "tenant_id",
  "rule_id",
  "invoice_id",
  "student_id",
  "guardian_id",
  "channel",
  "status",
  "sent_at",
  "created_at",
  "updated_at",
]);

Deno.test("log payload contains ONLY real fee_reminder_logs columns (no phantom `message`)", () => {
  for (const outcome of ["delivered", "failed", "uncertain"] as const) {
    const payload = buildReminderLogPayload({
      ...PAYLOAD_ARGS,
      outcome,
    }) as unknown as Record<string, unknown>;

    assertEquals(
      Object.prototype.hasOwnProperty.call(payload, "message"),
      false,
      "payload must NOT include a `message` key — the column does not exist",
    );
    for (const key of Object.keys(payload)) {
      assert(
        FEE_REMINDER_LOGS_COLUMNS.has(key),
        `unknown fee_reminder_logs column in insert: ${key}`,
      );
    }
  }
});

Deno.test("log payload carries the tenant, invoice, student and channel it was sent for", () => {
  const payload = buildReminderLogPayload({
    tenantId: "tenant-9",
    invoiceId: "invoice-9",
    studentId: "student-9",
    channel: "whatsapp",
    outcome: "delivered",
  });

  assertEquals(payload.tenant_id, "tenant-9");
  assertEquals(payload.invoice_id, "invoice-9");
  assertEquals(payload.student_id, "student-9");
  assertEquals(payload.channel, "whatsapp");
});

Deno.test("log payload records sent_at only when delivered", () => {
  const nowIso = "2026-06-01T10:00:00.000Z";

  const sent = buildReminderLogPayload({
    ...PAYLOAD_ARGS,
    outcome: "delivered",
    nowIso,
  });
  assertEquals(sent.status, "sent");
  assertEquals(sent.sent_at, nowIso, "delivered rows carry sent_at");
  assertEquals(sent.created_at, nowIso);

  const failed = buildReminderLogPayload({
    ...PAYLOAD_ARGS,
    outcome: "failed",
    nowIso,
  });
  assertEquals(failed.status, "failed");
  assertEquals(failed.sent_at, null, "failed rows carry sent_at=null");
  assertEquals(failed.created_at, nowIso);

  const uncertain = buildReminderLogPayload({
    ...PAYLOAD_ARGS,
    outcome: "uncertain",
    nowIso,
  });
  assertEquals(uncertain.status, "uncertain");
  assertEquals(uncertain.sent_at, null);
});

Deno.test("log payload normalises a missing student_id to null, never undefined", () => {
  // PostgREST drops undefined keys; an explicit null keeps the column present.
  const payload = buildReminderLogPayload({
    tenantId: "tenant-1",
    invoiceId: "invoice-1",
    studentId: undefined,
    channel: "email",
    outcome: "failed",
  });
  assertEquals(payload.student_id, null);
  assert("student_id" in payload);
});
