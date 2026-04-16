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

export interface CreateInvoiceInput {
    invoice: {
        student_id: string;
        due_date: string;
        tenant_id: string;
        school_id: string;
        term_id?: string;
        academic_year_id: string;
    };
    items: Array<{
        description: string;
        amount: number;
        quantity: number;
        fee_id?: string;
    }>;
}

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
