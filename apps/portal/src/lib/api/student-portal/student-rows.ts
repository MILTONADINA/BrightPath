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
  total_amount: string;
  paid_amount: string;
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

export interface StudentPayment {
  id: string;
  amount: string;
  currency?: string | null;
  paid_at?: string | null;
  payment_date?: string | null;
  created_at: string;
  payment_method?: string | null;
  payment_reference?: string | null;
  status: string;
  invoices?: {
    invoice_number: string;
    notes?: string | null;
  } | null;
}
