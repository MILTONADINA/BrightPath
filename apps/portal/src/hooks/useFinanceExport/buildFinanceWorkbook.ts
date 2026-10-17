import { neutralizeSpreadsheetValue } from '@/lib/spreadsheet-safe';
import { formatFeeMinorUnits, parseStoredFeeMinorUnits } from '@/lib/fee-currency';
import type { InvoiceExportRow } from '@/types/database';

/**
 * Group rows by their own ISO-4217 code so no exported total ever spans two
 * denominations. A NULL/absent column means the schema default (KES), which is
 * what `invoices.currency String? @default("KES")` says — not "unknown".
 */
export function groupByCurrency<T extends { currency?: string | null }>(
  rows: T[]
): Array<[string, T[]]> {
  const byCode = new Map<string, T[]>();
  for (const row of rows) {
    const code = (row.currency || 'KES').toUpperCase();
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

function sumExactMoney(
  rows: InvoiceExportRow[],
  select: (row: InvoiceExportRow) => string
): string {
  let total = 0n;
  for (const row of rows) {
    const minor = parseStoredFeeMinorUnits(select(row));
    if (minor === null) {
      throw new Error('Finance export contained an invalid exact-money value');
    }
    total += minor;
  }
  return formatFeeMinorUnits(total);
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
  const ExcelJS = await import('exceljs');
  const workbook = new ExcelJS.Workbook();

  const summaryWs = workbook.addWorksheet('Summary');
  summaryWs.addRow(['Metric', 'Currency', 'Value']);
  summaryWs.addRow(['Total Invoices', '', invoiceRows.length]);
  for (const [code, group] of groupByCurrency(collectibleInvoiceRows)) {
    summaryWs.addRow([
      'Total Expected',
      code,
      sumExactMoney(group, (invoice) => invoice.total_amount),
    ]);
    summaryWs.addRow([
      'Total Outstanding',
      code,
      sumExactMoney(group, (invoice) => invoice.balance),
    ]);
  }
  for (const [code, group] of groupByCurrency(invoiceRows)) {
    summaryWs.addRow([
      'Total Collected',
      code,
      sumExactMoney(group, (invoice) => invoice.amount_paid),
    ]);
  }

  const invoicesWs = workbook.addWorksheet('Invoices');
  if (invoiceData.length > 0) {
    invoicesWs.addRow(Object.keys(invoiceData[0]));
    invoiceData.forEach((row) =>
      invoicesWs.addRow(Object.values(row).map(neutralizeSpreadsheetValue))
    );
  }

  if (paymentData.length > 0) {
    const paymentsWs = workbook.addWorksheet('Payments');
    paymentsWs.addRow(Object.keys(paymentData[0]));
    paymentData.forEach((row) =>
      paymentsWs.addRow(Object.values(row).map(neutralizeSpreadsheetValue))
    );
  }

  return workbook;
}
