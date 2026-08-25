import {
  assert,
  assertEquals,
  assertRejects,
} from "https://deno.land/std@0.220.0/assert/mod.ts";

import {
  buildInvoiceReservationKey,
  buildInvoiceReservationRow,
  completeInvoiceGeneration,
  INVOICE_RESERVATION_PENDING,
  reserveInvoiceGeneration,
} from "./invoice-reservation.ts";

function memoryStore() {
  const rows = new Map<
    string,
    {
      response: unknown;
      statusCode: number | null;
      expiresAt: string;
    }
  >();
  const deps = {
    async insert(key: string) {
      if (rows.has(key)) return { error: { code: "23505" } };
      rows.set(key, {
        response: INVOICE_RESERVATION_PENDING,
        statusCode: 102,
        expiresAt: new Date(Date.now() + 60_000).toISOString(),
      });
      await Promise.resolve();
      return { error: null };
    },
    async select(key: string) {
      const row = rows.get(key);
      return {
        data: row
          ? {
            response: row.response,
            status_code: row.statusCode,
            expires_at: row.expiresAt,
          }
          : null,
        error: null,
      };
    },
    async takeoverExpired(
      key: string,
      cutoffIso: string,
      nextExpiryIso: string,
      legacyNullMarker: boolean,
    ) {
      const row = rows.get(key);
      const markerMatches = legacyNullMarker
        ? row?.response == null && row?.statusCode == null
        : (row?.response as { __idempotencyPending?: boolean } | undefined)
              ?.__idempotencyPending === true && row?.statusCode === 102;
      if (!row || !markerMatches || row.expiresAt > cutoffIso) {
        return { data: [], error: null };
      }
      rows.set(key, {
        response: INVOICE_RESERVATION_PENDING,
        statusCode: 102,
        expiresAt: nextExpiryIso,
      });
      return { data: [{ key }], error: null };
    },
    async complete(key: string, response: unknown, statusCode: number) {
      const row = rows.get(key);
      if (
        !row ||
        (row.response as { __idempotencyPending?: boolean })
            ?.__idempotencyPending !== true
      ) return { data: [], error: null };
      rows.set(key, { ...row, response, statusCode });
      return { data: [{ key }], error: null };
    },
  };
  return { deps, rows };
}

Deno.test("reservation rows use the classifiable pending sentinel", () => {
  const row = buildInvoiceReservationRow("key", "tenant", 0);
  assertEquals(row.response, INVOICE_RESERVATION_PENDING);
  assertEquals(row.status_code, 102);
  assertEquals(
    row.expires_at,
    new Date(24 * 60 * 60 * 1000).toISOString(),
  );
});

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

Deno.test("different plan instances in one tenant-period have independent reservations", async () => {
  const { deps, rows } = memoryStore();
  const common = {
    tenantId: "tenant-1",
    periodStart: "2026-07-01",
    periodEnd: "2026-07-31",
  };
  const firstKey = buildInvoiceReservationKey({
    ...common,
    planInstanceId: "plan-instance-1",
  });
  const secondKey = buildInvoiceReservationKey({
    ...common,
    planInstanceId: "plan-instance-2",
  });

  assert(firstKey !== secondKey);
  assertEquals(
    await Promise.all([
      reserveInvoiceGeneration(deps, firstKey),
      reserveInvoiceGeneration(deps, secondKey),
    ]),
    [{ status: "reserved" }, { status: "reserved" }],
  );
  assertEquals(rows.size, 2);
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

Deno.test("expired pending and legacy-null reservations are recoverable", async () => {
  for (const legacy of [false, true]) {
    const { deps, rows } = memoryStore();
    const key = `subscription-invoice:expired:${legacy}`;
    rows.set(key, {
      response: legacy ? null : INVOICE_RESERVATION_PENDING,
      statusCode: legacy ? null : 102,
      expiresAt: "2026-08-01T00:00:00.000Z",
    });

    assertEquals(
      await reserveInvoiceGeneration(
        deps,
        key,
        Date.parse("2026-08-02T00:00:00.000Z"),
      ),
      { status: "reserved" },
    );
    assertEquals(
      rows.get(key)?.expiresAt,
      "2026-08-03T00:00:00.000Z",
    );
    assertEquals(rows.get(key)?.response, INVOICE_RESERVATION_PENDING);
  }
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
