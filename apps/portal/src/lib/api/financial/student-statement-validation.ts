import {
  exactMoneyMinorUnits,
  formatExactMoneyMinorUnits,
} from "@/lib/exact-money";
import {
  isPaymentWireMethod,
  isPaymentWireStatus,
  type PaymentWireMethod,
  type PaymentWireStatus,
} from "./payment-wire-vocabulary";
import {
  isWireCurrency,
  isWireIsoDateTime,
  isWireRecord,
  isWireString,
  isWireUuid,
} from "./wire-response-validation";

export interface StudentStatementPayment {
  id: string;
  tenant_id: string;
  student_id: string;
  invoice_id: string | null;
  amount: string;
  currency: string;
  payment_method: PaymentWireMethod;
  payment_reference: string | null;
  payment_date: string;
  status: PaymentWireStatus;
  invoices: { id: string; invoice_number: string } | null;
}

export interface StudentStatementInvoice {
  id: string;
  tenant_id: string;
  student_id: string;
  invoice_number: string;
  term_id: string | null;
  total_amount: string;
  amount_paid: string | null;
  currency: string;
  status: string;
  due_date: string;
  terms: { id: string; name: string } | null;
}

export interface StudentStatementSnapshot {
  invoices: StudentStatementInvoice[];
  payments: StudentStatementPayment[];
  summary: {
    // Scalar only when exactly one currency is present; otherwise null (FR-033).
    totalInvoiced: string | null;
    totalPaid: string | null;
    totalOutstanding: string | null;
    currencies: string[];
    byCurrency: Array<{
      currency: string;
      totalInvoiced: string;
      totalPaid: string;
      totalOutstanding: string;
    }>;
  };
}

const NON_OWING = new Set(["cancelled", "refunded", "draft"]);
const INVOICE_STATUSES = new Set([
  "draft",
  "pending",
  "partial",
  "paid",
  "overdue",
  "cancelled",
  "refunded",
]);

function exactMinor(value: unknown): bigint | null {
  if (typeof value !== "string") return null;
  const minor = exactMoneyMinorUnits(value);
  return minor !== null && formatExactMoneyMinorUnits(minor) === value
    ? minor
    : null;
}

function hasValidTerm(row: Record<string, unknown>): boolean {
  if (row.term_id === null) return row.terms === null;
  return (
    isWireUuid(row.term_id) &&
    isWireRecord(row.terms) &&
    row.terms.id === row.term_id &&
    isWireString(row.terms.name)
  );
}

function invoiceLedger(rows: unknown[], expectedStudentId: string) {
  let invoiced = 0n;
  let paid = 0n;
  const byCurrency = new Map<string, { invoiced: bigint; paid: bigint }>();
  const ids = new Set<string>();
  for (const row of rows) {
    if (
      !isWireRecord(row) ||
      !isWireUuid(row.id) ||
      ids.has(row.id) ||
      !isWireUuid(row.tenant_id) ||
      !isWireUuid(row.student_id) ||
      row.student_id !== expectedStudentId ||
      !isWireString(row.invoice_number, { maxLength: 100 }) ||
      !isWireIsoDateTime(row.due_date) ||
      typeof row.status !== "string" ||
      !INVOICE_STATUSES.has(row.status) ||
      !hasValidTerm(row)
    ) {
      return null;
    }
    ids.add(row.id);
    const total = exactMinor(row.total_amount);
    const rowPaid = row.amount_paid === null ? 0n : exactMinor(row.amount_paid);
    const currency = row.currency;
    if (
      total === null ||
      rowPaid === null ||
      !isWireCurrency(currency) ||
      rowPaid > total
    ) {
      return null;
    }
    if (NON_OWING.has(row.status)) continue;
    invoiced += total;
    paid += rowPaid;
    const entry = byCurrency.get(currency) ?? { invoiced: 0n, paid: 0n };
    entry.invoiced += total;
    entry.paid += rowPaid;
    byCurrency.set(currency, entry);
  }
  return { byCurrency, invoiced, paid };
}

