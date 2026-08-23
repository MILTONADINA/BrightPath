export type { MobileMoneyPaymentResult } from './mobile-money-types';
/**
 * Financial API — Shared Types
 */

export interface FeeStructure {
    id: string;
    tenant_id: string;
    organization_id?: string | null;
    academic_year_id: string;
    name: string;
    category: 'tuition' | 'boarding' | 'transport' | 'activity' | 'exam' | 'uniform' | 'books' | 'lunch' | 'miscellaneous';
    amount: number;
    billing_frequency: 'one_time' | 'per_term' | 'per_semester' | 'annual' | 'monthly';
    grade_level_id?: string | null;
    is_mandatory: boolean;
    is_active: boolean;
    created_at: string;
    updated_at: string;
}

// Insert type for creating fee structures. INV-MONEY-002: `amount` leaves as an exact decimal STRING (@IsExactMoney rejects a JSON number); the read-side FeeStructure keeps a number because the row mapper converts it for display math.
export type FeeStructureInsert = Omit<FeeStructure, 'id' | 'created_at' | 'updated_at' | 'is_active' | 'amount'> & {
    is_active?: boolean; amount: string;
};

export interface Invoice {
    id: string;
    tenant_id: string;
    invoice_number: string;
    student_id: string;
    academic_year_id: string;
    term_id?: string | null;
    issue_date: string;
    due_date: string;
    subtotal: string;
    discount_amount: string;
    total_amount: string;
    amount_paid: string;
    balance: string | null;
    currency: string | null;
    /**
     * Canonical backend vocabulary (backend/src/finance/invoice-status.ts,
     * enforced by the `invoices_status_check` DB constraint). This previously
     * declared the LEGACY SYNONYMS — 'issued', 'partially_paid', 'canceled' —
     * which `normalizeInvoiceStatus` rewrites to 'pending', 'partial' and
     * 'cancelled' before anything is stored. The backend therefore never sends
     * them, so any code comparing against those three could not match, while a
     * comparison against the real 'cancelled' was a type error.
     */
    status:
        | 'draft'
        | 'pending'
        | 'partial'
        | 'paid'
        | 'overdue'
        | 'cancelled'
        | 'refunded';
    notes?: string | null;
    created_by: string;
    created_at: string;
    updated_at: string;
}

export interface InvoiceItem {
    id: string;
    tenant_id: string;
    invoice_id: string;
    fee_structure_id?: string | null;
    description: string;
    quantity: number;
    unit_price: string;
    amount: string | null;
    created_at: string;
}

export interface Payment {
    id: string;
    tenant_id: string;
    receipt_number: string;
    student_id: string;
    invoice_id?: string | null;
    guardian_id?: string | null;
    amount: number;
    /** ISO-4217 unit of `amount` (`payments.currency`, default KES). */
    currency?: string | null;
    payment_method: 'mpesa' | 'bank_transfer' | 'cash' | 'cheque' | 'card' | 'airtel_money' | 'mtn_momo' | 'orange_money' | 'tigopesa';
    payment_reference?: string | null;
    phone_number?: string | null;
    payment_date: string;
    processed_by?: string | null;
    status: 'pending' | 'completed' | 'failed' | 'reversed';
    notes?: string | null;
    metadata?: Record<string, unknown>;
    created_at: string;
    updated_at: string;
}

export interface CreateInvoiceInput {
    student_id: string;
    academic_year_id: string;
    term_id?: string;
    due_date: string;
    items: {
        fee_structure_id?: string;
        description: string;
        quantity: number;
        unit_price: string; // exact decimal string — @IsExactMoney rejects a number
    }[];
    discount_amount?: string;
    notes?: string;
}

// A single invoice line item, matching the backend InvoiceItemDto. `amount`/`unit_price` are @IsExactMoney-guarded: exact decimal strings, never numbers.
export interface InvoiceLineItemInput {
    description: string; amount: string; quantity?: number; unit_price?: string; fee_profile_id?: string;
}

