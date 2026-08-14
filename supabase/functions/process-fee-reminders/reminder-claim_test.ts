import {
  assert,
  assertEquals,
  assertNotEquals,
  assertRejects,
} from "https://deno.land/std@0.220.0/assert/mod.ts";
import {
  claimReminderDelivery,
  finalizeReminderClaim,
  releaseReminderClaim,
  reminderClaimId,
} from "./reminder-claim.ts";

type StoredRow = Record<string, unknown> & { id: string; status: string };
type IdempotencyRow = Record<string, unknown> & { key: string };

interface FakeOptions {
  forcedFeeInsertError?: unknown;
  attemptLookupError?: unknown;
  attemptWriteError?: unknown;
}

function matches(
  row: Record<string, unknown>,
  filters: Array<[string, unknown]>,
): boolean {
  return filters.every(([column, value]) =>
    typeof value === "function"
      ? (value as (candidate: unknown) => boolean)(row[column])
      : row[column] === value
  );
}

function makeClient(
  initial: StoredRow[] = [],
  options: FakeOptions = {},
) {
  const rows = new Map(initial.map((row) => [row.id, { ...row }]));
  const idempotencyRows = new Map<string, IdempotencyRow>();
  const operations: string[] = [];
  let attemptReads = 0;
  let attemptWrites = 0;

  const feeTable = {
    insert(row: StoredRow) {
      let result: { data: Record<string, unknown> | null; error: unknown };
      if (options.forcedFeeInsertError) {
        result = { data: null, error: options.forcedFeeInsertError };
      } else if (rows.has(row.id)) {
        result = {
          data: null,
          error: { code: "23505", message: "duplicate key" },
        };
      } else {
        rows.set(row.id, { ...row });
        operations.push(`fee:insert:${row.id}`);
        result = {
          data: { id: row.id, updated_at: row.updated_at },
          error: null,
        };
      }
      return {
        select(_columns: string) {
          return { single: () => Promise.resolve(result) };
        },
      };
    },
    select(_columns: string) {
      const filters: Array<[string, unknown]> = [];
      const query = {
        eq(column: string, value: unknown) {
          filters.push([column, value]);
          return query;
        },
        maybeSingle() {
          const row = [...rows.values()].find((candidate) =>
            matches(candidate, filters)
          );
          return Promise.resolve({
            data: row ? { ...row } : null,
            error: null,
          });
        },
      };
      return query;
    },
    update(values: Record<string, unknown>) {
      const filters: Array<[string, unknown]> = [];
      const query = {
        eq(column: string, value: unknown) {
          filters.push([column, value]);
          return query;
        },
        lt(column: string, value: string) {
          filters.push([
            column,
            (candidate: unknown) => String(candidate) < value,
          ]);
          return query;
        },
        select(_columns: string) {
          return query;
        },
        maybeSingle() {
          const row = [...rows.values()].find((candidate) =>
            matches(candidate, filters)
          );
          if (!row) return Promise.resolve({ data: null, error: null });
          Object.assign(row, values);
          operations.push(`fee:update:${String(values.status ?? "unknown")}`);
          return Promise.resolve({
            data: { id: row.id, updated_at: row.updated_at },
            error: null,
          });
        },
      };
      return query;
    },
    delete() {
      const filters: Array<[string, unknown]> = [];
      const query = {
        eq(column: string, value: unknown) {
          filters.push([column, value]);
          return query;
        },
        select(_columns: string) {
          return query;
        },
        maybeSingle() {
          const row = [...rows.values()].find((candidate) =>
            matches(candidate, filters)
          );
          if (!row) return Promise.resolve({ data: null, error: null });
          rows.delete(row.id);
          operations.push(`fee:delete:${row.id}`);
          return Promise.resolve({ data: { id: row.id }, error: null });
        },
      };
      return query;
    },
  };

  const idempotencyTable = {
    insert(row: IdempotencyRow) {
      if (idempotencyRows.has(row.key)) {
        return Promise.resolve({
          data: null,
          error: { code: "23505", message: "duplicate key" },
        });
      }
      idempotencyRows.set(row.key, { ...row });
      return Promise.resolve({ data: [{ key: row.key }], error: null });
    },
    upsert(row: IdempotencyRow, _options: { onConflict: string }) {
      if (row.key.startsWith("fee-reminder-attempt:")) {
        attemptWrites += 1;
        if (options.attemptWriteError) {
          return Promise.resolve({
            data: null,
            error: options.attemptWriteError,
          });
        }
        operations.push(
          `attempt:${String((row.response as Record<string, unknown>).state)}`,
        );
      }
      idempotencyRows.set(row.key, { ...row });
      return Promise.resolve({ data: [row], error: null });
    },
    select(_columns: string) {
      const filters: Array<[string, unknown]> = [];
      const query = {
        eq(column: string, value: unknown) {
          filters.push([column, value]);
          return query;
        },
        maybeSingle() {
          const row = [...idempotencyRows.values()].find((candidate) =>
            matches(candidate, filters)
          );
          if (
            filters.some(([, value]) =>
              String(value).startsWith("fee-reminder-attempt:")
            )
          ) {
            attemptReads += 1;
            if (options.attemptLookupError) {
              return Promise.resolve({
                data: null,
                error: options.attemptLookupError,
              });
            }
          }
          return Promise.resolve({
            data: row ? { ...row } : null,
            error: null,
          });
        },
      };
      return query;
    },
    delete() {
      const filters: Array<[string, unknown]> = [];
      const query = {
        eq(column: string, value: unknown) {
          filters.push([column, value]);
          return query;
        },
        lt(column: string, value: string) {
          filters.push([
            column,
            (candidate: unknown) => String(candidate) < value,
          ]);
          return query;
        },
        select(_columns: string) {
          const matched = [...idempotencyRows.values()].filter((candidate) =>
            matches(candidate, filters)
          );
          for (const row of matched) idempotencyRows.delete(row.key);
          return Promise.resolve({
            data: matched.map((row) => ({ key: row.key })),
            error: null,
          });
        },
      };
      return query;
    },
  };

  const client = {
    from(table: string) {
      if (table === "fee_reminder_logs") return feeTable;
      if (table === "idempotency_keys") return idempotencyTable;
      throw new Error(`unexpected table ${table}`);
    },
  };
  return {
    client,
    rows,
    idempotencyRows,
    operations,
    get attemptReads() {
      return attemptReads;
    },
    get attemptWrites() {
      return attemptWrites;
    },
  };
}

