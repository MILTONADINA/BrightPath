import {
  assert,
  assertEquals,
} from "https://deno.land/std@0.220.0/assert/mod.ts";
import { toSafeReportData } from "./report-projection.ts";

Deno.test("fee collection contains only live completed cash net of partial refunds", () => {
  const report = toSafeReportData("fee_collection", [
    {
      status: "completed",
      deleted_at: null,
      amount: "500.00",
      currency: "KES",
      metadata: {
        refunded_amount: "75.00",
        manual_refunded_amount: "25.00",
      },
      created_at: "2026-08-01T10:00:00Z",
    },
    { status: "pending", deleted_at: null, amount: "900.00" },
    { status: "failed", deleted_at: null, amount: "800.00" },
    { status: "completed", deleted_at: "2026-08-02", amount: "700.00" },
    { status: "refunded", deleted_at: null, amount: "600.00" },
  ]);

  assertEquals(report, [{
    student: "Unknown",
    amount: "400.00",
    currency: "KES",
    // A calendar DAY: the Date column used to print the raw recording instant,
    // which is neither the column the report is filtered by nor a date.
    date: "2026-08-01",
  }]);
});

Deno.test("financial summary excludes draft, cancelled, refunded, and deleted invoice face values", () => {
  const report = toSafeReportData("financial", [
    {
      status: "pending",
      deleted_at: null,
      total_amount: "1000",
      amount_paid: "250",
      currency: "KES",
    },
    {
      status: "paid",
      deleted_at: null,
      total_amount: "400",
      amount_paid: "400",
      currency: "KES",
    },
    {
      status: "draft",
      deleted_at: null,
      total_amount: "900",
      amount_paid: "0",
    },
    {
      status: "cancelled",
      deleted_at: null,
      total_amount: "800",
      amount_paid: "0",
    },
    {
      status: "refunded",
      deleted_at: null,
      total_amount: "700",
      amount_paid: "0",
    },
    {
      status: "overdue",
      deleted_at: "2026-08-02",
      total_amount: "600",
      amount_paid: "0",
    },
  ]);

  assertEquals(report, [{
    currency: "KES",
    total_invoices: 2,
    total_amount: "1400.00",
    total_paid: "650.00",
    outstanding: "750.00",
  }]);
});

Deno.test("finance report source has no 100-row truncation", async () => {
  const source = await Deno.readTextFile(
    new URL("./index.ts", import.meta.url),
  );
  assert(
    !source.includes(".limit(100)"),
    "fee collection must not silently omit cash after row 100",
  );
  assert(source.includes("parseFinanceReportFilters(filters)"));
  assert(source.match(/financeReportPageLoader\(/g)?.length === 2);
  assert(source.includes('reportType: "fee_collection"'));
  assert(source.includes('reportType: "financial"'));
  assert(source.includes("startDate: filters.startDate"));
  assert(source.includes("endDate: filters.endDate"));
});
