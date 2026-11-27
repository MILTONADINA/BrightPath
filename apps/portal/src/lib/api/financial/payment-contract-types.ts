import type {
  PaymentWireMethod,
  PaymentWireStatus,
} from "./payment-wire-vocabulary";

export interface Payment {
  id: string;
  tenant_id: string;
  receipt_number: string;
  student_id: string;
  invoice_id?: string | null;
  guardian_id?: string | null;
  amount: string;
  /** ISO-4217 unit of `amount` (`payments.currency`, default KES). */
  currency?: string | null;
  /** Durable methods authored by the finance payment write paths. */
  payment_method: PaymentWireMethod;
  payment_reference?: string | null;
  phone_number?: string | null;
  payment_date: string;
  processed_by?: string | null;
  /** Canonical chk_payments_status vocabulary. */
  status: PaymentWireStatus;
  notes?: string | null;
  metadata?: Record<string, unknown>;
  organization_id?: string | null;
  deleted_at?: string | null;
  students?: {
    id: string;
    first_name: string;
    last_name: string;
    admission_number: string;
    profiles?: { full_name?: string | null } | null;
  } | null;
  invoices?: {
    id: string;
    invoice_number: string;
    student_id?: string;
    students?: {
      admission_number?: string;
      profiles?: { full_name?: string | null } | null;
    } | null;
  } | null;
  created_at: string;
  updated_at: string;
}
