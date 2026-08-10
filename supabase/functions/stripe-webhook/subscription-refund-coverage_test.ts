import {
  assertEquals,
  assertRejects,
} from "https://deno.land/std@0.220.0/assert/mod.ts";

import {
  deriveSubscriptionInvoiceRefundStatus,
  recomputeSubscriptionInvoiceAfterRefund,
} from "./subscription-refund-coverage.ts";

Deno.test("remaining top-up coverage keeps a fully refunded charge's invoice partial", () => {
  assertEquals(deriveSubscriptionInvoiceRefundStatus(500, 400), "partial");
  assertEquals(deriveSubscriptionInvoiceRefundStatus(500, 0), "refunded");
  assertEquals(deriveSubscriptionInvoiceRefundStatus(500, 500), "paid");
});

function fakeCoverageDb(options: {
  payments?: Array<{ amount: string; currency: string | null }>;
  invoiceCurrency?: string;
  updateError?: { message: string };
}) {
  const filters: Array<{ table: string; column: string; value: unknown }> = [];
  const writes: Array<Record<string, unknown>> = [];
  const db = {
    from(table: string) {
      let values: Record<string, unknown> | null = null;
      const query = {
        select(_columns: string) {
          return query;
        },
        update(next: Record<string, unknown>) {
          values = next;
          writes.push(next);
          return query;
        },
        eq(column: string, value: unknown) {
          filters.push({ table, column, value });
          return query;
        },
        maybeSingle() {
          return Promise.resolve({
            data: {
              id: "inv-1",
              total_amount: "500.00",
              currency: options.invoiceCurrency ?? "USD",
              paid_at: "2026-08-01T00:00:00.000Z",
            },
            error: null,
          });
        },
        // deno-lint-ignore no-explicit-any
        then(resolve: any, reject: any) {
          const result = values
            ? {
              data: options.updateError ? null : [{ id: "inv-1" }],
              error: options.updateError ?? null,
            }
            : { data: options.payments ?? [], error: null };
          return Promise.resolve(result).then(resolve, reject);
        },
      };
      return query;
    },
  };
  return { db, filters, writes };
}

Deno.test("coverage recomputation is tenant-scoped and preserves other payments", async () => {
  const fake = fakeCoverageDb({
    payments: [{ amount: "400.00", currency: "USD" }],
  });
  assertEquals(
    await recomputeSubscriptionInvoiceAfterRefund(
      fake.db,
      "inv-1",
      "tenant-1",
    ),
    "partial",
  );
  assertEquals(fake.writes[0], { status: "partial", paid_at: null });
  assertEquals(
    fake.filters.filter((filter) => filter.column === "tenant_id").length,
    3,
  );
});

Deno.test("coverage recomputation fails closed on mixed currencies", async () => {
  const fake = fakeCoverageDb({
    payments: [{ amount: "400.00", currency: "KES" }],
  });
  await assertRejects(
    () => recomputeSubscriptionInvoiceAfterRefund(fake.db, "inv-1", "tenant-1"),
    Error,
    "currency mismatch",
  );
  assertEquals(fake.writes.length, 0);
});
