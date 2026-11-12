/**
 * Financial API — Subscription Analytics & Billing
 */

import { backendApi } from '../backend-api-client';
import { fetchAllRows } from '../pagination';
import {
  fetchSubscriptionInvoicePage,
  fetchSubscriptionPaymentPage,
} from './subscription-pages';
import {
  assertAverageInvoiceResponse,
  assertCollectionRateResponse,
  assertMonthlyRevenueResponse,
  assertMrrResponse,
  assertPaymentMethodDistributionResponse,
} from './analytics-response-validation';

// ============================================================================
// SUBSCRIPTION ANALYTICS
// ============================================================================

export interface MonthlyRevenueTrend {
  month: string;
  /** ISO-4217 unit the backend actually aggregated. */
  currency: string;
  revenue: string;
  invoice_count: number;
  paid_count: number;
}

export interface MRRData {
  /** ISO-4217 unit these sums are in; null when the caller has no tenant. */
  currency: string | null;
  current_mrr: string;
  previous_mrr: string;
  growth_percentage: number;
}

export interface AvgInvoiceData {
  /** ISO-4217 unit these sums are in; null when the caller has no tenant. */
  currency: string | null;
  average_amount: string;
  median_amount: string;
  total_invoices: number;
}

export interface CollectionRateData {
  /** ISO-4217 unit these sums are in; null when the caller has no tenant. */
  currency: string | null;
  collection_rate: number;
  total_invoiced: string;
  total_collected: string;
}

export interface SubscriptionInvoice {
  id: string;
  tenant_id: string;
  tenant_name?: string;
  invoice_number?: string;
  amount: string;
  currency: string;
  status: 'pending' | 'paid' | 'overdue' | 'cancelled';
  due_date: string;
  paid_date?: string;
}

export interface PaymentMethodDistribution {
  method: string | null;
  currency: string;
  count: number;
  total_amount: string;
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

export async function fetchMonthlyRevenueTrend(): Promise<
  MonthlyRevenueTrend[]
> {
  const { data } = await backendApi.get<MonthlyRevenueTrend[]>(
    '/finance/analytics/monthly-revenue',
  );
  assertMonthlyRevenueResponse(data);
  return data;
}

export async function fetchMRR(): Promise<MRRData> {
  const { data } = await backendApi.get<MRRData>('/finance/analytics/mrr');
  assertMrrResponse(data);
  return data;
}

export async function fetchAvgInvoice(): Promise<AvgInvoiceData> {
  const { data } = await backendApi.get<AvgInvoiceData>(
    '/finance/analytics/avg-invoice',
  );
  assertAverageInvoiceResponse(data);
  return data;
}

export async function fetchCollectionRate(): Promise<CollectionRateData> {
  const { data } = await backendApi.get<CollectionRateData>(
    '/finance/analytics/collection-rate',
  );
  assertCollectionRateResponse(data);
  return data;
}

export async function fetchSubscriptionInvoices(): Promise<
  SubscriptionInvoice[]
> {
  return fetchAllRows<SubscriptionInvoice>(
    (after) => fetchSubscriptionInvoicePage(after, 100),
    { resource: 'Subscription invoices', maxRows: 10_000 },
  );
}

export async function downloadSubscriptionInvoicePdf(
  invoiceId: string,
): Promise<string> {
  const { data } = await backendApi.get<{ url: string }>(
    `/finance/subscription-invoices/${invoiceId}/pdf`,
  );
  return data.url;
}

export interface ResendInvoiceResult {
  sent: boolean;
  message?: string;
}

export async function resendSubscriptionInvoice(
  invoiceId: string,
  sendOperationId: string,
): Promise<ResendInvoiceResult> {
  const { data } = await backendApi.post<ResendInvoiceResult>(
    `/finance/subscription-invoices/${invoiceId}/resend`,
    undefined,
    {
      headers: {
        'idempotency-key': `subscription-invoice:${invoiceId}:${sendOperationId}`,
      },
    },
  );
  return data;
}

export async function fetchPaymentMethodDistribution(): Promise<
  PaymentMethodDistribution[]
> {
  const { data } = await backendApi.get<PaymentMethodDistribution[]>(
    '/finance/analytics/payment-methods',
  );
  assertPaymentMethodDistributionResponse(data);
  return data;
}

// ============================================================================
// SUBSCRIPTION BILLING
// ============================================================================

export interface SubscriptionPayment {
  id: string;
  invoice_id: string;
  tenant_id: string;
  amount: string;
  currency: string | null;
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
  currency: string;
  amount: string;
  balance_after: string;
  created_at: string;
}

export async function fetchSubscriptionPayments(
  _tenantId?: string,
): Promise<SubscriptionPayment[]> {
  // Tenant authority comes from the authenticated backend principal. Exhaust
  // the authoritative cursor feed before analytics treats the ledger as
  // complete; the historical optional tenant argument remains source-compatible
  // but is intentionally not trusted as a scope selector.
  return fetchAllRows<SubscriptionPayment>(
    (after) => fetchSubscriptionPaymentPage(after, 100),
    { resource: 'Subscription payments', maxRows: 10_000 },
  );
}

export async function fetchBillingHistory(
  tenantId?: string,
): Promise<BillingHistoryItem[]> {
  const { data } = await backendApi.get<BillingHistoryItem[]>(
    '/finance/billing-history',
    {
      params: tenantId ? { tenantId } : undefined,
    },
  );
  return data;
}

export async function updateSubscriptionInvoice(
  invoiceId: string,
  // Mirrors the backend UpdateInvoiceDto whitelist (status/due_date/notes).
  // `amount` is intentionally NOT accepted — the DTO rejects it.
  params: Partial<{ status: string; due_date: string; notes: string }>,
): Promise<void> {
  await backendApi.patch(`/finance/invoices/${invoiceId}`, params);
}

export interface OrganizationBillingContact {
  name: string;
  email: string;
  phone?: string;
}

export async function fetchOrganizationBillingContact(
  orgId: string,
): Promise<OrganizationBillingContact | null> {
  try {
    const { data } = await backendApi.get<OrganizationBillingContact>(
      `/finance/organizations/${orgId}/billing-contact`,
    );
    return data;
  } catch (error) {
    if ((error as { response?: { status?: number } })?.response?.status === 404) return null;
    throw error;
  }
}

export async function cancelSubscriptionInvoice(
  invoiceId: string,
): Promise<void> {
  await backendApi.post(`/finance/invoices/${invoiceId}/cancel`);
}

export {
  fetchSubscriptionBillingSummary,
  fetchSubscriptionInvoicePage,
  fetchSubscriptionPaymentPage,
} from './subscription-pages';
export type { SubscriptionBillingSummary } from './subscription-pages';
export {
  generateSubscriptionInvoice,
  recordSubscriptionPayment,
} from './subscription-writes';
export {
  fetchAllSubscriptionInvoices,
  fetchPlatformSubscriptionInvoicePage,
  updatePlatformSubscriptionInvoice,
  downloadPlatformSubscriptionInvoicePdf,
  resendPlatformSubscriptionInvoice,
  fetchRecentSubscriptionInvoices,
  fetchUpcomingDueInvoices,
} from './subscription-dashboard';
export type {
  PlatformInvoiceCurrencyTotal,
  PlatformSubscriptionInvoicePage,
} from './subscription-dashboard';
