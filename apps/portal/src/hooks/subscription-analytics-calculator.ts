import type {
  MonthlyRevenueTrend,
  SubscriptionInvoice,
  SubscriptionPayment,
} from "@/lib/api/financial";
import { SUBSCRIPTION_LEDGER_CURRENCY } from "@/lib/platform-billing";
import { subscriptionSettlementTimestamp } from "@/lib/subscription-payment-date";

const INVOICE_PAGE_LIMIT = 200;
const PAYMENT_PAGE_LIMIT = 500;
const OBLIGATION_STATUSES = new Set([
  "pending",
  "partial",
  "paid",
  "overdue",
]);

const toCents = (value: unknown): number => {
  const numeric = Number(value);
  return Number.isFinite(numeric) ? Math.round(numeric * 100) : 0;
};

const fromCents = (value: number): number => value / 100;

const monthKey = (date: Date): string =>
  `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}`;

const parseMonth = (value: string | undefined): string | null => {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : monthKey(date);
};

export interface SubscriptionAnalyticsResult {
  revenueTrend: MonthlyRevenueTrend[];
  currentMonthCollections: number;
  totalCollections: number;
  avgInvoice: number;
  collectionRate: number;
  paymentMethods: Array<{ method: string; amount: number }>;
  currency: string;
}

export function calculateSubscriptionAnalytics(
  invoices: SubscriptionInvoice[],
  payments: SubscriptionPayment[],
  now = new Date(),
): SubscriptionAnalyticsResult {
  // These endpoints are bounded lists, not paginated analytics contracts. At
  // the cap, completeness is unknowable, so fail closed instead of presenting
  // a truncated financial total as authoritative.
  if (invoices.length >= INVOICE_PAGE_LIMIT || payments.length >= PAYMENT_PAGE_LIMIT) {
    throw new Error("Subscription analytics requires a complete ledger response");
  }

  const currencies = new Set(
    invoices
      .map((invoice) => invoice.currency?.toUpperCase())
      .filter((currency): currency is string => Boolean(currency)),
  );
  if (currencies.size > 1) {
    throw new Error("Subscription analytics cannot combine multiple currencies");
  }
  const currency = [...currencies][0] ?? SUBSCRIPTION_LEDGER_CURRENCY;

  const obligations = invoices.filter((invoice) =>
    OBLIGATION_STATUSES.has(String(invoice.status).toLowerCase()),
  );
  const completed = payments.filter(
    (payment) => String(payment.status).toLowerCase() === "completed",
  );
  const invoicesWithCompletedPayments = new Set(
    completed.map((payment) => payment.invoice_id),
  );
  const legacyPaidInvoices = obligations.filter(
    (invoice) =>
      String(invoice.status).toLowerCase() === "paid" &&
      !invoicesWithCompletedPayments.has(invoice.id),
  );

  const invoicedCents = obligations.reduce(
    (total, invoice) => total + toCents(invoice.amount),
    0,
  );
  const collectedCents =
    completed.reduce((total, payment) => total + toCents(payment.amount), 0) +
    legacyPaidInvoices.reduce(
      (total, invoice) => total + toCents(invoice.amount),
      0,
    );
  const avgInvoice = obligations.length
    ? fromCents(Math.round(invoicedCents / obligations.length))
    : 0;
  const collectionRate = invoicedCents
    ? Math.round((collectedCents / invoicedCents) * 10_000) / 100
    : 0;

  const monthKeys = Array.from({ length: 6 }, (_, index) => {
    const month = new Date(
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - (5 - index), 1),
    );
    return monthKey(month);
  });
  const paymentCentsByMonth = new Map<string, number>();
  const paymentCountByMonth = new Map<string, number>();
  for (const payment of completed) {
    const key = parseMonth(subscriptionSettlementTimestamp(payment) ?? undefined);
    if (!key) continue;
    paymentCentsByMonth.set(
      key,
      (paymentCentsByMonth.get(key) ?? 0) + toCents(payment.amount),
    );
    paymentCountByMonth.set(key, (paymentCountByMonth.get(key) ?? 0) + 1);
  }
  for (const invoice of legacyPaidInvoices) {
    const key = parseMonth(invoice.paid_date);
    if (!key) continue;
    paymentCentsByMonth.set(
      key,
      (paymentCentsByMonth.get(key) ?? 0) + toCents(invoice.amount),
    );
    paymentCountByMonth.set(key, (paymentCountByMonth.get(key) ?? 0) + 1);
  }
  const invoiceCountByMonth = new Map<string, number>();
  for (const invoice of obligations) {
    const key = parseMonth(invoice.due_date);
    if (key) invoiceCountByMonth.set(key, (invoiceCountByMonth.get(key) ?? 0) + 1);
  }
  const revenueTrend = monthKeys.map((month) => ({
    month,
    revenue: fromCents(paymentCentsByMonth.get(month) ?? 0),
    invoice_count: invoiceCountByMonth.get(month) ?? 0,
    paid_count: paymentCountByMonth.get(month) ?? 0,
  }));
  const currentMonthCollections = fromCents(
    paymentCentsByMonth.get(monthKey(now)) ?? 0,
  );

  const methodCents = new Map<string, number>();
  for (const payment of completed) {
    const method = payment.method || "unknown";
    methodCents.set(
      method,
      (methodCents.get(method) ?? 0) + toCents(payment.amount),
    );
  }
  for (const invoice of legacyPaidInvoices) {
    methodCents.set(
      "unknown",
      (methodCents.get("unknown") ?? 0) + toCents(invoice.amount),
    );
  }

  return {
    revenueTrend,
    currentMonthCollections,
    totalCollections: fromCents(collectedCents),
    avgInvoice,
    collectionRate,
    paymentMethods: [...methodCents.entries()].map(([method, amount]) => ({
      method,
      amount: fromCents(amount),
    })),
    currency,
  };
}
