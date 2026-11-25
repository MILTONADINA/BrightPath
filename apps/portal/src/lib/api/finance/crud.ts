/**
 * Finance API - Invoices CRUD, Payments CRUD, Fee Types & Refunds
 */

import { backendApi } from '../backendApi';
import { unwrapPage } from '../pagination';
import { fetchUnpaidInvoices, type UnpaidInvoice } from './dashboard';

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
// REFUNDS (read only)
// ============================================================================
// The write wrapper was removed: POST /finance/refunds is one of the seven
// legacy refund routes that stay LIVE only on the outstanding owner decision
// (FR-028 OWNER-FINANCE-001), and no portal screen used this wrapper — the
// refund surface reads through lib/api/financial/refunds.ts.

export async function fetchRefunds(params?: { status?: string; limit?: number }) {
  const { data } = await backendApi.get('/finance/refunds', { params }); return data;
}

// ============================================================================
// RECONCILIATION EXTENDED
// ============================================================================

export async function fetchUnpaidInvoicesForReconciliation(_tenantId?: string): Promise<UnpaidInvoice[]> {
  return fetchUnpaidInvoices(_tenantId);
}

