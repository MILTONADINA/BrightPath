/**
 * Finance API - Invoices CRUD, Payments CRUD, Fee Types & Refunds
 */

import { backendApi } from '../backendApi';
import { toExactMoneyString } from '@/lib/exact-money';
import { unwrapPage } from '../pagination';
import type { UnpaidInvoice } from './dashboard';

// ============================================================================
// INVOICES CRUD
// ============================================================================

export interface InvoiceInput {
  student_id: string; total_amount: string; due_date: string;
  description?: string; items?: Array<{ description: string; amount: string }>;
}

export async function createInvoice(input: InvoiceInput) {
  const { data } = await backendApi.post('/finance/invoices', input); return data;
}

export async function fetchInvoices(params?: { status?: string; student_id?: string; start_date?: string; end_date?: string; limit?: number; after?: string }) {
  return unwrapPage(await backendApi.get<unknown[]>('/finance/invoices', { params })).data;
}

export async function fetchInvoiceById(id: string) {
  const { data } = await backendApi.get(`/finance/invoices/${id}`); return data;
}

export async function updateInvoice(id: string, input: Partial<InvoiceInput>) {
  const { data } = await backendApi.patch(`/finance/invoices/${id}`, input); return data;
}

// ============================================================================
// PAYMENTS CRUD
// ============================================================================

export interface PaymentInput {
  invoice_id?: string; student_id: string; amount: string; payment_method: string; payment_reference?: string;
}

export async function recordPayment(input: PaymentInput) {
  const { data } = await backendApi.post('/finance/payments', input); return data;
}

export async function fetchPayments(params?: { status?: string; paymentMethod?: string; fromDate?: string; toDate?: string; limit?: number }) {
  const { data } = await backendApi.get('/finance/payments', { params }); return data;
}

export async function fetchPaymentById(id: string) {
  const { data } = await backendApi.get(`/finance/payments/${id}`); return data;
}

// ============================================================================
// REFUNDS
// ============================================================================

export interface RefundInput { payment_id: string; amount: string; reason: string; }

/**
 * POST /finance/refunds. `CreateRefundDto.amount` is @IsExactMoney, so the
 * amount is normalised to an exact decimal string here — the declared type
 * alone does not stop a JS number reaching the body at runtime.
 */
export async function processRefund(input: RefundInput) {
  const { data } = await backendApi.post('/finance/refunds', {
    ...input,
    amount: toExactMoneyString(input.amount, 'Refund amount'),
  });
  return data;
}

export async function fetchRefunds(params?: { status?: string; limit?: number }) {
  const { data } = await backendApi.get('/finance/refunds', { params }); return data;
}

// ============================================================================
// RECONCILIATION EXTENDED
// ============================================================================

export async function fetchUnpaidInvoicesForReconciliation(_tenantId?: string): Promise<UnpaidInvoice[]> {
  const { data } = await backendApi.get<UnpaidInvoice[]>('/finance/invoices/unpaid'); return data;
}

export interface AutoMatchResult { matched: number; unmatched: number; errors?: string[]; }

export async function autoMatchPayments(_tenantId?: string): Promise<AutoMatchResult> {
  const { data } = await backendApi.post<AutoMatchResult>('/finance/reconciliation/auto-match'); return data;
}
