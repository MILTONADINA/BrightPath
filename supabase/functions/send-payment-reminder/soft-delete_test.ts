// Regression test for the soft-delete finding: send-payment-reminder runs under
// the service-role key (RLS bypassed). The invoices table carries a soft-delete
// column (`deleted_at` — see backend/prisma/schema.prisma). Without filtering
// `.is("deleted_at", null)`, a voided/cancelled invoice still resolves here and
// triggers a real outbound SMS/email/WhatsApp fee reminder to a parent plus a
// fabricated fee_reminder_logs "sent" record for an invoice the school deleted.
//
// This exercises the REAL lookup — fetchReminderInvoice() from
// reminder-dispatch.ts, the function index.ts calls — against an injected
// PostgREST-faithful client, so deleting `.is("deleted_at", null)` from the
// runtime turns these tests RED. (The previous version of this file
// re-implemented the chain, including the filter it claimed to pin, and so only
// ever asserted that the test called its own stub.)
//
// Run:
//   deno test --no-lock --no-check --allow-all \
//     supabase/functions/send-payment-reminder/soft-delete_test.ts
import {
  assert,
  assertEquals,
} from "https://deno.land/std@0.220.0/assert/mod.ts";

import {
  fetchReminderInvoice,
  type InvoiceQueryClient,
  REMINDER_INVOICE_SELECT,
} from "./reminder-dispatch.ts";

type Row = Record<string, unknown>;

/**
 * PostgREST-faithful query-builder stub. It applies each filter to the row set
 * the way the database would, and records the chain, so the assertions below
 * describe the DATABASE's behaviour rather than the test's own arithmetic.
 */
class QueryStub {
  filters: Array<[string, string, unknown]> = [];
  selected: string | null = null;
  rows: Row[];

  constructor(rows: Row[]) {
    this.rows = [...rows];
  }

  select(columns: string) {
    this.selected = columns;
    return this;
  }

  eq(col: string, val: unknown) {
    this.filters.push(["eq", col, val]);
    this.rows = this.rows.filter((r) => r[col] === val);
    return this;
  }

  is(col: string, val: unknown) {
    this.filters.push(["is", col, val]);
    // PostgREST `.is(col, null)` matches NULL values only.
    this.rows = this.rows.filter((r) => (r[col] ?? null) === val);
    return this;
  }

  maybeSingle() {
    return Promise.resolve({ data: this.rows[0] ?? null, error: null });
  }
}

class ClientStub {
  tables: string[] = [];
  builder: QueryStub;

  constructor(private readonly rows: Row[]) {
    this.builder = new QueryStub(rows);
  }

  from(table: string) {
    this.tables.push(table);
    this.builder = new QueryStub(this.rows);
    return this.builder;
  }
}

function client(rows: Row[]): {
  stub: ClientStub;
  asClient: InvoiceQueryClient;
} {
  const stub = new ClientStub(rows);
  return { stub, asClient: stub as unknown as InvoiceQueryClient };
}

const LIVE_INVOICE: Row = {
  id: "inv-1",
  deleted_at: null,
  tenant_id: "t-1",
  student_id: "stu-1",
  total_amount: "1500.00",
  currency: "NGN",
};

const VOIDED_INVOICE: Row = {
  ...LIVE_INVOICE,
  deleted_at: "2026-06-01T00:00:00Z",
};

Deno.test("soft-delete: a live invoice resolves through the real lookup", async () => {
  const { stub, asClient } = client([LIVE_INVOICE]);
  const { data, error } = await fetchReminderInvoice(asClient, "inv-1");

  assertEquals(error, null);
  assertEquals(data?.id, "inv-1");
  assertEquals(stub.tables, ["invoices"]);
});

Deno.test("soft-delete: the runtime lookup applies .is('deleted_at', null)", async () => {
  const { stub, asClient } = client([LIVE_INVOICE]);
  await fetchReminderInvoice(asClient, "inv-1");

  assert(
    stub.builder.filters.some(([op, col, val]) =>
      op === "is" && col === "deleted_at" && val === null
    ),
    "fetchReminderInvoice must filter soft-deleted invoices with .is('deleted_at', null)",
  );
});

Deno.test("soft-delete: a voided invoice resolves to no row (-> 404)", async () => {
  const { asClient } = client([VOIDED_INVOICE]);
  const { data } = await fetchReminderInvoice(asClient, "inv-1");

  // No row -> index.ts maps `invoiceError || !invoice` to 404 "Invoice not
  // found", so no SMS/email/WhatsApp fires and no fee_reminder_logs row is
  // fabricated for an invoice the school deleted.
  assertEquals(
    data,
    null,
    "a soft-deleted invoice must never reach the send path",
  );
});

Deno.test("soft-delete: a live sibling is still reachable when a voided row exists", async () => {
  const { asClient } = client([
    VOIDED_INVOICE,
    { ...LIVE_INVOICE, id: "inv-2" },
  ]);

  assertEquals((await fetchReminderInvoice(asClient, "inv-1")).data, null);
  assertEquals(
    (await fetchReminderInvoice(asClient, "inv-2")).data?.id,
    "inv-2",
  );
});

Deno.test("soft-delete: an unknown invoice_id resolves to no row (-> 404)", async () => {
  const { asClient } = client([LIVE_INVOICE]);
  const { data } = await fetchReminderInvoice(asClient, "inv-999");
  assertEquals(data, null);
});

Deno.test("soft-delete: the projection keeps the invoice's own ISO-4217 currency", () => {
  // 54-country platform: the reminder message must quote the invoice's stored
  // currency, so the lookup has to select it (a dropped column silently
  // collapses every tenant to the KES fallback).
  for (
    const column of [
      "currency",
      "total_amount",
      "amount_paid",
      "tenant_id",
      "organization_id",
    ]
  ) {
    assert(
      REMINDER_INVOICE_SELECT.includes(column),
      `the reminder invoice projection must select ${column}`,
    );
  }
});
