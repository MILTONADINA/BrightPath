import {
  assertEquals,
  assertRejects,
} from "https://deno.land/std@0.220.0/assert/mod.ts";
import {
  claimReminderDelivery,
  finalizeReminderClaim,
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
          if (forcedInsertError) {
            return Promise.resolve({ data: null, error: forcedInsertError });
          }
          if (rows.has(row.id)) {
            return Promise.resolve({
              data: null,
              error: { code: "23505", message: "duplicate key" },
            });
          }
          rows.set(row.id, { ...row });
          return Promise.resolve({ data: null, error: null });
        },
        update(values: Record<string, unknown>) {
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
              Object.assign(row, values);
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

  assertEquals(result, { claimed: true, id });
  assertEquals(fake.rows.get(id)?.status, "pending");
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

  await finalizeReminderClaim(fake.client, claim.id, CLAIM.tenant_id, "sent");

  assertEquals(fake.rows.get(claim.id)?.status, "sent");
  assertEquals(typeof fake.rows.get(claim.id)?.sent_at, "string");
});
