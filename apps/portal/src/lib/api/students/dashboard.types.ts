import type { StudentFinancialSummarySnapshot } from '../financial/student-summary';

export type StudentFeeSummaryCurrencyTotal =
  StudentFinancialSummarySnapshot['summary']['byCurrency'][number];

/** Exact, runtime-validated GET /finance/students/:studentId/summary contract. */
export type StudentFeeSummary = StudentFinancialSummarySnapshot;
