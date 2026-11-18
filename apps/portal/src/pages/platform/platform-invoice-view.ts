import type { PlatformSubscriptionInvoicePage } from "@/lib/api/financial";
import type { Invoice } from "./InvoiceEditDialog";
import { formatCurrencyTotals } from "./invoice-currency-totals";
import { normalizeExactMoney } from "@/lib/exact-money";

function statusOf(invoice: {
  status?: string;
  paid_date?: string;
}): Invoice["status"] {
  if (invoice.status === "paid" || invoice.paid_date) return "paid";
  if (invoice.status === "cancelled") return "cancelled";
  // Only the backend knows the billed tenant's local day.
  if (invoice.status === "overdue") return "overdue";
  return "pending";
}

export function buildPlatformInvoiceView(
  page: PlatformSubscriptionInvoicePage | undefined
) {
  const invoices: Invoice[] = (page?.data ?? []).map((invoice, index) => ({
    id: invoice.id,
    tenant_id: invoice.tenant_id,
    tenant_name: invoice.tenant_name || "Unknown",
    invoice_number:
      invoice.invoice_number || `INV-${String(1000 + index).padStart(5, "0")}`,
    amount: normalizeExactMoney(invoice.amount) ?? "0.00",
    // FR-009: an unrecorded currency stays null; it is never defaulted to USD.
    currency: invoice.currency ?? null,
    status: statusOf(invoice),
    due_date: invoice.due_date || new Date().toISOString(),
    paid_at: invoice.paid_date || undefined,
    items: [{ description: "Subscription", amount: normalizeExactMoney(invoice.amount) ?? "0.00" }],
  }));
  return {
    invoices,
    total: page?.meta.total ?? 0,
    hasMore: page?.meta.hasMore ?? false,
    totalRevenue: formatCurrencyTotals(page?.totals.paid ?? []),
    pendingAmount: formatCurrencyTotals(page?.totals.pending ?? []),
    overdueAmount: formatCurrencyTotals(page?.totals.overdue ?? []),
  };
}
