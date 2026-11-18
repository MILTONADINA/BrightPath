/**
 * Types for GET /finance/reports/by-term.
 *
 * Split out of types.ts, which sits at the 300-line portal cap. Kept as its own
 * module rather than trimmed, because the comments here record a contract that
 * was WRONG in a way TypeScript could not catch: the interface described a
 * payload the backend never sent, so the compiler happily checked the portal
 * against a fiction while the Excel export wrote "N/A" for every student.
 */
export interface FinancialReportByTerm {
  /**
   * Ledger currency for every amount below. `invoices.currency` defaults to
   * KES (the SCHOOL ledger) — distinct from subscription_invoices/credit_notes,
   * which default USD because platform billing genuinely is USD.
   */
  currency: string | null;
  /** The term's invoices span >1 currency, so the totals are not summable. */
  mixedCurrency: boolean;
  totalExpected: string | null;
  totalCollected: string | null;
  totalOutstanding: string | null;
  collectionRate: string | null;
  currencyTotals: Array<{
    /** null = invoices with no recorded currency (FR-009); never merged. */
    currency: string | null;
    totalExpected: string;
    totalCollected: string;
    totalOutstanding: string;
    collectionRate: string;
  }>;
  paidCount: number;
  pendingCount: number;
  overdueCount: number;
  /**
   * Keys below mirror what /finance/reports/by-term ACTUALLY returns. The
   * previous declaration described a payload the backend never sent:
   * `paid_amount` (it sends `amount_paid`) and `students.profiles.full_name`
   * (it sends a flat `student_name`). Because the interface was a compile-time
   * fiction, tsc could not catch it — the Excel export silently wrote "N/A"
   * for every student, 0 for every Paid Amount, and therefore overstated each
   * row's Outstanding by the full amount already paid.
   */
  invoices: Array<{
    id: string;
    invoice_number: string | null;
    total_amount: string;
    amount_paid: string;
    currency: string | null;
    status: string | null;
    /** Calendar day, YYYY-MM-DD. */
    due_date: string;
    student_name: string;
    admission_number: string;
  }>;
  meta: {
    total: number;
    limit: number;
    hasMore: boolean;
    nextCursor: string | null;
    /** Fingerprint of every row/value in this immutable pagination cohort. */
    generation: string;
    /** Present and true only after the client has verified every page. */
    complete?: boolean;
  };
}
