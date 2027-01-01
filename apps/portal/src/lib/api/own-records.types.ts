/** The wire shapes of the own-record reads (feature 30 FR-101). */
export interface OwnRecordPage<T> {
  items: T[];
  next_cursor: string | null;
}
export interface OwnInvoice {
  id: string;
  invoice_number: string;
  issue_date: string;
  due_date: string;
  status: string;
  currency: string | null;
  total_amount: string;
  amount_paid: string;
}
export interface OwnPayment {
  id: string;
  receipt_number: string;
  payment_date: string;
  payment_method: string;
  status: string;
  currency: string | null;
  amount: string;
}
export interface OwnChild {
  id: string;
  display_name: string;
  admission_number: string;
}
