import { BillingInvoice } from "@/types/common";
import {
  compareExactMoney,
  normalizeExactMoney,
  subtractExactMoney,
} from "@/lib/exact-money";

/**
 * R69: shared readers for the owner subscription-billing cards.
 *
 * GET /finance/subscription-invoices returns SubscriptionInvoice rows
 * ({ id, tenant_id, amount, status, due_date, paid_date }) — NOT the richer
 * BillingInvoice fields (total_amount, paid_amount, paid_at, billing_period_*,
 * created_at). Reading those absent fields crashed the Invoices tab
 * (new Date(undefined) → Invalid Date → date-fns RangeError; total_amount
 * .toLocaleString() → TypeError) and rendered KES 0 / NaN on the analytics +
 * forecast cards. These readers tolerate BOTH shapes and never yield NaN or an
 * Invalid Date. Mirrors the inline helpers RevenueReportCard already used.
 */
export type BillingInvoiceLike = Partial<BillingInvoice> & {
  status: string;
  amount?: string;
  paid_date?: string | null;
};

/** Invoice face amount: subscription `amount`, else full-invoice total_amount. */
export const invoiceAmountOrNull = (inv: BillingInvoiceLike): string | null => {
  const raw = inv.amount ?? inv.total_amount;
  if (raw === undefined || raw === null || raw === "") return null;
  return normalizeExactMoney(raw);
};

export const invoiceAmount = (inv: BillingInvoiceLike): string =>
  invoiceAmountOrNull(inv) ?? "0.00";

/** Collected amount: a paid invoice counts its full amount; else paid_amount. */
export const invoicePaid = (inv: BillingInvoiceLike): string =>
  inv.status === "paid"
    ? invoiceAmount(inv)
    : normalizeExactMoney(inv.paid_amount) ?? "0.00";

/** Outstanding = face amount minus collected (never negative). */
export const invoiceOutstanding = (inv: BillingInvoiceLike): string => {
  const balance = subtractExactMoney(invoiceAmount(inv), invoicePaid(inv));
  return balance !== null && compareExactMoney(balance, "0.00") !== -1
    ? balance
    : "0.00";
};

export const invoiceOutstandingOrNull = (
  inv: BillingInvoiceLike,
): string | null => {
  const amount = invoiceAmountOrNull(inv);
  if (amount === null) return null;
  const balance = subtractExactMoney(amount, invoicePaid(inv));
  return balance !== null && compareExactMoney(balance, "0.00") !== -1
    ? balance
    : "0.00";
};

/** Best "when collected / period" timestamp for month bucketing. */
export const paidTimestamp = (
  inv: BillingInvoiceLike,
): string | null | undefined =>
  inv.paid_date || inv.paid_at || inv.due_date || inv.billing_period_start;

/** Best period-start timestamp for display (falls back so it never crashes). */
export const periodTimestamp = (
  inv: BillingInvoiceLike,
): string | null | undefined =>
  inv.billing_period_start ||
  inv.issued_at ||
  inv.created_at ||
  inv.due_date ||
  inv.paid_date;

/** Safe month label; "Unknown" when no parseable date exists. */
export const monthLabel = (ts: string | null | undefined): string => {
  const d = ts ? new Date(ts) : null;
  return d && !isNaN(d.getTime())
    ? d.toLocaleDateString("en-US", { month: "short", year: "numeric" })
    : "Unknown";
};

/** Safe date formatter: returns "-" for a missing/invalid timestamp. */
export const safeDate = (
  ts: string | null | undefined,
  fmt: (d: Date) => string,
): string => {
  const d = ts ? new Date(ts) : null;
  return d && !isNaN(d.getTime()) ? fmt(d) : "-";
};
