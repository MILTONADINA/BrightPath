export type InvoiceLedgerAmounts = {
  total_amount: number | string;
  amount_paid?: number | string | null;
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
): number {
  const total = Number(invoice.total_amount);
  const paid = Number(invoice.amount_paid ?? 0);
  if (!Number.isFinite(total) || !Number.isFinite(paid)) return 0;

  const totalMinor = Math.round(total * 100);
  const paidMinor = Math.round(paid * 100);
  return Math.max(0, totalMinor - paidMinor) / 100;
}

/** Keep only invoices whose derived ledger debt is positive. */
export function invoicesWithOutstandingAmount<
  T extends InvoiceLedgerAmounts,
>(invoices: T[]): T[] {
  return invoices.filter((invoice) => invoiceOutstandingAmount(invoice) > 0);
}

function formattedOutstandingAmount(invoice: InvoiceLedgerAmounts): string {
  return invoiceOutstandingAmount(invoice).toLocaleString();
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
