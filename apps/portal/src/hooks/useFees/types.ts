/**
 * Fees - shared types
 */

import * as financialApi from '@/lib/api/financial';

type FeeStructureRow = financialApi.FeeStructure;

export interface Fee {
    id: string;
    name: string;
    amount: string;
    category: string;
    [key: string]: unknown;
}

// The fees hooks build the flat POST /finance/invoices wire payload, so
// CreateInvoiceInput here is the data layer's canonical flat contract
// (InvoiceCreatePayload). The previous nested `{ invoice, items }` shape did NOT
// match what the backend accepts nor what the create-invoice dialogs build, so
// wiring the real mutation against it type-errored.
export type { InvoiceLineItemInput as InvoiceItemInput } from '@/lib/api/financial';
export type { InvoiceCreatePayload as CreateInvoiceInput } from '@/lib/api/financial';

export interface RecordPaymentInput {
    invoice_id: string;
    student_id: string;
    // CreatePaymentDto.amount is @IsExactMoney: an exact decimal STRING
    // ("5000.00"). A JSON number is rejected outright (400), so the amount must
    // reach here as text and never round-trip through a float on the way.
    amount: string;
    payment_method: string;
    // CreatePaymentDto requires a unique receipt_number and a payment_date; the
    // data layer POSTs this payload verbatim to /finance/payments, so both must
    // be present or the global ValidationPipe 400s ("property should not exist"
    // is avoided and @IsNotEmpty is satisfied). receipt_number is client-minted
    // (RCP-<ts>); payment_date is a date-only ISO string.
    receipt_number: string;
    payment_date: string;
    status?: string;
    payment_reference?: string;
    phone_number?: string | null;
}

export interface FeeStructure extends FeeStructureRow {
    description?: string;
}

export interface AcademicYear {
    id: string;
    name: string;
    is_current: boolean;
}

export interface FeeStats {
    /** ISO-4217 unit of the money fields from /finance/stats; null = unit unknown, never guess a symbol. */
    currency: string | null;
    totalInvoiced: string;
    totalCollected: string;
    totalOutstanding: string;
    collectionRate: number;
    invoiceCount: number;
    paidInvoices: number;
    pendingInvoices: number;
    overdueInvoices: number;
}
