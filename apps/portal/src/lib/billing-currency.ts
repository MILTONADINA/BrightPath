import { formatStoredFeeMoney } from "@/lib/fee-currency";

export interface BillingCurrencyAmounts {
  currency: string;
  totalRevenue: number | string;
  thisMonthRevenue: number | string;
  pendingAmount: string;
}

export type BillingAmountMetric = Exclude<keyof BillingCurrencyAmounts, "currency">;

export function formatBillingAmounts(
  amounts: BillingCurrencyAmounts[] | undefined,
  metric: BillingAmountMetric,
): string {
  if (!amounts?.length) return "—";

  return amounts
    .map(({ currency, ...values }) => formatStoredFeeMoney(values[metric], currency))
    .join(" · ");
}