const CLAIM = {
  tenant_id: "11111111-1111-1111-1111-111111111111",
  rule_id: "22222222-2222-2222-2222-222222222222",
  invoice_id: "33333333-3333-3333-3333-333333333333",
  student_id: "44444444-4444-4444-4444-444444444444",
  channel: "sms",
  claim_date: "2026-07-31",
};

function seedAttempt(
  fake: ReturnType<typeof makeClient>,
  reminderId: string,
  deliveryKey: string,
  state: "prepared" | "failed",
) {
  fake.idempotencyRows.set(`fee-reminder-attempt:${reminderId}`, {
    key: `fee-reminder-attempt:${reminderId}`,
    method: "STATE",
    path: "/functions/v1/process-fee-reminders#delivery-attempt",
    response: { delivery_key: deliveryKey, state },
    tenant_id: CLAIM.tenant_id,
    expires_at: "2026-08-02T00:00:00.000Z",
  });
}

Deno.test("concurrent reminder attempts atomically reserve exactly one delivery", async () => {
  const fake = makeClient();
  const [first, second] = await Promise.all([
    claimReminderDelivery(fake.client, CLAIM),
    claimReminderDelivery(fake.client, CLAIM),
  ]);

  const winners = [first, second].filter((result) => result.claimed);
  const losers = [first, second].filter((result) => !result.claimed);
  assertEquals(winners.length, 1);
  assertEquals(losers.length, 1);
  assertEquals(fake.rows.size, 1);
  assertEquals(winners[0].delivery_key, winners[0].id);
  assertEquals(losers[0].delivery_key, null);
});

Deno.test("the logical reminder id is stable for one invoice/day", async () => {
  assertEquals(
    await reminderClaimId(CLAIM),
    await reminderClaimId({ ...CLAIM }),
  );
});

