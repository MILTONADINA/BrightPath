/**
 * Fees - shared types
 */

import * as financialApi from '@/lib/api/financial';

type FeeStructureRow = financialApi.FeeStructure;

export interface Fee {
    id: string;
    name: string;
    amount: number;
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
    amount: number;
    payment_method: string;
    status?: string;
    payment_reference?: string;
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
    totalInvoiced: number;
    totalCollected: number;
    totalOutstanding: number;
    collectionRate: number;
    invoiceCount: number;
    paidInvoices: number;
    pendingInvoices: number;
    overdueInvoices: number;
}
