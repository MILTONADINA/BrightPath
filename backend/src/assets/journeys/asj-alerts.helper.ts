import { Prisma } from '@prisma/client';

/**
 * FR-016 stock and expiry alerts (O10 owner ruling 2026-12-11). Pure rules, no I/O.
 * Alerts are advisory only: nothing here or in the alerts service orders, pays
 * or changes stock.
 */

/** A lot expiring within this many tenant-calendar days (inclusive) alerts. */
export const EXPIRY_WARNING_DAYS = 30;
/** Reorder level applied when an item has none (null). */
export const DEFAULT_REORDER_LEVEL = 10;
/** Rows read per source per request; beyond it the response says truncated. */
export const ALERT_SCAN_CAP = 2000;
/** Only the school administrator role receives alerts. */
export const ALERT_RECIPIENT_ROLES = ['admin'] as const;

export type AlertKind = 'LOW_STOCK' | 'EXPIRING_SOON';

export interface AlertRow {
  kind: AlertKind;
  item_id: string;
  item_name: string;
  unit: string | null;
  /** Exact decimal as a string. */
  quantity: string;
  /** Effective reorder level (the default when unset); null for expiry rows. */
  reorder_level: string | null;
  lot: string | null;
  /** Calendar day `YYYY-MM-DD` (a `@db.Date` column); null for stock rows. */
  expiry: string | null;
  days_to_expiry: number | null;
}

const DAY_MS = 86_400_000;
const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/;

function dayNumber(day: string): number | null {
  if (!ISO_DAY.test(day)) return null;
  const ms = Date.parse(`${day}T00:00:00Z`);
  // UTC midnight parses to an exact multiple of DAY_MS (JavaScript time has no leap seconds), so the quotient is
  // already a whole day number; no rounding or float conversion is involved.
  return Number.isNaN(ms) ? null : ms / DAY_MS;
}

/** Calendar day `YYYY-MM-DD` of a `@db.Date` value (Date at UTC midnight or string). */
export function calendarDay(
  value: Date | string | null | undefined,
): string | null {
  if (value === null || value === undefined) return null;
  const text = value instanceof Date ? value.toISOString() : String(value);
  const day = text.slice(0, 10);
  return dayNumber(day) === null ? null : day;
}

/** Whole calendar days from `today` to `expiry`; null when either is malformed. */
export function daysUntil(expiry: string, today: string): number | null {
  const e = dayNumber(expiry);
  const t = dayNumber(today);
  return e === null || t === null ? null : e - t;
}

/** `today` plus `days` calendar days as `YYYY-MM-DD`. */
export function addDays(today: string, days: number): string {
  const t = dayNumber(today);
  if (t === null) throw new RangeError('today must be YYYY-MM-DD');
  return new Date((t + days) * DAY_MS).toISOString().slice(0, 10);
}

/** Expiry warning: today..today+30 inclusive. An expired lot is not a warning. */
export function expiryWarningDays(
  expiry: string,
  today: string,
): number | null {
  const days = daysUntil(expiry, today);
  if (days === null || days < 0 || days > EXPIRY_WARNING_DAYS) return null;
  return days;
}

/** Low stock: 0 <= quantity <= reorder level (10 when unset). */
export function isLowStock(
  quantity: Prisma.Decimal.Value | null | undefined,
  reorderLevel: Prisma.Decimal.Value | null | undefined,
): boolean {
  if (quantity === null || quantity === undefined) return false;
  let qty: Prisma.Decimal;
  let level: Prisma.Decimal;
  try {
    qty = new Prisma.Decimal(quantity);
    level = new Prisma.Decimal(reorderLevel ?? DEFAULT_REORDER_LEVEL);
  } catch {
    return false;
  }
  if (!qty.isFinite() || qty.isNegative()) return false;
  return qty.lte(level);
}

export function effectiveReorderLevel(
  reorderLevel: Prisma.Decimal.Value | null | undefined,
): string {
  return new Prisma.Decimal(reorderLevel ?? DEFAULT_REORDER_LEVEL).toString();
}
