/**
 * J111 money rules of the plan screens: every amount is an integer in its
 * currency's own smallest unit, and the exponent comes from the ledger's table.
 * Intl is no substitute: it answers 0 digits for MGA and SOS, which have 2.
 */
import { LEDGER_MINOR_EXPONENT, MONEY_STRING, minorToDecimal } from "@/lib/api/financial/finance-adjustments/money";
import { formatCurrency } from "@/lib/utils";

const MINOR = /^(0|[1-9]\d*)$/;

/** A decimal as the fraction it is; null for anything but plain digits. */
function ratio(value: unknown): { top: bigint; bottom: bigint } | null {
  const match = /^(\d+)(?:\.(\d+))?$/.exec(String(value));
  if (!match) return null;
  const fraction = match[2] ?? "";
  return { top: BigInt(`${match[1]}${fraction}`), bottom: 10n ** BigInt(fraction.length) };
}

const halfUp = (top: bigint, bottom: bigint) => (top + bottom / 2n) / bottom;

/** A typed amount in minor units, or null: unknown currency or finer than its unit. */
export function toMinor(amount: string, currency: string): bigint | null {
  const exponent = LEDGER_MINOR_EXPONENT[currency];
  const exact = MONEY_STRING.test(amount) ? ratio(amount) : null;
  if (exponent === undefined || !exact) return null;
  const scaled = exact.top * 10n ** BigInt(exponent);
  return scaled % exact.bottom === 0n ? scaled / exact.bottom : null;
}

/** `count` units at a decimal unit price, rounded once to the currency's unit. */
export function unitsCost(price: unknown, count: number, currency: string): bigint {
  const exponent = LEDGER_MINOR_EXPONENT[currency];
  const unit = ratio(price);
  if (exponent === undefined || !unit || !Number.isSafeInteger(count)) throw new Error("Invalid unit price");
  return halfUp(unit.top * BigInt(count) * 10n ** BigInt(exponent), unit.bottom);
}

export function multiplyMinor(minor: bigint, multiplier: unknown): bigint {
  const by = ratio(multiplier);
  if (!by) throw new Error("Invalid institution price multiplier");
  return halfUp(minor * by.top, by.bottom);
}

export function discountMinor(minor: bigint, percent: unknown): bigint {
  const off = ratio(percent);
  if (!off || off.top > off.bottom * 100n) throw new Error("Invalid plan discount");
  return halfUp(minor * (off.bottom * 100n - off.top), off.bottom * 100n);
}

/** Exact decimal text of a stored amount, or null when it cannot be read. */
export function fromMinor(minor: unknown, currency: string): string | null {
  const exponent = LEDGER_MINOR_EXPONENT[currency];
  if (exponent === undefined || typeof minor !== "string" || !MINOR.test(minor)) return null;
  return minorToDecimal(minor, exponent);
}

/** The shared formatter stops at two decimals, which would drop a millime. */
export function formatPlanMoney(amount: string, currency: string): string {
  if (LEDGER_MINOR_EXPONENT[currency] !== 3) return formatCurrency(amount, currency);
  const [whole = "0", fraction = ""] = amount.split(".");
  const cents = fraction.replace(/0+$/, "");
  return `${currency} ${BigInt(whole).toLocaleString("en-US")}${cents ? `.${cents}` : ""}`;
}

const code = (value: unknown) => {
  const text = typeof value === "string" ? value.trim().toUpperCase() : "";
  return /^[A-Z]{3}$/.test(text) ? text : null;
};

/**
 * A template's monthly price. The server's currency column wins over text in the
 * row. `base_monthly` is what templates saved before J111 hold.
 */
export function templateMonthly(pricing: unknown, column?: string | null) {
  const record = (pricing && typeof pricing === "object" ? pricing : {}) as Record<string, unknown>;
  const currency = code(column ?? record.currency);
  const minor = record.base_monthly_minor;
  if (typeof minor === "string") {
    const amount = currency ? fromMinor(minor, currency) : null;
    return { amount, currency, zero: minor === "0" };
  }
  const old = typeof record.base_monthly === "number" ? String(record.base_monthly) : record.base_monthly;
  const amount = typeof old === "string" && MONEY_STRING.test(old) ? old : null;
  return { amount, currency, zero: amount !== null && !/[1-9]/.test(amount) };
}
