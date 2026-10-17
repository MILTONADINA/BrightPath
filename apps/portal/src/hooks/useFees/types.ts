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

export type { RecordPaymentInput } from '@/lib/api/financial';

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
