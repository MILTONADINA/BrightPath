import {
  assert,
  assertEquals,
  assertRejects,
} from "https://deno.land/std@0.220.0/assert/mod.ts";

import {
  buildInvoiceReservationKey,
  completeInvoiceGeneration,
  reserveInvoiceGeneration,
} from "./invoice-reservation.ts";

function memoryStore() {
  const rows = new Map<
    string,
    { response: unknown; statusCode: number | null }
  >();
  const deps = {
    async insert(key: string) {
      if (rows.has(key)) return { error: { code: "23505" } };
      rows.set(key, { response: null, statusCode: null });
      await Promise.resolve();
      return { error: null };
    },
    async select(key: string) {
      const row = rows.get(key);
      return {
        data: row
          ? { response: row.response, status_code: row.statusCode }
          : null,
        error: null,
      };
    },
    async complete(key: string, response: unknown, statusCode: number) {
      const row = rows.get(key);
      if (!row || row.response !== null) return { data: [], error: null };
      rows.set(key, { response, statusCode });
      return { data: [{ key }], error: null };
    },
  };
  return { deps, rows };
}

Deno.test("same plan instance and period has one concurrent invoice reservation winner", async () => {
  const { deps, rows } = memoryStore();
  const key = buildInvoiceReservationKey({
    tenantId: "tenant-1",
    planInstanceId: "plan-instance-1",
    periodStart: "2026-07-01",
    periodEnd: "2026-07-31",
  });

  const outcomes = await Promise.all([
    reserveInvoiceGeneration(deps, key),
    reserveInvoiceGeneration(deps, key),
  ]);
  assertEquals(
    outcomes.map((outcome) => outcome.status).sort(),
    ["in_flight", "reserved"],
  );
  assertEquals(rows.size, 1);
});

Deno.test("completed invoice reservation replays the first response", async () => {
  const { deps } = memoryStore();
  const key = "subscription-invoice:test";
  assertEquals((await reserveInvoiceGeneration(deps, key)).status, "reserved");
  await completeInvoiceGeneration(deps, key, 200, {
    success: true,
    invoice: { id: "invoice-1" },
  });

  assertEquals(await reserveInvoiceGeneration(deps, key), {
    status: "cached",
    statusCode: 200,
    response: { success: true, invoice: { id: "invoice-1" } },
  });
});

Deno.test("completion must match the open reservation", async () => {
  const { deps } = memoryStore();
  await assertRejects(
    () => completeInvoiceGeneration(deps, "missing", 200, {}),
    Error,
    "matched no open reservation",
  );
});

Deno.test("handler claims the logical invoice before its existing-row read", async () => {
  const source = await Deno.readTextFile(
    new URL("./index.ts", import.meta.url),
  );
  const reserveAt = source.indexOf("reserveInvoiceGeneration(");
  const readAt = source.indexOf("findExistingOpenInvoice(", reserveAt);
  assertEquals(reserveAt >= 0 && readAt > reserveAt, true);
  assertEquals(source.includes("completeInvoiceGeneration("), true);
});

Deno.test("tenant-wide invoice generation excludes organization-scoped roles", async () => {
  const source = await Deno.readTextFile(
    new URL("./index.ts", import.meta.url),
  );
  const roleQueryAt = source.indexOf('.from("user_roles")');
  const scopeAt = source.indexOf(
    '.is("organization_id", null)',
    roleQueryAt,
  );
  const roleGateAt = source.indexOf("const FINANCE_ADMIN_ROLES", roleQueryAt);

  assert(roleQueryAt >= 0, "the handler must read canonical user_roles");
  assert(
    scopeAt > roleQueryAt && scopeAt < roleGateAt,
    "a school-scoped role must be filtered out before tenant-wide billing auth",
  );
});
