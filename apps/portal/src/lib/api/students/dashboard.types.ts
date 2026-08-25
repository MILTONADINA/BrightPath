export interface StudentFeeSummaryCurrencyTotal {
  currency: string;
  totalInvoiced: string;
  totalPaid: string;
  totalOutstanding: string;
}

/** Exact GET /finance/students/:studentId/summary response contract. */
export interface StudentFeeSummary {
  invoices: unknown[];
  payments: unknown[];
  summary: {
    totalInvoiced: string;
    totalPaid: string;
    balance: string;
    /** Distinct ISO codes; absent means denomination metadata is unavailable. */
    currencies?: string[];
    byCurrency?: StudentFeeSummaryCurrencyTotal[];
  };
}
