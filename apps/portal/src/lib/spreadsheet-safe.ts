/**
 * Spreadsheet / CSV formula-injection neutralization.
 *
 * A string cell beginning with one of `= + - @` or a leading TAB (0x09) /
 * carriage-return (0x0d) is treated as an executable formula by Excel,
 * LibreOffice Calc, Google Sheets, etc. when the victim opens the file.
 * The standard mitigation (OWASP) is to prefix such a value with a single
 * quote so the engine renders it as literal text.
 *
 * Only STRING cells are touched. Numbers, dates, booleans, null/undefined and
 * any other type pass through unchanged so we never corrupt real data.
 */

const DANGEROUS_LEADING = /^[=+\-@\t\r]/;

export function neutralizeSpreadsheetValue<T>(value: T): T | string {
  if (typeof value === "string" && DANGEROUS_LEADING.test(value)) {
    return `'${value}`;
  }
  return value;
}

/**
 * Neutralize every value of a keyed row object (used when ExcelJS reads cells
 * by column key rather than positionally).
 */
export function neutralizeSpreadsheetRow<T extends Record<string, unknown>>(
  row: T
): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const key of Object.keys(row)) {
    out[key] = neutralizeSpreadsheetValue(row[key]);
  }
  return out;
}
