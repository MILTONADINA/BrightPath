import { useQuery } from "@tanstack/react-query";
import * as financialApi from "@/lib/api/financial";
import { useAuth } from "@/contexts/AuthContext";
import { startOfMonth, endOfMonth } from "date-fns";
import type { BillingCurrencyAmounts } from "@/lib/billing-currency";
import { subscriptionSettlementTimestamp } from "@/lib/subscription-payment-date";

import type { SubscriptionInvoice } from "@/lib/api/financial";

// Re-export types
export type { SubscriptionInvoice };

/**
 * A row from /finance/subscription-invoices/{all,recent,upcoming}. The backend
 * projection (invoiceDto in finance-subscriptions.service.ts) also returns the
 * invoice number and denomination, which the shared SubscriptionInvoice
 * interface predates. The number remains optional for older deployments, while
 * currency is required because the current backend normalizes a null database
 * value to the platform USD default.
 */
export type BillingInvoice = Omit<SubscriptionInvoice, "status"> & {
  invoice_number?: string;
  currency: string;
  status: SubscriptionInvoice["status"] | "partial" | "refunded";
};

const toCents = (value: number): number => Math.round((Number(value) || 0) * 100);

export function useBillingDashboard() {
  const { profile } = useAuth();

  // Dashboard stats with pagination
  const { data: stats, isLoading: statsLoading, error: statsError } = useQuery({
    queryKey: ["billing-dashboard-stats", profile?.tenant_id],
    queryFn: async () => {
      // These endpoints take their tenant from the JWT, so the helpers accept no
      // ids. Passing (tenant_id, id) here — and below — shifted every argument by
      // two: fetchRecent/fetchUpcoming sent the tenant UUID as ?limit / ?days, and
      // the backend parseInt'd it into a junk row count / due-date window.
      const [allInvoices, subscriptionPayments] = await Promise.all([
        financialApi.fetchAllSubscriptionInvoices() as Promise<BillingInvoice[]>,
        financialApi.fetchSubscriptionPayments(),
      ]);
      // Both backend list endpoints cap responses at 500 and expose no cursor or
      // total. A cap-sized response may be truncated, so do not certify partial
      // financial totals as a complete dashboard.
      if (allInvoices.length >= 500 || subscriptionPayments.length >= 500) {
        throw new Error("Billing dashboard requires a complete ledger response");
      }
      const now = new Date();
      const thisMonthStart = startOfMonth(now);
      const thisMonthEnd = endOfMonth(now);

      // A partial Stripe refund leaves the payment completed but reduces its
      // amount to the net capture. Sum those rows per invoice instead of
      // treating the invoice face value as collected revenue.
      const collectedByInvoice = new Map<string, number>();
      const collectedThisMonthByInvoice = new Map<string, number>();
      for (const payment of subscriptionPayments) {
        if (payment.status !== "completed" || !payment.invoice_id) continue;
        const amount = toCents(payment.amount);
        collectedByInvoice.set(
          payment.invoice_id,
          (collectedByInvoice.get(payment.invoice_id) ?? 0) + amount,
        );
        const settlementTimestamp = subscriptionSettlementTimestamp(payment);
        if (!settlementTimestamp) continue;
        const paidAt = new Date(settlementTimestamp);
        if (paidAt >= thisMonthStart && paidAt <= thisMonthEnd) {
          collectedThisMonthByInvoice.set(
            payment.invoice_id,
            (collectedThisMonthByInvoice.get(payment.invoice_id) ?? 0) + amount,
          );
        }
      }

      const collectedForInvoice = (invoice: BillingInvoice): number => {
        if (collectedByInvoice.has(invoice.id)) {
          return collectedByInvoice.get(invoice.id) ?? 0;
        }
        // Preserve older paid rows that predate subscription-payment records.
        return invoice.status === "paid" ? toCents(invoice.amount) : 0;
      };

      // The subscription-invoice DTO exposes { amount, status, due_date,
      // paid_date } — NOT total_amount/created_at/paid_amount. Using the wrong
      // names made every revenue/pending figure compute to 0.
      const currencyAmounts = new Map<
        string,
        Omit<BillingCurrencyAmounts, "currency">
      >();
      for (const invoice of allInvoices) {
        const currency = invoice.currency.trim().toUpperCase();
        const amounts = currencyAmounts.get(currency) ?? {
          totalRevenue: 0,
          thisMonthRevenue: 0,
          pendingAmount: 0,
        };
        const collected = collectedForInvoice(invoice);
        amounts.totalRevenue += collected;

        if (collectedByInvoice.has(invoice.id)) {
          amounts.thisMonthRevenue +=
            collectedThisMonthByInvoice.get(invoice.id) ?? 0;
        } else if (invoice.status === "paid" && invoice.paid_date) {
          const paidAt = new Date(invoice.paid_date);
          if (paidAt >= thisMonthStart && paidAt <= thisMonthEnd) {
            amounts.thisMonthRevenue += collected;
          }
        }

        if (
          invoice.status === "pending" ||
          invoice.status === "overdue" ||
          invoice.status === "partial"
        ) {
          amounts.pendingAmount += Math.max(toCents(invoice.amount) - collected, 0);
        }
        currencyAmounts.set(currency, amounts);
      }

      const amountsByCurrency: BillingCurrencyAmounts[] = [...currencyAmounts]
        .sort(([left], [right]) => left.localeCompare(right))
        .map(([currency, amounts]) => ({
          currency,
          totalRevenue: amounts.totalRevenue / 100,
          thisMonthRevenue: amounts.thisMonthRevenue / 100,
          pendingAmount: amounts.pendingAmount / 100,
        }));

      const overdueInvoices = allInvoices.filter(
        (inv) => inv.status === "overdue"
      ).length;

      return {
        amountsByCurrency,
        overdueInvoices,
        totalInvoices: allInvoices.length,
        paidInvoices: allInvoices.filter((inv) => inv.status === "paid").length,
      };
    },
    enabled: !!profile?.tenant_id || !!profile?.id,
  });

  // Recent activity (limited, no pagination needed)
  const { data: recentActivity, error: activityError } = useQuery({
    queryKey: ["billing-recent-activity", profile?.tenant_id],
    queryFn: async (): Promise<BillingInvoice[]> => {
      return (await financialApi.fetchRecentSubscriptionInvoices(10)) as BillingInvoice[];
    },
    enabled: !!profile?.tenant_id || !!profile?.id,
  });

  // Upcoming due dates (limited, no pagination needed)
  const { data: upcomingDue, error: upcomingError } = useQuery({
    queryKey: ["billing-upcoming-due", profile?.tenant_id],
    queryFn: async (): Promise<BillingInvoice[]> => {
      // 7 = the "Due in next 7 days" window the card advertises.
      return (await financialApi.fetchUpcomingDueInvoices(7)) as BillingInvoice[];
    },
    enabled: !!profile?.tenant_id || !!profile?.id,
  });

  return {
    stats,
    recentActivity,
    upcomingDue,
    isLoading: statsLoading,
    error: statsError ?? activityError ?? upcomingError,
  };
}