Deno.test("the first legitimate attempt uses the stable logical key", async () => {
  const fake = makeClient();
  const result = await claimReminderDelivery(
    fake.client,
    CLAIM,
    Date.parse("2026-07-31T10:00:00.000Z"),
  );

  assertEquals(result.claimed, true);
  assertEquals(result.delivery_key, result.id);
  assertEquals(fake.rows.size, 1);
  assertEquals(fake.attemptWrites, 0);
});

Deno.test("a definite failed delivery gets one fresh provider key on reclaim", async () => {
  const firstNow = Date.parse("2026-07-31T10:00:00.000Z");
  const fake = makeClient();
  const first = await claimReminderDelivery(fake.client, CLAIM, firstNow);
  assert(first.claimed);
  await finalizeReminderClaim(
    fake.client,
    first.id,
    CLAIM.tenant_id,
    "failed",
    first.lease_token,
    first.delivery_key,
    firstNow + 1_000,
  );

  const retry = await claimReminderDelivery(
    fake.client,
    CLAIM,
    firstNow + 2_000,
  );
  assert(retry.claimed);
  assertNotEquals(retry.delivery_key, first.delivery_key);
  assert(
    retry.delivery_key.startsWith(`${first.id}:attempt:`),
    "retry key must retain the tagged logical reminder identity",
  );
  assertEquals(fake.rows.size, 1);
  assertEquals(fake.rows.get(first.id)?.status, "pending");
  assertEquals(fake.attemptWrites, 2);
  assertEquals(
    fake.idempotencyRows.get(`fee-reminder-attempt:${first.id}`)?.response,
    { delivery_key: retry.delivery_key, state: "prepared" },
  );
});

Deno.test("a crash after retry preparation reuses that unused key", async () => {
  const id = await reminderClaimId(CLAIM);
  const failedAt = "2026-07-31T10:00:00.000Z";
  const preparedKey = `${id}:attempt:prepared-before-crash`;
  const fake = makeClient([{
    id,
    tenant_id: CLAIM.tenant_id,
    status: "failed",
    updated_at: failedAt,
  }]);
  seedAttempt(fake, id, preparedKey, "prepared");

  const result = await claimReminderDelivery(
    fake.client,
    CLAIM,
    Date.parse("2026-07-31T10:01:00.000Z"),
  );

  assertEquals(result, {
    claimed: true,
    id,
    lease_token: "2026-07-31T10:01:00.000Z",
    delivery_key: preparedKey,
  });
  assertEquals(fake.rows.get(id)?.status, "pending");
  assertEquals(fake.attemptWrites, 1);
});

Deno.test("a released retry remains usable after recipient contact is added", async () => {
  const firstNow = Date.parse("2026-07-31T10:00:00.000Z");
  const fake = makeClient();
  const first = await claimReminderDelivery(fake.client, CLAIM, firstNow);
  assert(first.claimed);
  await finalizeReminderClaim(
    fake.client,
    first.id,
    CLAIM.tenant_id,
    "failed",
    first.lease_token,
    first.delivery_key,
    firstNow + 1_000,
  );
  const retry = await claimReminderDelivery(
    fake.client,
    CLAIM,
    firstNow + 2_000,
  );
  assert(retry.claimed);
  await releaseReminderClaim(
    fake.client,
    retry.id,
    CLAIM.tenant_id,
    retry.lease_token,
  );

  const afterContactAdded = await claimReminderDelivery(
    fake.client,
    CLAIM,
    firstNow + 3_000,
  );

  assertEquals(afterContactAdded.delivery_key, retry.delivery_key);
  assertNotEquals(afterContactAdded.delivery_key, first.delivery_key);
  assertEquals(fake.rows.size, 1);
  assertEquals(fake.rows.get(first.id)?.status, "pending");
  assertEquals(fake.attemptWrites, 2);
});

Deno.test("a stale initial attempt keeps its key and cannot duplicate delivery", async () => {
  const id = await reminderClaimId(CLAIM);
  const fake = makeClient([{
    id,
    tenant_id: CLAIM.tenant_id,
    status: "pending",
    updated_at: "2026-07-31T11:49:59.000Z",
  }]);

  const result = await claimReminderDelivery(
    fake.client,
    CLAIM,
    Date.parse("2026-07-31T12:00:00.000Z"),
  );

  assertEquals(result, {
    claimed: true,
    id,
    lease_token: "2026-07-31T12:00:00.000Z",
    delivery_key: id,
  });
  assertEquals(fake.rows.size, 1);
  assertEquals(fake.attemptWrites, 0);
});