// Flat invoice-create payload posted verbatim to POST /finance/invoices,
// mirroring the backend CreateInvoiceWithItemsDto wire contract
// (backend/src/finance/dto/create-invoice.dto.ts) — the real contract the
// create-invoice dialogs build, distinct from the nested CreateInvoiceInput.
// client_request_id (R72-13) is a client-minted idempotency key so a
// double-click / offline replay returns the existing invoice (no double-bill).
export interface InvoiceCreatePayload {
    student_id: string; invoice_number?: string; academic_year_id?: string;
    term_id?: string; issue_date?: string; due_date?: string;
    description?: string; notes?: string; status?: string; school_id?: string;
    subtotal?: string; discount_amount?: string; total_amount?: string;
    client_request_id?: string; items?: InvoiceLineItemInput[];
}

export interface RecordPaymentInput {
    student_id: string;
    invoice_id?: string;
    guardian_id?: string;
    /** CreatePaymentDto.amount is @IsExactMoney — an exact decimal STRING ("5000.00"), never a JSON number. */
    amount: string;
    payment_method: Payment['payment_method'];
    payment_reference?: string;
    phone_number?: string;
    payment_date: string;
    notes?: string;
}

export interface CreateFeeStructureInput {
    academic_year_id: string;
    name: string;
    category: FeeStructure['category'];
    amount: string; // exact decimal string ("25000.00") — @IsExactMoney 400s on a JSON number
    billing_frequency: FeeStructure['billing_frequency'];
    grade_level_id?: string;
    is_mandatory?: boolean;
    is_active?: boolean;
    description?: string;
}

export interface FeeStats {
    /** ISO-4217 unit of the money fields from /finance/stats; null = unit unknown, never guess a symbol. */
    currency: string | null;
    totalInvoiced: number;
    totalCollected: number;
    totalOutstanding: number;
    collectionRate: number;
    invoiceCount: number;
    paidInvoices: number;
    pendingInvoices: number;
    overdueInvoices: number;
}

export interface AcademicYear {
  id: string;
  name: string;
  start_date: string;
  end_date: string;
  is_current?: boolean;
}

export interface BulkInvoiceInput {
  studentIds: string[];
  academicYearId: string;
  termId?: string;
  feeStructureIds: string[];
  dueDate: string;
}

export interface MpesaPaymentInput {
  invoiceId: string;
  phoneNumber: string;
  amount: number;
}

export interface MpesaPaymentResult {
  paymentId: string;
  checkoutRequestId: string;
  status: 'initiated' | 'pending' | 'completed' | 'failed';
}

export type { StripePaymentIntentResult } from './stripe-types';

export interface StudentFeeSearchResult {
  id: string;
  admission_number: string;
  status: string;
  profiles?: {
    id: string;
    full_name: string;
    email: string;
    phone: string;
  } | null;
}

export interface StudentBasicInfo {
  id: string;
  admission_number: string;
  profiles?: { full_name: string } | null;
}

export interface DuplicatePaymentResult {
  id: string;
  invoice_id: string | null;
  amount: number;
  /** The payment's own currency; the warning used to print "KES" regardless. */
  currency?: string | null;
  transaction_id: string | null;
  status: string;
  created_at: string;
  invoices?: {
    id: string;
    invoice_number: string;
    students?: {
      profiles?: { full_name: string } | null;
    } | null;
  } | null;
}

export interface PaymentPlanWithDetails {
  id: string;
  total_amount: number;
  currency: string;
  status: string;
  student: {
    first_name: string;
    last_name: string;
    admission_number: string;
  };
  installments: Array<{
    id: string;
    amount: number;
    due_date: string;
    status: string;
    paid_date: string | null;
  }>;
}

export interface PaymentHistoryItem {
  id: string;
  amount: number | string;
  currency?: string | null;
  payment_method: string;
  payment_date: string;
  transaction_id: string;
  status: string;
}

export type { FinancialReportByTerm } from './report-types';

export interface FinanceSummaryStats {
  currency: string | null;
  totalRevenue: number;
  totalPending: number;
  paidCount: number;
  pendingCount: number;
  overdueCount: number;
  totalOutstanding: number;
}

export interface PaymentPlan {
  id: string;
  tenant_id: string;
  student_id: string;
  total_amount: number;
  currency: string;
  installments: number;
  payment_schedule: Array<{
    due_date: string;
    amount: number;
    status: 'pending' | 'paid' | 'overdue';
  }>;
  status: 'active' | 'completed' | 'cancelled';
  created_at: string;
}

export interface CreateBankAccountInput {
  account_name: string;
  bank_name: string;
  account_number: string;
  currency: string;
  is_primary?: boolean;
}
