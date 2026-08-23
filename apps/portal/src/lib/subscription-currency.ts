import {
  formatFeeAggregate,
  normalizeCurrencyCode,
  parseStoredFeeNumber,
  type FeeCurrencyResolution,
} from "@/lib/fee-currency";
import { SUBSCRIPTION_LEDGER_CURRENCY } from "@/lib/platform-billing";
import { formatCurrency } from "@/lib/utils";

export interface SubscriptionCurrencyRow {
  currency?: unknown;
}

/**
 * Subscription ledgers default stored NULL rows to USD in the schema. An
 * absent or invalid wire field is different: its denomination is unavailable.
 */
export function resolveSubscriptionCurrency(value: unknown): string | null {
  return value === null
    ? SUBSCRIPTION_LEDGER_CURRENCY
    : normalizeCurrencyCode(value);
}

export function formatSubscriptionMoney(
  value: number | string | null | undefined,
  currency: unknown,
): string {
  const amount = parseStoredFeeNumber(value);
  if (amount === null) return "Amount unavailable";
  const resolvedCurrency = resolveSubscriptionCurrency(currency);
  return resolvedCurrency
    ? formatCurrency(amount, resolvedCurrency)
    : "Currency unavailable";
}

export function resolveSubscriptionAggregateCurrency(
  rows: SubscriptionCurrencyRow[],
  complete = true,
): FeeCurrencyResolution {
  if (!complete) return { kind: "unavailable" };
  if (rows.length === 0) return { kind: "empty" };

  const currencies = new Set<string>();
  for (const row of rows) {
    const currency = resolveSubscriptionCurrency(row.currency);
    if (!currency) return { kind: "unavailable" };
    currencies.add(currency);
  }

  if (currencies.size > 1) return { kind: "mixed" };
  return { kind: "single", currency: [...currencies][0] };
}

export function formatSubscriptionAggregate(
  value: number | string | null | undefined,
  rows: SubscriptionCurrencyRow[],
): string {
  return formatFeeAggregate(value, resolveSubscriptionAggregateCurrency(rows));
}
