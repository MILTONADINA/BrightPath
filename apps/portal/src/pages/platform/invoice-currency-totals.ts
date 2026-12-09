import { sumExactMoney } from "@/lib/exact-money";
import { formatCurrency } from "@/lib/utils";

interface CurrencyInvoice {
  amount: string;
  currency: string;
  status: string;
}

interface CurrencyTotal {
  amount: string;
  /** null = invoices with no recorded currency (FR-009); never defaulted. */
  currency: string | null;
}

/**
 * Money whose currency is not recorded is shown as a bare amount with that
 * fact stated, never defaulted to a currency (INV-MONEY-001, FR-009).
 */
export function formatRecordedMoney(amount: string, currency: string | null): string {
  return currency ? formatCurrency(amount, currency) : `${amount} (currency not recorded)`;
}

export function formatCurrencyTotals(totals: CurrencyTotal[]): string {
  if (totals.length === 0) return "—";
  return [...totals]
    .sort((left, right) =>
      left.currency === null ? 1 : right.currency === null ? -1 : left.currency.localeCompare(right.currency))
    .map(({ currency, amount }) => formatRecordedMoney(amount, currency))
    .join(" · ");
}

export function formatInvoiceTotalsByCurrency(
  invoices: CurrencyInvoice[],
  status: string
): string {
  const totals = invoices.reduce<Record<string, string>>((result, invoice) => {
    if (invoice.status === status) {
      return {
        ...result,
        [invoice.currency]: sumExactMoney(
          [result[invoice.currency] ?? '0.00', invoice.amount],
          `${invoice.currency} invoice total`
        ),
      };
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
