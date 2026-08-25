import type {
  MonthlyRevenueTrend,
  SubscriptionInvoice,
  SubscriptionPayment,
} from '@/lib/api/financial';
import { SUBSCRIPTION_LEDGER_CURRENCY } from '@/lib/platform-billing';
import { subscriptionSettlementTimestamp } from '@/lib/subscription-payment-date';
import {
  divideExactMoneyByInteger,
  exactMoneyMinorUnits,
  exactMoneyRatioPercent,
  formatExactMoneyMinorUnits,
} from '@/lib/exact-money';

const INVOICE_PAGE_LIMIT = 200;
const PAYMENT_PAGE_LIMIT = 500;
const OBLIGATION_STATUSES = new Set(['pending', 'partial', 'paid', 'overdue']);

const toCents = (value: unknown): bigint => {
  const minor = exactMoneyMinorUnits(value);
  if (minor === null) throw new Error('Subscription analytics received invalid money');
  return minor;
};

const fromCents = (value: bigint): string => formatExactMoneyMinorUnits(value);

const monthKey = (date: Date, timeZone: string): string => {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
  }).formatToParts(date);
  const year = parts.find((part) => part.type === 'year')?.value;
  const month = parts.find((part) => part.type === 'month')?.value;
  if (!year || !month) throw new Error('Tenant accounting month could not be resolved');
  return `${year}-${month}`;
};

const parseMonth = (value: string | undefined, timeZone: string): string | null => {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : monthKey(date, timeZone);
};

function accountingMonthKeys(now: Date, timeZone: string): string[] {
  const current = monthKey(now, timeZone);
  const [year, month] = current.split('-').map(Number);
  return Array.from({ length: 6 }, (_, index) => {
    const instant = new Date(Date.UTC(year, month - 1 - (5 - index), 15, 12));
    return monthKey(instant, timeZone);
  });
}

export interface SubscriptionAnalyticsResult {
  revenueTrend: MonthlyRevenueTrend[];
  currentMonthCollections: string;
  totalCollections: string;
  avgInvoice: string;
  collectionRate: number;
  paymentMethods: Array<{ method: string; amount: string }>;
  currency: string;
}

export function calculateSubscriptionAnalytics(
  invoices: SubscriptionInvoice[],
  payments: SubscriptionPayment[],
  timeZone: string,
  now = new Date(),
): SubscriptionAnalyticsResult {
  // These endpoints are bounded lists, not paginated analytics contracts. At
  // the cap, completeness is unknowable, so fail closed instead of presenting
  // a truncated financial total as authoritative.
  if (
    invoices.length >= INVOICE_PAGE_LIMIT ||
    payments.length >= PAYMENT_PAGE_LIMIT
  ) {
    throw new Error(
      'Subscription analytics requires a complete ledger response',
    );
  }

  const currencies = new Set(
    invoices
      .map((invoice) => invoice.currency?.toUpperCase())
      .filter((currency): currency is string => Boolean(currency)),
  );
  if (currencies.size > 1) {
    throw new Error(
      'Subscription analytics cannot combine multiple currencies',
    );
  }
  const currency = [...currencies][0] ?? SUBSCRIPTION_LEDGER_CURRENCY;

  const obligations = invoices.filter((invoice) =>
    OBLIGATION_STATUSES.has(String(invoice.status).toLowerCase()),
  );
  const completed = payments.filter(
    (payment) => String(payment.status).toLowerCase() === 'completed',
  );
  const invoicesWithCompletedPayments = new Set(
    completed.map((payment) => payment.invoice_id),
  );
  const legacyPaidInvoices = obligations.filter(
    (invoice) =>
      String(invoice.status).toLowerCase() === 'paid' &&
      !invoicesWithCompletedPayments.has(invoice.id),
  );

  const invoicedCents = obligations.reduce(
    (total, invoice) => total + toCents(invoice.amount),
    0n,
  );
  const collectedCents =
    completed.reduce((total, payment) => total + toCents(payment.amount), 0n) +
    legacyPaidInvoices.reduce(
      (total, invoice) => total + toCents(invoice.amount),
      0n,
    );
  const avgInvoice = obligations.length
    ? divideExactMoneyByInteger(fromCents(invoicedCents), obligations.length) ?? "0.00"
    : "0.00";
  const collectionRate = invoicedCents
    ? exactMoneyRatioPercent(fromCents(collectedCents), fromCents(invoicedCents)) ?? 0
    : 0;

  const monthKeys = accountingMonthKeys(now, timeZone);
  const paymentCentsByMonth = new Map<string, bigint>();
  const paymentCountByMonth = new Map<string, number>();
  for (const payment of completed) {
    const key = parseMonth(
      subscriptionSettlementTimestamp(payment) ?? undefined,
      timeZone,
    );
    if (!key) continue;
    paymentCentsByMonth.set(
      key,
      (paymentCentsByMonth.get(key) ?? 0n) + toCents(payment.amount),
    );
    paymentCountByMonth.set(key, (paymentCountByMonth.get(key) ?? 0) + 1);
  }
  for (const invoice of legacyPaidInvoices) {
    const key = parseMonth(invoice.paid_date, timeZone);
    if (!key) continue;
    paymentCentsByMonth.set(
      key,
      (paymentCentsByMonth.get(key) ?? 0n) + toCents(invoice.amount),
    );
    paymentCountByMonth.set(key, (paymentCountByMonth.get(key) ?? 0) + 1);
  }
  const invoiceCountByMonth = new Map<string, number>();
  for (const invoice of obligations) {
    const key = parseMonth(invoice.due_date, timeZone);
    if (key)
      invoiceCountByMonth.set(key, (invoiceCountByMonth.get(key) ?? 0) + 1);
  }
  const revenueTrend = monthKeys.map((month) => ({
    month,
    currency,
    revenue: fromCents(paymentCentsByMonth.get(month) ?? 0n),
    invoice_count: invoiceCountByMonth.get(month) ?? 0,
    paid_count: paymentCountByMonth.get(month) ?? 0,
  }));
  const currentMonthCollections = fromCents(
    paymentCentsByMonth.get(monthKey(now, timeZone)) ?? 0n,
  );

  const methodCents = new Map<string, bigint>();
  for (const payment of completed) {
    const method = payment.method || 'unknown';
    methodCents.set(
      method,
      (methodCents.get(method) ?? 0n) + toCents(payment.amount),
    );
  }
  for (const invoice of legacyPaidInvoices) {
    methodCents.set(
      'unknown',
      (methodCents.get('unknown') ?? 0n) + toCents(invoice.amount),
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
