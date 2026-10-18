import type { AttendanceStatus } from '@/lib/constants/attendance';

// ============================================
// Query Result Types (with relations)
// ============================================

// Attendance with relations
export interface AttendanceRecordWithRelations {
  id: string;
  student_id: string;
  status: AttendanceStatus;
  students: {
    admission_number: string;
    profiles: {
      full_name: string;
    } | null;
  } | null;
  attendance_sessions: {
    class_id: string;
    date: string;
  } | null;
}

// Class section with basic info
export interface ClassSectionBasic {
  id: string;
  name: string;
}

// Staff member with roles
export interface StaffMemberWithRoles {
  id: string;
  full_name: string;
  email: string;
  phone: string;
  roles: string[];
}

// Department basic info
export interface DepartmentBasic {
  id: string;
  name: string;
  code?: string;
}

// Calendar event attendee
export interface CalendarEventAttendee {
  id: string;
  event_id: string;
  user_id: string;
  role: string;
  status: string;
  profiles?: {
    full_name: string;
    email: string;
  } | null;
}

// Invoice with student relations
export interface InvoiceWithStudentRelations {
  id: string;
  invoice_number: string;
  total_amount: string;
  paid_amount?: string | null;
  status: string;
  due_date?: string | null;
  created_at: string;
  students?: {
    id: string;
    admission_number: string;
    profiles?: {
      full_name: string;
      email?: string;
    } | null;
  } | null;
  terms?: {
    name: string;
  } | null;
}

// Flat row shape returned by GET /finance/invoices/export
// (backend FinanceInvoiceOpsService.exportInvoices). Distinct from the nested
// InvoiceWithStudentRelations used by the account-statement path.
export interface InvoiceExportRow {
  invoice_number: string;
  student_name: string;
  admission_number: string;
  student_email: string;
  term_name: string;
  /** ISO-4217 unit of this row's amounts, from `invoices.currency`. */
  currency: string;
  /** Exact Decimal(15,2) strings; never coerce through IEEE-754. */
  total_amount: string;
  amount_paid: string;
  balance: string;
  status: string;
  issue_date?: string | null;
  due_date?: string | null;
  created_at?: string | null;
}

// Payment with invoice relations
export interface PaymentWithInvoiceRelations {
  id: string;
  amount: string;
  /** ISO-4217 unit of `amount`, from `payments.currency`. */
  currency?: string | null;
  payment_method?: string | null;
  payment_date?: string | null;
  students?: {
    first_name?: string | null;
    last_name?: string | null;
    admission_number?: string | null;
  } | null;
  // Legacy statement rows may still expose these aliases.
  method?: string | null;
  paid_at?: string | null;
  status: string;
  created_at?: string | null;
  payment_reference?: string | null;
  transaction_ref?: string | null;
  idempotency_key?: string | null;
  invoices?: {
    invoice_number?: string;
    students?: {
      admission_number?: string;
      profiles?: {
        full_name?: string;
      } | null;
    } | null;
  } | null;
}

// Bank transaction with relations
export interface BankTransaction {
  id: string;
  bank_account_id: string;
  transaction_date: string;
  description: string | null;
  amount: string;
  type: 'credit' | 'debit';
  balance_after: string | null;
  reference_number: string | null;
  category: string | null;
  is_reconciled: boolean;
  bank_accounts?: {
    id: string;
    name: string;
    bank_name: string | null;
    account_number: string | null;
    currency?: string | null;
  } | null;
}

// Payment with invoice and student relations
export interface PaymentWithInvoiceAndStudent {
  id: string;
  payment_reference: string | null;
  amount: string;
  status: string;
  transaction_ref: string | null;
  paid_at: string | null;
  invoices?: {
    invoice_number: string;
    students?: {
      admission_number: string;
      profiles?: {
        full_name: string;
      } | null;
    } | null;
  } | null;
}
