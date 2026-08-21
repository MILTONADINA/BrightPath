import { neutralizeSpreadsheetValue } from "@/lib/spreadsheet-safe";
import type { InvoiceExportRow } from "@/types/database";

/**
 * Group rows by their own ISO-4217 code so no exported total ever spans two
 * denominations. A NULL/absent column means the schema default (KES), which is
 * what `invoices.currency String? @default("KES")` says — not "unknown".
 */
export function groupByCurrency<T extends { currency?: string | null }>(
  rows: T[],
): Array<[string, T[]]> {
  const byCode = new Map<string, T[]>();
  for (const row of rows) {
    const code = (row.currency || "KES").toUpperCase();
    const bucket = byCode.get(code);
    if (bucket) bucket.push(row);
    else byCode.set(code, [row]);
  }
  return [...byCode.entries()].sort(([a], [b]) => a.localeCompare(b));
}

interface WorkbookInput {
  invoiceRows: InvoiceExportRow[];
  collectibleInvoiceRows: InvoiceExportRow[];
  invoiceData: Record<string, unknown>[];
  paymentData: Record<string, unknown>[];
}

/**
 * Build the finance report workbook.
 *
 * The Summary sheet is PER DENOMINATION. It used to reduce over every invoice
 * regardless of currency and emit one "Total Expected", which for a tenant
 * holding both KES and NGN rows is a quantity of no currency at all — printed
 * as the school's expected income. The invoice/payment sheets gained a
 * Currency column for the same reason: a spreadsheet is read far away from any
 * UI that could supply the unit.
 */
export async function buildFinanceWorkbook({
  invoiceRows,
  collectibleInvoiceRows,
  invoiceData,
  paymentData,
}: WorkbookInput) {
  const ExcelJS = await import("exceljs");
  const workbook = new ExcelJS.Workbook();

  const summaryWs = workbook.addWorksheet("Summary");
  summaryWs.addRow(["Metric", "Currency", "Value"]);
  summaryWs.addRow(["Total Invoices", "", invoiceRows.length]);
  for (const [code, group] of groupByCurrency(collectibleInvoiceRows)) {
    summaryWs.addRow([
      "Total Expected",
      code,
      group.reduce((sum, inv) => sum + (inv.total_amount || 0), 0),
    ]);
    summaryWs.addRow([
      "Total Outstanding",
      code,
      group.reduce(
        (sum, inv) => sum + ((inv.total_amount || 0) - (inv.amount_paid || 0)),
        0,
      ),
    ]);
  }
  for (const [code, group] of groupByCurrency(invoiceRows)) {
    summaryWs.addRow([
      "Total Collected",
      code,
      group.reduce((sum, inv) => sum + (inv.amount_paid || 0), 0),
    ]);
  }

  const invoicesWs = workbook.addWorksheet("Invoices");
  if (invoiceData.length > 0) {
    invoicesWs.addRow(Object.keys(invoiceData[0]));
    invoiceData.forEach((row) =>
      invoicesWs.addRow(Object.values(row).map(neutralizeSpreadsheetValue)),
    );
  }

  if (paymentData.length > 0) {
    const paymentsWs = workbook.addWorksheet("Payments");
    paymentsWs.addRow(Object.keys(paymentData[0]));
    paymentData.forEach((row) =>
      paymentsWs.addRow(Object.values(row).map(neutralizeSpreadsheetValue)),
    );
  }

  return workbook;
}
