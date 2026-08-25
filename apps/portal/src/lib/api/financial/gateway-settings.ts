/**
 * Financial API — Payment Gateway Settings, Bank Accounts & Households
 */

import { backendApi } from '../backend-api-client';
import type { CreateBankAccountInput } from './types';

// ============================================================================
// PAYMENT GATEWAY SETTINGS
// ============================================================================

// NOTE: secrets are WRITE-ONLY. The GET endpoint returns only enablement state,
// `is_configured`, and non-secret identifiers (shortcode / publishable key); the
// secret fields are sent on POST only and omitting them preserves the stored
// value server-side. Hence every secret field is optional.
export interface MpesaSettings {
  consumer_key?: string;
  consumer_secret?: string;
  business_shortcode?: string;
  passkey?: string;
  is_sandbox: boolean;
  is_enabled: boolean;
  /** GET-only: whether credentials are stored (secrets are never returned). */
  is_configured?: boolean;
}

export interface StripeSettings {
  publishable_key?: string;
  secret_key?: string;
  webhook_secret?: string;
  is_test_mode?: boolean;
  is_enabled: boolean;
  /** GET-only: whether credentials are stored (secrets are never returned). */
  is_configured?: boolean;
}

export async function fetchMpesaSettings(): Promise<MpesaSettings | null> {
  const { data } = await backendApi.get<MpesaSettings | null>(
    '/finance/settings/mpesa',
  );
  return data;
}

export async function fetchStripeSettings(): Promise<StripeSettings | null> {
  const { data } = await backendApi.get<StripeSettings | null>(
    '/finance/settings/stripe',
  );
  return data;
}

export async function upsertMpesaSettings(settings: MpesaSettings): Promise<void> {
  // The backend MpesaSettingsDto whitelists `business_shortcode`; the UI state
  // calls it `shortcode`. Remap at the boundary so the forbidNonWhitelisted
  // pipe doesn't 400 the whole save on the unknown `shortcode` key.
  const {
    shortcode,
    consumer_key,
    consumer_secret,
    business_shortcode,
    passkey,
    is_sandbox,
    is_enabled,
  } = settings as MpesaSettings & {
    shortcode?: string;
  };
  const persistedShortcode = shortcode ?? business_shortcode;
  await backendApi.post('/finance/settings/mpesa', {
    ...(consumer_key !== undefined && { consumer_key }),
    ...(consumer_secret !== undefined && { consumer_secret }),
    ...(persistedShortcode !== undefined && {
      business_shortcode: persistedShortcode,
    }),
    ...(passkey !== undefined && { passkey }),
    is_sandbox,
    is_enabled,
  });
}

export async function upsertStripeSettings(settings: StripeSettings): Promise<void> {
  const {
    publishable_key,
    secret_key,
    webhook_secret,
    is_test_mode,
    is_enabled,
  } = settings;
  await backendApi.post('/finance/settings/stripe', {
    ...(publishable_key !== undefined && { publishable_key }),
    ...(secret_key !== undefined && { secret_key }),
    ...(webhook_secret !== undefined && { webhook_secret }),
    ...(is_test_mode !== undefined && { is_test_mode }),
    is_enabled,
  });
}

export async function testMpesaConnection(): Promise<{ success: boolean; message?: string }> {
  const { data } = await backendApi.post<{ success: boolean; message?: string }>(
    '/finance/settings/mpesa/test'
  );
  return data;
}

export async function testStripeConnection(): Promise<{ success: boolean; message?: string }> {
  const { data } = await backendApi.post<{ success: boolean; message?: string }>(
    '/finance/settings/stripe/test'
  );
  return data;
}

// ============================================================================
// BANK ACCOUNTS
// ============================================================================

export interface BankAccount {
  id: string;
  tenant_id: string;
  account_name: string;
  account_number: string;
  bank_name: string;
  bank_code?: string;
  is_primary: boolean;
  balance?: string;
  last_synced_at?: string;
  created_at: string;
}

export interface BankTransaction {
  id: string;
  account_id: string;
  type: 'credit' | 'debit';
  amount: string;
  description: string;
  reference?: string;
  reference_number?: string;
  category?: string;
  is_reconciled?: boolean;
  bank_accounts?: { name: string; bank_name: string };
  balance_after: string;
  transaction_date: string;
  created_at: string;
}