Deno.test("a stale retry keeps the prepared key and cannot duplicate delivery", async () => {
  const id = await reminderClaimId(CLAIM);
  const retryKey = `${id}:attempt:retry-that-may-have-sent`;
  const fake = makeClient([{
    id,
    tenant_id: CLAIM.tenant_id,
    status: "pending",
    updated_at: "2026-07-31T11:49:59.000Z",
  }]);
  seedAttempt(fake, id, retryKey, "prepared");

  const result = await claimReminderDelivery(
    fake.client,
    CLAIM,
    Date.parse("2026-07-31T12:00:00.000Z"),
  );

  assertEquals(result.delivery_key, retryKey);
  assertEquals(result.lease_token, "2026-07-31T12:00:00.000Z");
  assertEquals(fake.rows.size, 1);
  assertEquals(fake.attemptReads, 1);
  assertEquals(fake.attemptWrites, 0);
});

Deno.test("a fresh pending lease remains locked without touching attempt state", async () => {
  const id = await reminderClaimId(CLAIM);
  const fake = makeClient([{
    id,
    tenant_id: CLAIM.tenant_id,
    status: "pending",
    updated_at: "2026-07-31T11:59:00.000Z",
  }]);

  assertEquals(
    await claimReminderDelivery(
      fake.client,
      CLAIM,
      Date.parse("2026-07-31T12:00:00.000Z"),
    ),
    { claimed: false, id, lease_token: null, delivery_key: null },
  );
  assertEquals(fake.rows.get(id)?.updated_at, "2026-07-31T11:59:00.000Z");
  assertEquals(fake.attemptReads, 0);
  assertEquals(fake.attemptWrites, 0);
});

Deno.test("terminal sent and uncertain rows are both preserved", async () => {
  const id = await reminderClaimId(CLAIM);
  const sent = makeClient([{
    id,
    tenant_id: CLAIM.tenant_id,
    status: "sent",
    updated_at: "2026-07-31T10:00:00.000Z",
  }]);
  const uncertain = makeClient([{
    id,
    tenant_id: CLAIM.tenant_id,
    status: "uncertain",
    updated_at: "2026-07-31T10:00:00.000Z",
  }]);
  const nowMs = Date.parse("2026-07-31T12:00:00.000Z");

  const outcomes = await Promise.all([
    claimReminderDelivery(sent.client, CLAIM, nowMs),
    claimReminderDelivery(uncertain.client, CLAIM, nowMs),
  ]);

  assertEquals(outcomes, [
    { claimed: false, id, lease_token: null, delivery_key: null },
    { claimed: false, id, lease_token: null, delivery_key: null },
  ]);
  assertEquals(sent.rows.get(id)?.status, "sent");
  assertEquals(uncertain.rows.get(id)?.status, "uncertain");
});

Deno.test("an expired lease owner cannot finalize or rewrite the winning attempt", async () => {
  const firstNow = Date.parse("2026-07-31T11:00:00.000Z");
  const fake = makeClient();
  const first = await claimReminderDelivery(fake.client, CLAIM, firstNow);
  const second = await claimReminderDelivery(
    fake.client,
    CLAIM,
    firstNow + 11 * 60 * 1000,
  );
  assert(first.claimed && second.claimed);

  await assertRejects(
    () =>
      finalizeReminderClaim(
        fake.client,
        first.id,
        CLAIM.tenant_id,
        "failed",
        first.lease_token,
        first.delivery_key,
        firstNow + 12 * 60 * 1000,
      ),
    Error,
    "matched no pending row",
  );
  assertEquals(fake.attemptWrites, 0);
  await finalizeReminderClaim(
    fake.client,
    second.id,
    CLAIM.tenant_id,
    "sent",
    second.lease_token,
    second.delivery_key,
    firstNow + 13 * 60 * 1000,
  );
  assertEquals(fake.rows.get(first.id)?.status, "sent");
  assertEquals(fake.attemptWrites, 0);
});

