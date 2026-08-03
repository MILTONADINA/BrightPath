import { formatCurrency } from "@/lib/utils";

export interface BillingCurrencyAmounts {
  currency: string;
  totalRevenue: number;
  thisMonthRevenue: number;
  pendingAmount: number;
}

export type BillingAmountMetric = Exclude<keyof BillingCurrencyAmounts, "currency">;

export function formatBillingAmounts(
  amounts: BillingCurrencyAmounts[] | undefined,
  metric: BillingAmountMetric,
): string {
  if (!amounts?.length) return "—";

  return amounts
    .map(({ currency, ...values }) => formatCurrency(values[metric], currency))
    .join(" · ");
}
