import {
  isSupportedCurrencyCode,
  normalizeCurrencyCode,
} from "@/lib/fee-currency";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const ISO_DATE_TIME =
  /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/;
const CALENDAR_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

export function isWireRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function isWireUuid(value: unknown): value is string {
  return typeof value === "string" && UUID.test(value);
}

export function isWireString(
  value: unknown,
  options: { allowEmpty?: boolean; maxLength?: number } = {},
): value is string {
  return (
    typeof value === "string" &&
    (options.allowEmpty === true || value.trim().length > 0) &&
    (options.maxLength === undefined || value.length <= options.maxLength)
  );
}

export function isWireIsoDateTime(value: unknown): value is string {
  return (
    typeof value === "string" &&
    ISO_DATE_TIME.test(value) &&
    Number.isFinite(Date.parse(value))
  );
}

export function isWireCalendarDate(value: unknown): value is string {
  if (typeof value !== "string") return false;
  const match = CALENDAR_DATE.exec(value);
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const parsed = new Date(0);
  // setUTCFullYear, not Date.UTC: Date.UTC maps years 0-99 to 1900-1999.
  parsed.setUTCFullYear(year, month - 1, day);
  return (
    year >= 1 &&
    parsed.getUTCFullYear() === year &&
    parsed.getUTCMonth() === month - 1 &&
    parsed.getUTCDate() === day
  );
}

export function isWireNonNegativeInteger(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 0;
}

export function isWireCurrency(value: unknown): value is string {
  // Wire responses are already canonical. Readers that intentionally accept
  // legacy values must normalize them explicitly; an unknown unit is never a
  // valid money row merely because it has three uppercase letters.
  return (
    typeof value === "string" &&
    value === normalizeCurrencyCode(value) &&
    isSupportedCurrencyCode(value)
  );
}

export function hasUniqueWireIds(rows: readonly unknown[]): boolean {
  const ids = new Set<string>();
  for (const row of rows) {
    if (!isWireRecord(row) || !isWireUuid(row.id) || ids.has(row.id)) {
      return false;
    }
    ids.add(row.id);
  }
  return true;
}

export function pageLengthFitsMeta(
  rows: readonly unknown[],
  meta: { limit: number; total: number },
): boolean {
  return rows.length <= meta.limit && rows.length <= meta.total;
}

/** A first page alone can prove whether another page must exist. */
export function firstPageMatchesMeta(
  rows: readonly unknown[],
  meta: { hasMore: boolean; limit: number; total: number },
): boolean {
  return (
    pageLengthFitsMeta(rows, meta) &&
    (!meta.hasMore || rows.length > 0) &&
    meta.hasMore === (rows.length < meta.total)
  );
}