Deno.test("an expired lease owner cannot release a reclaimed claim", async () => {
  const firstNow = Date.parse("2026-07-31T11:00:00.000Z");
  const fake = makeClient();
  const first = await claimReminderDelivery(fake.client, CLAIM, firstNow);
  const second = await claimReminderDelivery(
    fake.client,
    CLAIM,
    firstNow + 11 * 60 * 1000,
  );
  assert(first.claimed && second.claimed);

  await assertRejects(
    () =>
      releaseReminderClaim(
        fake.client,
        first.id,
        CLAIM.tenant_id,
        first.lease_token,
      ),
    Error,
    "matched no owned pending row",
  );
  await releaseReminderClaim(
    fake.client,
    second.id,
    CLAIM.tenant_id,
    second.lease_token,
  );
  assertEquals(fake.rows.has(first.id), false);
  assertEquals(fake.rows.size, 0);
});

Deno.test("reservation database errors fail closed before provider dispatch", async () => {
  const fake = makeClient([], {
    forcedFeeInsertError: { code: "08006", message: "connection reset" },
  });

  await assertRejects(
    () => claimReminderDelivery(fake.client, CLAIM),
    Error,
    "fee reminder reservation failed",
  );
  assertEquals(fake.rows.size, 0);
  assertEquals(fake.attemptWrites, 0);
});

Deno.test("attempt-state read failure leaves a failed reminder closed", async () => {
  const id = await reminderClaimId(CLAIM);
  const fake = makeClient([{
    id,
    tenant_id: CLAIM.tenant_id,
    status: "failed",
    updated_at: "2026-07-31T10:00:00.000Z",
  }], {
    attemptLookupError: { message: "attempt store unavailable" },
  });

  await assertRejects(
    () => claimReminderDelivery(fake.client, CLAIM),
    Error,
    "attempt store unavailable",
  );
  assertEquals(fake.rows.get(id)?.status, "failed");
  assertEquals(fake.attemptReads, 1);
  assertEquals(fake.attemptWrites, 0);
});

Deno.test("attempt-state write failure never reopens a failed reminder", async () => {
  const id = await reminderClaimId(CLAIM);
  const fake = makeClient([{
    id,
    tenant_id: CLAIM.tenant_id,
    status: "failed",
    updated_at: "2026-07-31T10:00:00.000Z",
  }], {
    attemptWriteError: { message: "attempt write rejected" },
  });

  await assertRejects(
    () => claimReminderDelivery(fake.client, CLAIM),
    Error,
    "attempt write rejected",
  );
  assertEquals(fake.rows.get(id)?.status, "failed");
  assertEquals(fake.attemptWrites, 1);
  assertEquals(
    fake.operations.filter((operation) => operation.startsWith("fee:update")),
    [],
  );
});

Deno.test("failed finalization records the exact consumed key before reopening eligibility", async () => {
  const nowMs = Date.parse("2026-07-31T10:00:00.000Z");
  const fake = makeClient();
  const claim = await claimReminderDelivery(fake.client, CLAIM, nowMs);
  assert(claim.claimed);

  await finalizeReminderClaim(
    fake.client,
    claim.id,
    CLAIM.tenant_id,
    "failed",
    claim.lease_token,
    claim.delivery_key,
    nowMs + 1_000,
  );

  assertEquals(fake.rows.get(claim.id)?.status, "failed");
  assertEquals(
    fake.idempotencyRows.get(`fee-reminder-attempt:${claim.id}`)?.response,
    { delivery_key: claim.delivery_key, state: "failed" },
  );
  assertEquals(
    fake.operations.slice(-2),
    ["attempt:failed", "fee:update:failed"],
  );
});

Deno.test("successful finalization records delivery without manufacturing retry state", async () => {
  const nowMs = Date.parse("2026-07-31T10:00:00.000Z");
  const fake = makeClient();
  const claim = await claimReminderDelivery(fake.client, CLAIM, nowMs);
  assert(claim.claimed);

  await finalizeReminderClaim(
    fake.client,
    claim.id,
    CLAIM.tenant_id,
    "sent",
    claim.lease_token,
    claim.delivery_key,
    nowMs + 1_000,
  );

  assertEquals(fake.rows.get(claim.id)?.status, "sent");
  assertEquals(fake.rows.get(claim.id)?.sent_at, "2026-07-31T10:00:01.000Z");
  assertEquals(fake.attemptWrites, 0);
  assertEquals(fake.rows.size, 1);
});
