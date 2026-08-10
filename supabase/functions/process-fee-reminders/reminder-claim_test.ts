import {
  assertEquals,
  assertRejects,
} from "https://deno.land/std@0.220.0/assert/mod.ts";
import {
  claimReminderDelivery,
  finalizeReminderClaim,
  releaseReminderClaim,
  reminderClaimId,
} from "./reminder-claim.ts";

type StoredRow = Record<string, unknown> & { id: string; status: string };

function makeClient(initial: StoredRow[] = [], forcedInsertError?: unknown) {
  const rows = new Map(initial.map((row) => [row.id, { ...row }]));
  const client = {
    from(table: string) {
      assertEquals(table, "fee_reminder_logs");
      return {
        insert(row: StoredRow) {
          let result: { data: Record<string, unknown> | null; error: unknown };
          if (forcedInsertError) {
            result = { data: null, error: forcedInsertError };
          } else if (rows.has(row.id)) {
            result = {
              data: null,
              error: { code: "23505", message: "duplicate key" },
            };
          } else {
            rows.set(row.id, { ...row });
            result = {
              data: { id: row.id, updated_at: row.updated_at },
              error: null,
            };
          }
          return {
            select(_columns: string) {
              return {
                single: () => Promise.resolve(result),
              };
            },
          };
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
                filters.every(([column, value]) =>
                  typeof value === "function"
                    ? value(candidate[column])
                    : candidate[column] === value
                )
              );
              if (!row) return Promise.resolve({ data: null, error: null });
              Object.assign(row, values);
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
                filters.every(([column, value]) => candidate[column] === value)
              );
              if (!row) return Promise.resolve({ data: null, error: null });
              rows.delete(row.id);
              return Promise.resolve({ data: { id: row.id }, error: null });
            },
          };
          return query;
        },
      };
    },
  };
  return { client, rows };
}

const CLAIM = {
  tenant_id: "11111111-1111-1111-1111-111111111111",
  rule_id: "22222222-2222-2222-2222-222222222222",
  invoice_id: "33333333-3333-3333-3333-333333333333",
  student_id: "44444444-4444-4444-4444-444444444444",
  channel: "sms",
  claim_date: "2026-07-31",
};

Deno.test("concurrent reminder attempts atomically reserve exactly one delivery", async () => {
  const fake = makeClient();
  const [first, second] = await Promise.all([
    claimReminderDelivery(fake.client, CLAIM),
    claimReminderDelivery(fake.client, CLAIM),
  ]);

  assertEquals([first.claimed, second.claimed].sort(), [false, true]);
  assertEquals(fake.rows.size, 1);
});

Deno.test("the reminder reservation id is stable for one invoice/day", async () => {
  assertEquals(
    await reminderClaimId(CLAIM),
    await reminderClaimId({ ...CLAIM }),
  );
});

Deno.test("a failed delivery row can be atomically reclaimed by a later run", async () => {
  const id = await reminderClaimId(CLAIM);
  const fake = makeClient([{
    id,
    tenant_id: CLAIM.tenant_id,
    status: "failed",
  }]);

  const result = await claimReminderDelivery(fake.client, CLAIM);

  assertEquals(result.claimed, true);
  assertEquals(typeof result.lease_token, "string");
  assertEquals(fake.rows.get(id)?.status, "pending");
});

Deno.test("a stale pending lease is atomically reclaimed after worker termination", async () => {
  const id = await reminderClaimId(CLAIM);
  const nowMs = Date.parse("2026-07-31T12:00:00.000Z");
  const fake = makeClient([{
    id,
    tenant_id: CLAIM.tenant_id,
    status: "pending",
    updated_at: "2026-07-31T11:49:59.000Z",
  }]);

  const result = await claimReminderDelivery(fake.client, CLAIM, nowMs);

  assertEquals(result.claimed, true);
  assertEquals(result.lease_token, "2026-07-31T12:00:00.000Z");
  assertEquals(fake.rows.get(id)?.updated_at, result.lease_token);
});

Deno.test("a fresh pending lease remains locked against overlapping workers", async () => {
  const id = await reminderClaimId(CLAIM);
  const nowMs = Date.parse("2026-07-31T12:00:00.000Z");
  const fake = makeClient([{
    id,
    tenant_id: CLAIM.tenant_id,
    status: "pending",
    updated_at: "2026-07-31T11:59:00.000Z",
  }]);

  assertEquals(
    await claimReminderDelivery(fake.client, CLAIM, nowMs),
    { claimed: false, id, lease_token: null },
  );
  assertEquals(fake.rows.get(id)?.updated_at, "2026-07-31T11:59:00.000Z");
});

Deno.test("an expired lease owner cannot finalize a reclaimed claim", async () => {
  const firstNow = Date.parse("2026-07-31T11:00:00.000Z");
  const fake = makeClient();
  const first = await claimReminderDelivery(fake.client, CLAIM, firstNow);
  const second = await claimReminderDelivery(
    fake.client,
    CLAIM,
    firstNow + 11 * 60 * 1000,
  );

  await assertRejects(
    () =>
      finalizeReminderClaim(
        fake.client,
        first.id,
        CLAIM.tenant_id,
        "sent",
        first.lease_token,
      ),
    Error,
    "matched no pending row",
  );
  await finalizeReminderClaim(
    fake.client,
    second.id,
    CLAIM.tenant_id,
    "sent",
    second.lease_token,
  );
  assertEquals(fake.rows.get(first.id)?.status, "sent");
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
});

Deno.test("reservation database errors fail closed before provider dispatch", async () => {
  const fake = makeClient([], { code: "08006", message: "connection reset" });

  await assertRejects(
    () => claimReminderDelivery(fake.client, CLAIM),
    Error,
    "fee reminder reservation failed",
  );
});

Deno.test("finalizing the winning claim records the real delivery result", async () => {
  const fake = makeClient();
  const claim = await claimReminderDelivery(fake.client, CLAIM);

  await finalizeReminderClaim(
    fake.client,
    claim.id,
    CLAIM.tenant_id,
    "sent",
    claim.lease_token,
  );

  assertEquals(fake.rows.get(claim.id)?.status, "sent");
  assertEquals(typeof fake.rows.get(claim.id)?.sent_at, "string");
});