export async function fetchBankAccounts(): Promise<BankAccount[]> {
  const { data } = await backendApi.get<BankAccount[]>('/finance/bank-accounts');
  return data;
}

export async function fetchBankTransactions(
  accountId: string,
  limit = 100
): Promise<BankTransaction[]> {
  const { data } = await backendApi.get<BankTransaction[]>(
    `/finance/bank-accounts/${accountId}/transactions`,
    { params: { limit } }
  );
  return data;
}

export async function syncBankAccount(accountId: string): Promise<{ success: boolean }> {
  const { data } = await backendApi.post<{ success: boolean }>(
    `/finance/bank-accounts/${accountId}/sync`
  );
  return data;
}

export async function fetchBankAccountById(id: string): Promise<BankAccount> {
  const { data } = await backendApi.get<BankAccount>(`/finance/bank-accounts/${id}`);
  return data;
}

export async function createBankAccountManual(
  input: CreateBankAccountInput
): Promise<BankAccount> {
  const { data } = await backendApi.post<BankAccount>('/finance/bank-accounts', input);
  return data;
}

// ============================================================================
// PAYMENT GATEWAYS
// ============================================================================

export interface PaymentGateway {
  id: string;
  name: string;
  type: 'stripe' | 'mpesa' | 'paypal' | 'manual';
  is_configured: boolean;
  is_enabled: boolean;
  settings?: Record<string, unknown>;
}

export interface PaymentTransaction {
  id: string;
  gateway_id: string;
  tenant_id: string;
  amount: string;
  currency: string;
  status: 'pending' | 'completed' | 'failed' | 'refunded';
  external_id?: string;
  created_at: string;
}

export async function fetchPaymentGateways(): Promise<PaymentGateway[]> {
  const { data } = await backendApi.get<PaymentGateway[]>('/finance/payment-gateways');
  return data;
}

export async function configurePaymentGateway(
  gatewayId: string,
  settings: Record<string, unknown>
): Promise<PaymentGateway> {
  const { data } = await backendApi.post<PaymentGateway>(
    `/finance/payment-gateways/${gatewayId}/configure`,
    settings
  );
  return data;
}

export async function togglePaymentGateway(
  gatewayId: string,
  enabled: boolean
): Promise<void> {
  await backendApi.post(`/finance/payment-gateways/${gatewayId}/toggle`, { enabled });
}

export async function fetchPaymentTransactions(
  filters?: { status?: string; invoice_id?: string },
): Promise<{ transactions: PaymentTransaction[]; aggregates: Array<{ currency: string; amount: string; count: number }>; total: number }> {
  const { fetchAllRows } = await import('../pagination');
  let aggregates: Array<{ currency: string; amount: string; count: number }> = [];
  let total = 0;
  const transactions = await fetchAllRows<PaymentTransaction>(async (after) => {
    const response = await backendApi.get<{ data: PaymentTransaction[]; meta: { total: number; hasMore: boolean; nextCursor: string | null }; aggregates: typeof aggregates }>('/finance/payment-transactions', {
      params: { ...filters, limit: 100, after },
    });
    aggregates = response.data.aggregates;
    total = response.data.meta.total;
    return response;
  }, { resource: 'Gateway transaction feed' });
  return { transactions, aggregates, total };
}

// ============================================================================
// HOUSEHOLDS
// ============================================================================

export interface Household {
  id: string;
  tenant_id: string;
  name: string;
  primary_contact_name?: string;
  primary_contact_phone?: string;
  primary_contact_email?: string;
  address?: string;
  created_at: string;
}

export async function fetchHouseholds(): Promise<Household[]> {
  const { fetchAllRows } = await import('../pagination');
  return fetchAllRows<Household>((after) => backendApi.get('/finance/households', {
    params: { limit: 100, after },
  }), { resource: 'Household register' });
}

export async function createHousehold(
  input: Omit<Household, 'id' | 'tenant_id' | 'created_at'>
): Promise<Household> {
  const { data } = await backendApi.post<Household>('/finance/households', input);
  return data;
}

export async function updateHousehold(
  householdId: string,
  updates: Partial<Household>
): Promise<Household> {
  const { data } = await backendApi.patch<Household>(
    `/finance/households/${householdId}`,
    updates
  );
  return data;
}

export async function linkStudentToHousehold(
  householdId: string,
  studentId: string
): Promise<void> {
  await backendApi.post(`/finance/households/${householdId}/students`, { studentId });
}
