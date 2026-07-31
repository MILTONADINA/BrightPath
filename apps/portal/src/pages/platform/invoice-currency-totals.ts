interface CurrencyInvoice {
  amount: number;
  currency: string;
  status: string;
}

export function formatInvoiceTotalsByCurrency(
  invoices: CurrencyInvoice[],
  status: string
): string {
  const totals = invoices.reduce<Record<string, number>>((result, invoice) => {
    if (invoice.status === status) {
      result[invoice.currency] = (result[invoice.currency] ?? 0) + invoice.amount;
    }
    return result;
  }, {});

  const entries = Object.entries(totals).sort(([left], [right]) =>
    left.localeCompare(right)
  );
  if (entries.length === 0) return "—";

  return entries
    .map(
      ([currency, amount]) =>
        `${currency} ${amount.toLocaleString("en-US", { maximumFractionDigits: 2 })}`
    )
    .join(" · ");
}
