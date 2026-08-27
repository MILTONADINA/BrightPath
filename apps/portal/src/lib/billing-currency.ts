import { formatMoneyWithCurrencySymbol } from "@/lib/currency-code-display";
import { EXACT_MONEY_PATTERN } from "@/lib/exact-money";
import { normalizeCurrencyCode } from "@/lib/fee-currency";

export interface BillingCurrencyAmounts {
  currency: string;
  totalRevenue: string;
  thisMonthRevenue: string;
  pendingAmount: string;
}

export type BillingAmountMetric = Exclude<keyof BillingCurrencyAmounts, "currency">;

export function formatBillingAmounts(
  amounts: BillingCurrencyAmounts[] | undefined,
  metric: BillingAmountMetric,
): string {
  if (!amounts?.length) return "—";

  return amounts
    .map(({ currency, ...values }) => {
      const normalizedCurrency = normalizeCurrencyCode(currency);
      const amount = values[metric];
      if (typeof amount !== "string" || !EXACT_MONEY_PATTERN.test(amount)) {
        return "Amount unavailable";
      }
      return normalizedCurrency
        ? formatMoneyWithCurrencySymbol(amount, normalizedCurrency)
        : "Currency unavailable";
    })
    .join(" · ");
}
