/**
 * Financial API Service
 * 
 * Handles fees, invoices, and payments
 */

import { supabase } from '@/integrations/supabase/client';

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

export interface Invoice {
    id: string;
    tenant_id: string;
    invoice_number: string;
    student_id: string;
    academic_year_id: string;
    term_id?: string | null;
    issue_date: string;
    due_date: string;
    subtotal: number;
    discount_amount: number;
    total_amount: number;
    amount_paid: number;
    balance: number; // Auto-calculated
    status: 'draft' | 'issued' | 'partially_paid' | 'paid' | 'overdue' | 'canceled';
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
    unit_price: number;
    amount: number; // Auto-calculated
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
        unit_price: number;
    }[];
    discount_amount?: number;
    notes?: string;
}

export interface RecordPaymentInput {
    student_id: string;
    invoice_id?: string;
    guardian_id?: string;
    amount: number;
    payment_method: Payment['payment_method'];
    payment_reference?: string;
    phone_number?: string;
    payment_date: string;
    notes?: string;
}

/**
 * Create invoice for a student
 */
export async function createInvoice(input: CreateInvoiceInput, userId: string) {
    // Calculate totals
    const subtotal = input.items.reduce((sum, item) => sum + (item.quantity * item.unit_price), 0);
    const discount = input.discount_amount || 0;
    const total = subtotal - discount;

    // Generate invoice number
    const invoiceNumber = `INV-${Date.now()}`;

    // Create invoice
    const { data: invoice, error: invoiceError } = await supabase
        .from('invoices')
        .insert({
            invoice_number: invoiceNumber,
            student_id: input.student_id,
            academic_year_id: input.academic_year_id,
            term_id: input.term_id,
            issue_date: new Date().toISOString().split('T')[0],
            due_date: input.due_date,
            subtotal,
            discount_amount: discount,
            total_amount: total,
            amount_paid: 0,
            status: 'issued',
            notes: input.notes,
            created_by: userId,
        })
        .select()
        .single();

    if (invoiceError) throw invoiceError;

    // Create invoice items
    const { data: items, error: itemsError } = await supabase
        .from('invoice_items')
        .insert(
            input.items.map(item => ({
                invoice_id: invoice.id,
                fee_structure_id: item.fee_structure_id,
                description: item.description,
                quantity: item.quantity,
                unit_price: item.unit_price,
            }))
        )
        .select();

    if (itemsError) throw itemsError;

    return {
        invoice: invoice as Invoice,
        items: items as InvoiceItem[],
    };
}

/**
 * Record a payment
 */
export async function recordPayment(input: RecordPaymentInput, userId: string) {
    // Generate receipt number
    const receiptNumber = `RCP-${Date.now()}`;

    const { data, error } = await supabase
        .from('payments')
        .insert({
            receipt_number: receiptNumber,
            student_id: input.student_id,
            invoice_id: input.invoice_id,
            guardian_id: input.guardian_id,
            amount: input.amount,
            payment_method: input.payment_method,
            payment_reference: input.payment_reference,
            phone_number: input.phone_number,
            payment_date: input.payment_date,
            processed_by: userId,
            status: 'completed',
            notes: input.notes,
        })
        .select()
        .single();

    if (error) throw error;

    // If invoice provided, create payment allocation and update invoice
    if (input.invoice_id) {
        const { error: allocationError } = await supabase
            .from('payment_allocations')
            .insert({
                payment_id: data.id,
                invoice_id: input.invoice_id,
                amount: input.amount,
            });

        if (allocationError) throw allocationError;

        // Update invoice amount_paid
        const { data: invoice } = await supabase
            .from('invoices')
            .select('amount_paid, total_amount')
            .eq('id', input.invoice_id)
            .single();

        if (invoice) {
            const newAmountPaid = invoice.amount_paid + input.amount;
            const newStatus = newAmountPaid >= invoice.total_amount
                ? 'paid'
                : 'partially_paid';

            await supabase
                .from('invoices')
                .update({
                    amount_paid: newAmountPaid,
                    status: newStatus,
                })
                .eq('id', input.invoice_id);
        }
    }

    return data as Payment;
}

/**
 * Fetch invoices for a student
 */
export async function fetchStudentInvoices(studentId: string) {
    const { data, error } = await supabase
        .from('invoices')
        .select(`
      *,
      invoice_items (*)
    `)
        .eq('student_id', studentId)
        .order('issue_date', { ascending: false });

    if (error) throw error;
    return data;
}

/**
 * Fetch payments for a student
 */
export async function fetchStudentPayments(studentId: string) {
    const { data, error } = await supabase
        .from('payments')
        .select(`
      *,
      invoices (
        invoice_number,
        total_amount
      )
    `)
        .eq('student_id', studentId)
        .order('payment_date', { ascending: false });

    if (error) throw error;
    return data;
}

/**
 * Get financial summary for a student
 */
export async function getStudentFinancialSummary(studentId: string) {
    // Get total invoiced
    const { data: invoices } = await supabase
        .from('invoices')
        .select('total_amount, amount_paid, balance')
        .eq('student_id', studentId)
        .neq('status', 'canceled');

    // Get total payments
    const { data: payments } = await supabase
        .from('payments')
        .select('amount')
        .eq('student_id', studentId)
        .eq('status', 'completed');

    const totalInvoiced = invoices?.reduce((sum, inv) => sum + inv.total_amount, 0) || 0;
    const totalPaid = payments?.reduce((sum, pmt) => sum + pmt.amount, 0) || 0;
    const totalBalance = invoices?.reduce((sum, inv) => sum + inv.balance, 0) || 0;

    return {
        totalInvoiced,
        totalPaid,
        totalBalance,
        invoiceCount: invoices?.length || 0,
        paymentCount: payments?.length || 0,
    };
}

/**
 * Fetch fee structures for an academic year
 */
export async function fetchFeeStructures(academicYearId?: string, gradeLevelId?: string) {
    let query = supabase
        .from('fee_structures')
        .select('*')
        .eq('is_active', true);

    if (academicYearId) {
        query = query.eq('academic_year_id', academicYearId);
    }

    if (gradeLevelId) {
        query = query.or(`grade_level_id.eq.${gradeLevelId},grade_level_id.is.null`);
    }

    const { data, error } = await query.order('category');

    if (error) throw error;
    return data as FeeStructure[];
}
