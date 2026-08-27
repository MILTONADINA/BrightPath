import * as ExcelJS from 'exceljs';
import { neutralizeSpreadsheetValue } from '../export/spreadsheet-injection.util';
import {
  isSupportedCurrencyCode,
  normalizeCurrencyCode,
} from '../common/iso-currency';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { minorUnitsFromMoney } from './exact-decimal.helper';

/**
 * The Invoices and Payments sheets of GET /finance/reports/export.
 *
 * WHY THIS EXISTS. Both sheets wrote every row's amount into ONE bare "Amount"
 * column with no unit. `invoices.currency` and `payments.currency` are per-row
 * `VARCHAR(3) DEFAULT 'KES'` columns and this export filters by DATE only — no
 * currency predicate anywhere on the path — so a tenant billing in more than
 * one currency got a single sheet whose Amount column mixed denominations.
 * Anyone who then summed the column (which is the entire point of exporting to
 * Excel) added KES to UGX and got a number that means nothing. A stored NULL
 * is a legacy pre-multi-currency row, i.e. KES.
 */

export const LEGACY_EXPORT_CURRENCY = 'KES';

/** `Decimal` arrives as a string; keep the numeric cell numeric. */
function amountCell(value: unknown): number {
  const minor = minorUnitsFromMoney(value);
  if (
    minor === null ||
    minor > BigInt(Number.MAX_SAFE_INTEGER) ||
    minor < BigInt(Number.MIN_SAFE_INTEGER)
  ) {
    throw new DomainException(
      ErrorCode.VALIDATION_FIELD_INVALID,
      'Finance export row has malformed or unsafe stored money',
      { field: 'amount' },
    );
  }
  // Excel numeric cells are IEEE-754. After proving the exact minor-unit value
  // is inside the safe-integer range, this final conversion is presentation
  // only and cannot merge two different stored cent values.
  return Number(minor) / 100; // justified: exact safe-integer cents converted only for an Excel numeric cell.
}

export function exportRowCurrency(value: unknown): string {
  if (value === null || value === undefined) return LEGACY_EXPORT_CURRENCY;
  if (typeof value === 'string' && isSupportedCurrencyCode(value)) {
    return normalizeCurrencyCode(value);
  }
  throw new DomainException(
    ErrorCode.VALIDATION_FIELD_INVALID,
    'Finance export row has an unsupported stored currency',
    { field: 'currency', value },
  );
}

export interface ExportInvoiceRow {
  created_at?: Date | string | null;
  invoice_number?: string | null;
  total_amount?: unknown;
  currency?: string | null;
  status?: string | null;
  students?: { profiles?: { full_name?: string | null } | null } | null;
}

export interface ExportPaymentRow {
  created_at?: Date | string | null;
  payment_reference?: string | null;
  amount?: unknown;
  currency?: string | null;
  payment_method?: string | null;
  status?: string | null;
  students?: { profiles?: { full_name?: string | null } | null } | null;
}

function studentName(row: {
  students?: { profiles?: { full_name?: string | null } | null } | null;
}): string {
  return neutralizeSpreadsheetValue(row.students?.profiles?.full_name || 'N/A');
}

export function buildFinanceReportWorkbook(
  invoices: readonly ExportInvoiceRow[],
  payments: readonly ExportPaymentRow[],
): ExcelJS.Workbook {
  const workbook = new ExcelJS.Workbook();

  const invoiceSheet = workbook.addWorksheet('Invoices');
  invoiceSheet.columns = [
    { header: 'Date', key: 'date', width: 15 },
    { header: 'Invoice #', key: 'number', width: 20 },
    { header: 'Student', key: 'student', width: 20 },
    { header: 'Amount', key: 'amount', width: 15 },
    // Immediately beside the amount, so a mixed sheet is visible in the
    // spreadsheet itself rather than only to whoever knew to check.
    { header: 'Currency', key: 'currency', width: 10 },
    { header: 'Status', key: 'status', width: 15 },
  ];
  invoices.forEach((inv) => {
    invoiceSheet.addRow({
      // CWE-1236: neutralize formula-injection in user-controlled text cells.
      date: inv.created_at,
      number: neutralizeSpreadsheetValue(inv.invoice_number ?? ''),
      student: studentName(inv),
      amount: amountCell(inv.total_amount),
      currency: exportRowCurrency(inv.currency),
      status: inv.status,
    });
  });

  const paymentSheet = workbook.addWorksheet('Payments');
  paymentSheet.columns = [
    { header: 'Date', key: 'date', width: 15 },
    { header: 'Reference', key: 'ref', width: 20 },
    { header: 'Student', key: 'student', width: 20 },
    { header: 'Amount', key: 'amount', width: 15 },
    { header: 'Currency', key: 'currency', width: 10 },
    { header: 'Method', key: 'method', width: 15 },
    { header: 'Status', key: 'status', width: 15 },
  ];
  payments.forEach((pay) => {
    paymentSheet.addRow({
      date: pay.created_at,
      ref: neutralizeSpreadsheetValue(pay.payment_reference ?? ''),
      student: studentName(pay),
      amount: amountCell(pay.amount),
      currency: exportRowCurrency(pay.currency),
      method: neutralizeSpreadsheetValue(pay.payment_method ?? ''),
      status: pay.status,
    });
  });

  return workbook;
}
