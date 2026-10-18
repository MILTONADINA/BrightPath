import { sumExactMoney } from "@/lib/exact-money";
import { formatCurrency } from "@/lib/utils";

interface CurrencyInvoice {
  amount: string;
  currency: string;
  status: string;
}

interface CurrencyTotal {
  amount: string;
  currency: string;
}

export function formatCurrencyTotals(totals: CurrencyTotal[]): string {
  if (totals.length === 0) return "—";
  return [...totals]
    .sort((left, right) => left.currency.localeCompare(right.currency))
    .map(
      ({ currency, amount }) => formatCurrency(amount, currency)
    )
    .join(" · ");
}

export function formatInvoiceTotalsByCurrency(
  invoices: CurrencyInvoice[],
  status: string
): string {
  const totals = invoices.reduce<Record<string, string>>((result, invoice) => {
    if (invoice.status === status) {
      result[invoice.currency] = sumExactMoney(
        [result[invoice.currency] ?? "0.00", invoice.amount],
        `${invoice.currency} invoice total`,
      );
    }
    return result;
  }, {});

  const entries = Object.entries(totals).sort(([left], [right]) =>
    left.localeCompare(right)
  );
  if (entries.length === 0) return "—";

  return entries
    .map(
      ([currency, amount]) => formatCurrency(amount, currency)
    )
    .join(" · ");
}
