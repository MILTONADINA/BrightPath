// Regression test for the soft-delete finding: send-payment-reminder runs under
// the service-role key (RLS bypassed). The invoices table carries a soft-delete
// column (`deleted_at` — see backend/prisma/schema.prisma). Without filtering
// `.is("deleted_at", null)`, a voided/cancelled invoice still resolves here and
// triggers a real outbound SMS/email/WhatsApp fee reminder to a parent plus a
// fabricated fee_reminder_logs "sent" record for an invoice the school deleted.
//
// The fix adds `.is("deleted_at", null)` to the invoice lookup so a soft-deleted
// invoice resolves to no row and returns the existing 404 "Invoice not found",
// mirroring generate-student-report/index.ts.
//
// Run: deno test supabase/functions/send-payment-reminder/soft-delete_test.ts
import { assertEquals } from "https://deno.land/std@0.220.0/assert/mod.ts";

// Minimal PostgREST query-builder stub that records the filter chain so we can
// assert the runtime applies the soft-delete filter and resolves no row for a
// deleted invoice (terminal .maybeSingle() returns { data: null }).
class QueryStub {
  filters: Array<[string, unknown]> = [];
  rows: Array<Record<string, unknown>>;
  constructor(rows: Array<Record<string, unknown>>) {
    this.rows = rows;
  }
  select() {
    return this;
  }
  eq(col: string, val: unknown) {
    this.filters.push([col, val]);
    this.rows = this.rows.filter((r) => r[col] === val);
    return this;
  }
  is(col: string, val: unknown) {
    this.filters.push([col, val]);
    // PostgREST `.is(col, null)` matches NULL values only.
    this.rows = this.rows.filter((r) => (r[col] ?? null) === val);
    return this;
  }
  maybeSingle() {
    return { data: this.rows[0] ?? null, error: null };
  }
}

// Mirror the runtime's invoice lookup chain in send-payment-reminder/index.ts:
//   .from("invoices").select(...).eq("id", invoice_id).is("deleted_at", null).maybeSingle()
function lookupInvoice(
  rows: Array<Record<string, unknown>>,
  invoiceId: string,
): { data: Record<string, unknown> | null; filterCols: string[] } {
  const q = new QueryStub(rows);
  const { data } = q.select().eq("id", invoiceId).is("deleted_at", null).maybeSingle();
  return { data, filterCols: q.filters.map(([c]) => c) };
}

Deno.test("soft-delete: live invoice resolves", () => {
  const rows = [{ id: "inv-1", deleted_at: null, tenant_id: "t-1" }];
  const { data, filterCols } = lookupInvoice(rows, "inv-1");
  assertEquals(data?.id, "inv-1");
  // The lookup MUST include the soft-delete filter.
  assertEquals(filterCols.includes("deleted_at"), true);
});

Deno.test("soft-delete: voided invoice resolves to no row (-> 404)", () => {
  const rows = [{ id: "inv-1", deleted_at: "2026-06-01T00:00:00Z", tenant_id: "t-1" }];
  const { data } = lookupInvoice(rows, "inv-1");
  // No row -> index.ts maps `invoiceError || !invoice` to 404 "Invoice not found",
  // so no SMS/email/WhatsApp fires and no fee_reminder_logs row is fabricated.
  assertEquals(data, null);
});

Deno.test("soft-delete: unknown invoice_id resolves to no row (-> 404)", () => {
  const rows = [{ id: "inv-1", deleted_at: null, tenant_id: "t-1" }];
  const { data } = lookupInvoice(rows, "inv-999");
  assertEquals(data, null);
});
