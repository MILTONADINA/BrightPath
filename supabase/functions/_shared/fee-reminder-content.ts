import {
  decimalMinorUnits,
  decimalMoneyFromMinorUnits,
  type DecimalMoneyString,
} from "./exact-money.ts";

export type InvoiceLedgerAmounts = {
  total_amount: DecimalMoneyString;
  amount_paid?: DecimalMoneyString | null;
};

/**
 * Derive the live invoice debt from the maintained ledger columns.
 *
 * `invoices.balance` is neither generated nor maintained in the live database,
 * despite the stale Prisma `dbgenerated` default. Both columns below are
 * Decimal(15,2), so convert each to integer minor units before subtracting to
 * avoid binary-float artefacts. A null amount_paid is the database expression
 * equivalent of COALESCE(amount_paid, 0). Invalid values fail closed to zero so
 * a malformed row cannot trigger a false payment demand. Overpayment is clamped
 * to zero, matching the backend invoice-balance helper: a reminder must never
 * quote a negative debt.
 */
export function invoiceOutstandingAmount(
  invoice: InvoiceLedgerAmounts,
): DecimalMoneyString {
  const totalMinor = decimalMinorUnits(invoice.total_amount);
  const paidMinor = invoice.amount_paid === null ||
      invoice.amount_paid === undefined
    ? 0n
    : decimalMinorUnits(invoice.amount_paid);
  if (totalMinor === null || paidMinor === null) return "0.00";
  return decimalMoneyFromMinorUnits(
    totalMinor > paidMinor ? totalMinor - paidMinor : 0n,
  );
}

/** Keep only invoices whose derived ledger debt is positive. */
export function invoicesWithOutstandingAmount<
  T extends InvoiceLedgerAmounts,
>(invoices: T[]): T[] {
  return invoices.filter((invoice) =>
    (decimalMinorUnits(invoiceOutstandingAmount(invoice)) ?? 0n) > 0n
  );
}

function formattedOutstandingAmount(invoice: InvoiceLedgerAmounts): string {
  const [whole, fraction = "00"] = invoiceOutstandingAmount(invoice).split(".");
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  const displayFraction = fraction.replace(/0+$/, "");
  return displayFraction ? `${grouped}.${displayFraction}` : grouped;
}

export function buildScheduledFeeReminderMessage(params: {
  studentName: string;
  currency: string;
  invoice: InvoiceLedgerAmounts;
  isOverdue: boolean;
}): string {
  return `Dear Parent, this is a reminder that ${params.studentName}'s school fee of ${params.currency} ${
    formattedOutstandingAmount(params.invoice)
  } is ${
    params.isOverdue ? "overdue" : "due"
  }. Please make payment to avoid any inconvenience.`;
}

export function buildManualPaymentReminderMessage(params: {
  studentName: string;
  currency: string;
  invoice: InvoiceLedgerAmounts;
  dueDate: string;
}): string {
  return `Dear Parent, this is a reminder that ${params.studentName}'s school fee of ${params.currency} ${
    formattedOutstandingAmount(params.invoice)
  } is due on ${params.dueDate}. Please make payment at your earliest convenience.`;
}
