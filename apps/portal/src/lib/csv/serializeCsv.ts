import { neutralizeSpreadsheetValue } from '@/lib/spreadsheet-safe';

/** Encode one spreadsheet-safe RFC-4180 field. */
export function encodeCsvCell(value: unknown): string {
  const safe = String(neutralizeSpreadsheetValue(value ?? ''));
  return /[",\r\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}

/** Serialize rows with CRLF record separators as required by RFC-4180. */
export function serializeCsvRows(rows: ReadonlyArray<ReadonlyArray<unknown>>): string {
  return rows.map((row) => row.map(encodeCsvCell).join(',')).join('\r\n');
}
