/**
 * Financial API — Subscription Analytics & Billing
 */

import { backendApi } from '../backend-api-client';
import { toExactMoneyString } from '@/lib/exact-money';

// ============================================================================
// SUBSCRIPTION ANALYTICS
// ============================================================================

export interface MonthlyRevenueTrend {
  month: string;
  revenue: number;
  invoice_count: number;
  paid_count: number;
}

export interface MRRData {
  /** ISO-4217 unit these sums are in; null when the caller has no tenant. */
  currency: string | null;
  current_mrr: number;
  previous_mrr: number;
  growth_percentage: number;
}

export interface AvgInvoiceData {
  /** ISO-4217 unit these sums are in; null when the caller has no tenant. */
  currency: string | null;
  average_amount: number;
  median_amount: number;
  total_invoices: number;
}

export interface CollectionRateData {
  collection_rate: number;
  total_invoiced: number;
  total_collected: number;
}

export interface SubscriptionInvoice {
  id: string;
  tenant_id: string;
  tenant_name?: string;
  amount: number;
  currency: string;
  status: 'pending' | 'paid' | 'overdue' | 'cancelled';
  due_date: string;
  paid_date?: string;
}

export interface PaymentMethodDistribution {
  method: string;
  count: number;
  total_amount: number;
  percentage: number;
}

export interface PlanInstance {
  id: string;
  tenant_id: string;
  tenant_name?: string;
  plan_id: string;
  plan_name: string;
  start_date: string;
  end_date?: string;
  status: 'active' | 'cancelled' | 'expired';
}

export interface TenantSummary {
  id: string;
  name: string;
  plan?: string;
  status: 'active' | 'suspended' | 'pending';
  created_at: string;
}

export async function fetchMonthlyRevenueTrend(): Promise<MonthlyRevenueTrend[]> {
  const { data } = await backendApi.get<MonthlyRevenueTrend[]>('/finance/analytics/monthly-revenue');
  return data;
}

export async function fetchMRR(): Promise<MRRData> {
  const { data } = await backendApi.get<MRRData>('/finance/analytics/mrr');
  return data;
}

export async function fetchAvgInvoice(): Promise<AvgInvoiceData> {
  const { data } = await backendApi.get<AvgInvoiceData>('/finance/analytics/avg-invoice');
  return data;
}

export async function fetchCollectionRate(): Promise<CollectionRateData> {
  const { data } = await backendApi.get<CollectionRateData>('/finance/analytics/collection-rate');
  return data;
}

export async function fetchSubscriptionInvoices(): Promise<SubscriptionInvoice[]> {
  const { data } = await backendApi.get<SubscriptionInvoice[]>('/finance/subscription-invoices');
  return data;
}

export async function downloadSubscriptionInvoicePdf(invoiceId: string): Promise<string> {
  const { data } = await backendApi.get<{ url: string }>(
    `/finance/subscription-invoices/${invoiceId}/pdf`
  );
  return data.url;
}

export interface ResendInvoiceResult {
  sent: boolean;
  message?: string;
}

export async function resendSubscriptionInvoice(
  invoiceId: string
): Promise<ResendInvoiceResult> {
  const { data } = await backendApi.post<ResendInvoiceResult>(
    `/finance/subscription-invoices/${invoiceId}/resend`
  );
  return data;
}

export async function fetchPaymentMethodDistribution(): Promise<PaymentMethodDistribution[]> {
  const { data } = await backendApi.get<PaymentMethodDistribution[]>('/finance/analytics/payment-methods');
  return data;
}

export async function fetchAllPlanInstances(): Promise<PlanInstance[]> {
  const { data } = await backendApi.get<PlanInstance[]>('/finance/plan-instances');
  return data;
}

export async function fetchAllTenants(): Promise<TenantSummary[]> {
  const { data } = await backendApi.get<TenantSummary[]>('/finance/tenants');
  return data;
}

// ============================================================================
// SUBSCRIPTION BILLING
// ============================================================================