function hasValidPayment(
  value: unknown,
  expectedStudentId: string,
): value is StudentStatementPayment {
  if (!isWireRecord(value)) return false;
  const invoiceRelationValid =
    value.invoice_id === null
      ? value.invoices === null
      : isWireUuid(value.invoice_id) &&
        isWireRecord(value.invoices) &&
        value.invoices.id === value.invoice_id &&
        isWireString(value.invoices.invoice_number, { maxLength: 100 });
  return (
    isWireUuid(value.id) &&
    isWireUuid(value.tenant_id) &&
    isWireUuid(value.student_id) &&
    value.student_id === expectedStudentId &&
    exactMinor(value.amount) !== null &&
    isWireCurrency(value.currency) &&
    isPaymentWireMethod(value.payment_method) &&
    (value.payment_reference === null ||
      isWireString(value.payment_reference, { maxLength: 255 })) &&
    isWireIsoDateTime(value.payment_date) &&
    isPaymentWireStatus(value.status) &&
    invoiceRelationValid
  );
}

function summaryMatches(snapshot: Record<string, unknown>, ledger: NonNullable<ReturnType<typeof invoiceLedger>>) {
  if (!isWireRecord(snapshot.summary)) return false;
  const summary = snapshot.summary;
  if (!Array.isArray(summary.currencies) || !Array.isArray(summary.byCurrency)) {
    return false;
  }
  const currencies = [...ledger.byCurrency.keys()].sort();
  if (
    summary.currencies.length !== currencies.length ||
    !summary.currencies.every((currency, index) => currency === currencies[index]) ||
    summary.byCurrency.length !== currencies.length
  ) {
    return false;
  }
  const perCurrencyMatches = summary.byCurrency.every((raw, index) => {
    if (!isWireRecord(raw) || raw.currency !== currencies[index]) return false;
    const expected = ledger.byCurrency.get(currencies[index])!;
    return (
      exactMinor(raw.totalInvoiced) === expected.invoiced &&
      exactMinor(raw.totalPaid) === expected.paid &&
      exactMinor(raw.totalOutstanding) === expected.invoiced - expected.paid
    );
  });
  if (!perCurrencyMatches) return false;
  // FR-033: a scalar total exists only for exactly one currency; otherwise null.
  if (currencies.length !== 1) {
    return (
      summary.totalInvoiced === null &&
      summary.totalPaid === null &&
      summary.totalOutstanding === null
    );
  }
  const only = ledger.byCurrency.get(currencies[0])!;
  return (
    exactMinor(summary.totalInvoiced) === only.invoiced &&
    exactMinor(summary.totalPaid) === only.paid &&
    exactMinor(summary.totalOutstanding) === only.invoiced - only.paid
  );
}

export function assertStudentStatementResponse(
  snapshot: unknown,
  meta: unknown,
  expectedStudentId: string,
): asserts snapshot is StudentStatementSnapshot {
  if (
    !isWireRecord(snapshot) ||
    !Array.isArray(snapshot.invoices) ||
    !Array.isArray(snapshot.payments) ||
    !isWireRecord(meta)
  ) {
    throw new Error("Student statement response is incomplete or inconsistent");
  }
  const ledger = invoiceLedger(snapshot.invoices, expectedStudentId);
  const paymentIds = new Set<string>();
  const paymentsValid = snapshot.payments.every((payment) => {
    if (!hasValidPayment(payment, expectedStudentId) || paymentIds.has(payment.id)) {
      return false;
    }
    paymentIds.add(payment.id);
    return true;
  });
  const metaValid =
    Number.isSafeInteger(meta.invoiceCount) &&
    meta.invoiceCount === snapshot.invoices.length &&
    Number.isSafeInteger(meta.paymentCount) &&
    meta.paymentCount === snapshot.payments.length &&
    meta.complete === true;
  if (!ledger || !paymentsValid || !metaValid || !summaryMatches(snapshot, ledger)) {
    throw new Error("Student statement response is incomplete or inconsistent");
  }
}
