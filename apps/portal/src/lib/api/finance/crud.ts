/**
 * Finance API - Invoices CRUD, Payments CRUD, Fee Types & Refunds
 */

import { backendApi } from '../backendApi';
import type { UnpaidInvoice } from './dashboard';

// ============================================================================
// INVOICES CRUD
// ============================================================================

export interface InvoiceInput {
  student_id: string; total_amount: number; due_date: string;
  description?: string; items?: Array<{ description: string; amount: number }>;
}

export async function createInvoice(input: InvoiceInput) {
  const { data } = await backendApi.post('/finance/invoices', input); return data;
}

export async function fetchInvoices(params?: { status?: string; studentId?: string; fromDate?: string; toDate?: string; limit?: number }) {
  const { data } = await backendApi.get('/finance/invoices', { params }); return data;
}

export async function fetchInvoiceById(id: string) {
  const { data } = await backendApi.get(`/finance/invoices/${id}`); return data;
}

export async function updateInvoice(id: string, input: Partial<InvoiceInput>) {
  const { data } = await backendApi.patch(`/finance/invoices/${id}`, input); return data;
}

export async function deleteInvoice(id: string): Promise<void> { await backendApi.delete(`/finance/invoices/${id}`); }

// ============================================================================
// PAYMENTS CRUD
// ============================================================================

export interface PaymentInput {
  invoice_id?: string; student_id: string; amount: number; payment_method: string; payment_reference?: string;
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
// FEE TYPES & STRUCTURES
// ============================================================================

export interface FeeType {
  id: string; name: string; category: string; description?: string; is_recurring: boolean; is_active: boolean;
}

export async function fetchFeeTypes(): Promise<FeeType[]> {
  const { data } = await backendApi.get<FeeType[]>('/finance/fee-types'); return data;
}

export async function createFeeType(input: Omit<FeeType, 'id'>): Promise<FeeType> {
  const { data } = await backendApi.post<FeeType>('/finance/fee-types', input); return data;
}

export async function updateFeeType(id: string, input: Partial<FeeType>): Promise<FeeType> {
  const { data } = await backendApi.patch<FeeType>(`/finance/fee-types/${id}`, input); return data;
}

export async function deleteFeeType(id: string): Promise<void> { await backendApi.delete(`/finance/fee-types/${id}`); }

// ============================================================================
// REFUNDS
// ============================================================================

export interface RefundInput { payment_id: string; amount: number; reason: string; }

export async function processRefund(input: RefundInput) {
  const { data } = await backendApi.post('/finance/refunds', input); return data;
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