export interface SubscriptionPayment {
  id: string;
  invoice_id: string;
  tenant_id: string;
  amount: number;
  currency: string;
  method: string;
  status: 'pending' | 'completed' | 'failed';
  transaction_id?: string;
  processed_at?: string | null;
  created_at: string;
}

export interface BillingHistoryItem {
  id: string;
  tenant_id: string;
  type: 'invoice' | 'payment' | 'credit' | 'refund';
  description: string;
  amount: number;
  balance_after: number;
  created_at: string;
}

export async function fetchSubscriptionPayments(
  tenantId?: string
): Promise<SubscriptionPayment[]> {
  const { data } = await backendApi.get<SubscriptionPayment[]>('/finance/subscription-payments', {
    params: tenantId ? { tenantId } : undefined,
  });
  return data;
}

export async function fetchBillingHistory(
  tenantId?: string
): Promise<BillingHistoryItem[]> {
  const { data } = await backendApi.get<BillingHistoryItem[]>('/finance/billing-history', {
    params: tenantId ? { tenantId } : undefined,
  });
  return data;
}

/**
 * POST /finance/tenants/:tenantId/invoices.
 *
 * `CreateTenantInvoiceDto.amount` is guarded by `@IsExactMoney`, so the amount
 * crosses the wire as an exact decimal STRING — a JSON number is rejected with
 * 400 (INV-MONEY-002).
 */
export async function generateSubscriptionInvoice(
  tenantId: string,
  params: { amount: string; description: string; due_date: string }
): Promise<{ invoiceId: string }> {
  const { data } = await backendApi.post<{ invoiceId: string }>(
    `/finance/tenants/${tenantId}/invoices`,
    { ...params, amount: toExactMoneyString(params.amount, 'Invoice amount') }
  );
  return data;
}

/**
 * POST /finance/invoices/:id/payments.
 *
 * `RecordSubscriptionPaymentDto.amount` is guarded by `@IsExactMoney`, so the
 * amount crosses the wire as an exact decimal STRING — a JSON number is
 * rejected with 400 (INV-MONEY-002).
 */
export async function recordSubscriptionPayment(
  invoiceId: string,
  params: { amount: string; method: string; transactionId?: string }
): Promise<{ paymentId: string }> {
  const { data } = await backendApi.post<{ paymentId: string }>(
    `/finance/invoices/${invoiceId}/payments`,
    { ...params, amount: toExactMoneyString(params.amount, 'Payment amount') }
  );
  return data;
}

export async function updateSubscriptionInvoice(
  invoiceId: string,
  // Mirrors the backend UpdateInvoiceDto whitelist (status/due_date/notes).
  // `amount` is intentionally NOT accepted — the DTO rejects it.
  params: Partial<{ status: string; due_date: string; notes: string }>
): Promise<void> {
  await backendApi.patch(`/finance/invoices/${invoiceId}`, params);
}

export async function fetchOrganizationBillingContact(
  orgId: string
): Promise<{ name: string; email: string; phone?: string } | null> {
  try {
    const { data } = await backendApi.get<{ name: string; email: string; phone?: string }>(
      `/finance/organizations/${orgId}/billing-contact`
    );
    return data;
  } catch {
    return null;
  }
}

export async function cancelSubscriptionInvoice(invoiceId: string): Promise<void> {
  await backendApi.post(`/finance/invoices/${invoiceId}/cancel`);
}

// ============================================================================
// BILLING DASHBOARD
// ============================================================================

export async function fetchAllSubscriptionInvoices(): Promise<SubscriptionInvoice[]> {
  const { data } = await backendApi.get<SubscriptionInvoice[]>('/finance/subscription-invoices/all');
  return data;
}

export async function fetchRecentSubscriptionInvoices(
  limit = 10
): Promise<SubscriptionInvoice[]> {
  const { data } = await backendApi.get<SubscriptionInvoice[]>('/finance/subscription-invoices/recent', {
    params: { limit },
  });
  return data;
}

export async function fetchUpcomingDueInvoices(
  days = 30
): Promise<SubscriptionInvoice[]> {
  const { data } = await backendApi.get<SubscriptionInvoice[]>('/finance/subscription-invoices/upcoming', {
    params: { days },
  });
  return data;
}
