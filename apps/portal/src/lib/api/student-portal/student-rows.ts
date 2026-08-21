/**
 * Row shapes returned by the student-portal fee endpoints.
 *
 * Extracted from core.ts to keep that file under the 300-line portal cap.
 */
export interface StudentInvoice {
  id: string;
  invoice_number: string;
  /** ISO-4217 unit of this row (`invoices.currency`). */
  currency?: string | null;
  total_amount: number;
  paid_amount: number;
  status: string;
  due_date: string;
  created_at: string;
  description: string | null;
  terms: {
    name: string;
  } | null;
  academic_years: {
    name: string;
  } | null;
}
