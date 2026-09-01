/**
 * Tests for financial.ts — Subscription Billing, Bank Accounts, Payment Gateways,
 * Mobile Money, Households, Payment Gateway Settings
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';

const mockGet = vi.fn();
const mockPost = vi.fn();
const mockPatch = vi.fn();
const mockDelete = vi.fn();

vi.mock('@/lib/api/backend-api-client', () => ({
  backendApi: {
    get: (...args: unknown[]) => mockGet(...args),
    post: (...args: unknown[]) => mockPost(...args),
    patch: (...args: unknown[]) => mockPatch(...args),
    delete: (...args: unknown[]) => mockDelete(...args),
  },
}));

import {
  // Subscription billing
  fetchSubscriptionPayments,
  fetchBillingHistory,
  generateSubscriptionInvoice,
  recordSubscriptionPayment,
  updateSubscriptionInvoice,
  fetchOrganizationBillingContact,
  cancelSubscriptionInvoice,
  // Payment gateway settings
  fetchMpesaSettings,
  fetchStripeSettings,
  upsertMpesaSettings,
  upsertStripeSettings,
  testMpesaConnection,
  testStripeConnection,
  // Payment analytics
  fetchPaymentAnalytics,
  fetchAllSubscriptionInvoices,
  fetchPlatformSubscriptionInvoicePage,
  updatePlatformSubscriptionInvoice,
  downloadPlatformSubscriptionInvoicePdf,
  resendPlatformSubscriptionInvoice,
  fetchRecentSubscriptionInvoices,
  fetchUpcomingDueInvoices,
  // Bank accounts
  fetchBankAccounts,
  fetchBankTransactions,
  syncBankAccount,
  fetchBankAccountById,
  createBankAccountManual,
  // Payment gateways
  fetchPaymentGateways,
  configurePaymentGateway,
  togglePaymentGateway,
  fetchPaymentTransactions,
  // Mobile money
  initiateMTNPayment,
  initiateAirtelPayment,
  // Households
  fetchHouseholds,
  createHousehold,
  updateHousehold,
  linkStudentToHousehold,
} from '@/lib/api/financial';

describe('Financial API — Subscription Billing', () => {
  beforeEach(() => vi.clearAllMocks());

  it('fetchSubscriptionPayments without tenantId', async () => {
    mockGet.mockResolvedValue({
      data: {
        data: [],
        meta: { total: 0, limit: 100, hasMore: false, nextCursor: null },
      },
    });
    await fetchSubscriptionPayments();
    expect(mockGet).toHaveBeenCalledWith('/finance/subscription-payments/page', {
      params: { limit: 100 },
    });
  });

  it('fetchSubscriptionPayments with tenantId', async () => {
    mockGet.mockResolvedValue({
      data: {
        data: [{ id: 'sp1' }],
        meta: { total: 1, limit: 100, hasMore: false, nextCursor: null },
      },
    });
    const result = await fetchSubscriptionPayments('t1');
    expect(mockGet).toHaveBeenCalledWith('/finance/subscription-payments/page', {
      params: { limit: 100 },
    });
    expect(result).toHaveLength(1);
  });

  it('fetchBillingHistory without tenantId', async () => {
    mockGet.mockResolvedValue({ data: [] });
    await fetchBillingHistory();
    expect(mockGet).toHaveBeenCalledWith('/finance/billing-history', { params: undefined });
  });

  it('fetchBillingHistory with tenantId', async () => {
    mockGet.mockResolvedValue({ data: [{ id: 'bh1', type: 'invoice' }] });
    const result = await fetchBillingHistory('t1');
    expect(mockGet).toHaveBeenCalledWith('/finance/billing-history', { params: { tenantId: 't1' } });
    expect(result[0].type).toBe('invoice');
  });

  it('generateSubscriptionInvoice calls POST with an exact decimal string amount', async () => {
    mockPost.mockResolvedValue({ data: { invoiceId: 'inv1' } });
    const clientRequestId = '11111111-1111-4111-8111-111111111111';
    const result = await generateSubscriptionInvoice('t1', { amount: '100.00', description: 'Monthly', due_date: '2026-05-01', clientRequestId });
    expect(mockPost).toHaveBeenCalledWith('/finance/tenants/t1/invoices', { amount: '100.00', description: 'Monthly', due_date: '2026-05-01', clientRequestId }, { headers: { 'idempotency-key': clientRequestId } });
    expect(typeof (mockPost.mock.calls[0][1] as Record<string, unknown>).amount).toBe('string');
    expect(result.invoiceId).toBe('inv1');
  });

  it('recordSubscriptionPayment calls POST with an exact decimal string amount', async () => {
    mockPost.mockResolvedValue({ data: { paymentId: 'pay1' } });
    const result = await recordSubscriptionPayment('inv1', { amount: '100.00', method: 'mpesa', transactionId: 'TX-1' });
    expect(mockPost).toHaveBeenCalledWith('/finance/invoices/inv1/payments', { amount: '100.00', method: 'mpesa', transactionId: 'TX-1' });
    expect(typeof (mockPost.mock.calls[0][1] as Record<string, unknown>).amount).toBe('string');
    expect(result.paymentId).toBe('pay1');
  });

  it('updateSubscriptionInvoice calls PATCH', async () => {
    mockPatch.mockResolvedValue({});
    await updateSubscriptionInvoice('inv1', { status: 'paid' });
    expect(mockPatch).toHaveBeenCalledWith('/finance/invoices/inv1', { status: 'paid' });
  });

  it('fetchOrganizationBillingContact returns data', async () => {
    mockGet.mockResolvedValue({ data: { name: 'John', email: 'j@x.com' } });
    const result = await fetchOrganizationBillingContact('org1');
    expect(mockGet).toHaveBeenCalledWith('/finance/organizations/org1/billing-contact');
    expect(result?.name).toBe('John');
  });

  it('fetchOrganizationBillingContact returns null only for an authoritative 404', async () => {
    mockGet.mockRejectedValue({ response: { status: 404 } });
    const result = await fetchOrganizationBillingContact('org1');
    expect(result).toBeNull();
  });

  it('fetchOrganizationBillingContact propagates an outage', async () => {
    const outage = Object.assign(new Error('unavailable'), { response: { status: 503 } });
    mockGet.mockRejectedValue(outage);
    await expect(fetchOrganizationBillingContact('org1')).rejects.toBe(outage);
  });

  it('cancelSubscriptionInvoice calls POST', async () => {
    mockPost.mockResolvedValue({});
    await cancelSubscriptionInvoice('inv1');
    expect(mockPost).toHaveBeenCalledWith('/finance/invoices/inv1/cancel');
  });
});

describe('Financial API — Payment Gateway Settings', () => {
  beforeEach(() => vi.clearAllMocks());

  it('fetchMpesaSettings returns settings', async () => {
    const settings = { consumer_key: 'ck', is_enabled: true };
    mockGet.mockResolvedValue({ data: settings });
    const result = await fetchMpesaSettings();
    expect(result).toEqual(settings);
  });

  it('fetchMpesaSettings propagates read failures', async () => {
    mockGet.mockRejectedValue(new Error('fail'));
    await expect(fetchMpesaSettings()).rejects.toThrow('fail');
  });

  it('fetchStripeSettings returns settings', async () => {
    mockGet.mockResolvedValue({ data: { publishable_key: 'pk_test', is_enabled: true } });
    const result = await fetchStripeSettings();
    expect(result?.publishable_key).toBe('pk_test');
  });

  it('fetchStripeSettings propagates read failures', async () => {
    mockGet.mockRejectedValue(new Error('fail'));
    await expect(fetchStripeSettings()).rejects.toThrow('fail');
  });

  it('upsertMpesaSettings calls POST', async () => {
    const settings = {
      consumer_key: 'ck',
      consumer_secret: 'cs',
      business_shortcode: '123',
      passkey: 'pk',
      is_sandbox: true,
      is_enabled: true,
      is_configured: true,
      server_only: 'must-not-round-trip',
    };
    mockPost.mockResolvedValue({});
    await upsertMpesaSettings(settings);
    expect(mockPost).toHaveBeenCalledWith('/finance/settings/mpesa', {
      consumer_key: 'ck',
      consumer_secret: 'cs',
      business_shortcode: '123',
      passkey: 'pk',
      is_sandbox: true,
      is_enabled: true,
    });
  });

  it('upsertStripeSettings calls POST', async () => {
    const settings = {
      publishable_key: 'pk',
      secret_key: 'sk',
      webhook_secret: 'whsec',
      is_test_mode: false,
      is_enabled: true,
      is_configured: true,
      server_only: 'must-not-round-trip',
    };
    mockPost.mockResolvedValue({});
    await upsertStripeSettings(settings);
    expect(mockPost).toHaveBeenCalledWith('/finance/settings/stripe', {
      publishable_key: 'pk',
      secret_key: 'sk',
      webhook_secret: 'whsec',
      is_test_mode: false,
      is_enabled: true,
    });
  });

  it('testMpesaConnection calls POST', async () => {
    mockPost.mockResolvedValue({ data: { success: true, message: 'OK' } });
    const result = await testMpesaConnection();
    expect(mockPost).toHaveBeenCalledWith('/finance/settings/mpesa/test');
    expect(result.success).toBe(true);
  });

  it('testStripeConnection calls POST', async () => {
    mockPost.mockResolvedValue({ data: { success: false, message: 'Invalid key' } });
    const result = await testStripeConnection();
    expect(mockPost).toHaveBeenCalledWith('/finance/settings/stripe/test');
    expect(result.success).toBe(false);
  });
});

describe('Financial API — Payment Analytics & Dashboard', () => {
  beforeEach(() => vi.clearAllMocks());

  it('fetchPaymentAnalytics calls GET', async () => {
    const analytics = {
      currency: 'KES', total_collected: '5000.00', total_pending: '0.00',
      total_overdue: '0.00', collection_rate: 100, avg_payment_time_days: 1,
      payment_method_breakdown: [{ method: 'cash', amount: '5000.00', count: 1 }],
    };
    mockGet.mockResolvedValue({ data: analytics });
    const result = await fetchPaymentAnalytics();
    // No window asked for -> no params; the reporting window is opt-in.
    expect(mockGet).toHaveBeenCalledWith('/finance/analytics/payments', {
      params: {},
    });
    expect(result.total_collected).toBe('5000.00');
  });

  it('fetchAllSubscriptionInvoices calls GET', async () => {
    mockGet.mockResolvedValue({ data: [{ id: 'si1' }] });
    const result = await fetchAllSubscriptionInvoices();
    expect(mockGet).toHaveBeenCalledWith('/finance/subscription-invoices/all');
    expect(result).toHaveLength(1);
  });

  it('fetches a cross-tenant platform page with explicit pagination', async () => {
    const page = {
      data: [],
      meta: { total: 0, page: 2, limit: 50, hasMore: false },
      totals: { paid: [], pending: [], overdue: [] },
    };
    mockGet.mockResolvedValue({ data: page });
    await expect(fetchPlatformSubscriptionInvoicePage(2, 50)).resolves.toBe(page);
    expect(mockGet).toHaveBeenCalledWith(
      '/finance/platform/subscription-invoices',
      { params: { page: 2, limit: 50 } },
    );
  });

  it('uses platform-owned update and PDF routes', async () => {
    mockPatch.mockResolvedValue({ data: {} });
    mockGet.mockResolvedValue({ data: { url: 'data:pdf' } });
    await updatePlatformSubscriptionInvoice('invoice-1', {
      status: 'cancelled',
    });
    await expect(
      downloadPlatformSubscriptionInvoicePdf('invoice-1'),
    ).resolves.toBe('data:pdf');
    expect(mockPatch).toHaveBeenCalledWith(
      '/finance/platform/subscription-invoices/invoice-1',
      { status: 'cancelled' },
    );
    expect(mockGet).toHaveBeenCalledWith(
      '/finance/platform/subscription-invoices/invoice-1/pdf',
    );
  });

  it('binds platform resend retries to the invoice and operation', async () => {
    mockPost.mockResolvedValue({ data: { sent: true } });
    await resendPlatformSubscriptionInvoice('invoice-1', 'operation-1');
    expect(mockPost).toHaveBeenCalledWith(
      '/finance/platform/subscription-invoices/invoice-1/resend',
      undefined,
      {
        headers: {
          'idempotency-key': 'subscription-invoice:invoice-1:operation-1',
        },
      },
    );
  });

  it('fetchRecentSubscriptionInvoices uses default limit', async () => {
    mockGet.mockResolvedValue({ data: [] });
    await fetchRecentSubscriptionInvoices();
    expect(mockGet).toHaveBeenCalledWith('/finance/subscription-invoices/recent', { params: { limit: 10 } });
  });

  it('fetchRecentSubscriptionInvoices uses custom limit', async () => {
    mockGet.mockResolvedValue({ data: [] });
    await fetchRecentSubscriptionInvoices(5);
    expect(mockGet).toHaveBeenCalledWith('/finance/subscription-invoices/recent', { params: { limit: 5 } });
  });

  it('fetchUpcomingDueInvoices uses default days', async () => {
    mockGet.mockResolvedValue({ data: [] });
    await fetchUpcomingDueInvoices();
    expect(mockGet).toHaveBeenCalledWith('/finance/subscription-invoices/upcoming', { params: { days: 30 } });
  });

  it('fetchUpcomingDueInvoices uses custom days', async () => {
    mockGet.mockResolvedValue({ data: [{ id: 'ud1' }] });
    await fetchUpcomingDueInvoices(7);
    expect(mockGet).toHaveBeenCalledWith('/finance/subscription-invoices/upcoming', { params: { days: 7 } });
  });
});

describe('Financial API — Bank Accounts', () => {
  beforeEach(() => vi.clearAllMocks());

  it('fetchBankAccounts calls GET', async () => {
    mockGet.mockResolvedValue({ data: [{ id: 'ba1', account_name: 'Main' }] });
    const result = await fetchBankAccounts();
    expect(mockGet).toHaveBeenCalledWith('/finance/bank-accounts');
    expect(result[0].account_name).toBe('Main');
  });

  it('fetchBankTransactions calls GET with default limit', async () => {
    mockGet.mockResolvedValue({ data: [] });
    await fetchBankTransactions('ba1');
    expect(mockGet).toHaveBeenCalledWith('/finance/bank-accounts/ba1/transactions', { params: { limit: 100 } });
  });

  it('fetchBankTransactions calls GET with custom limit', async () => {
    mockGet.mockResolvedValue({ data: [{ id: 'bt1', type: 'credit' }] });
    const result = await fetchBankTransactions('ba1', 10);
    expect(mockGet).toHaveBeenCalledWith('/finance/bank-accounts/ba1/transactions', { params: { limit: 10 } });
    expect(result[0].type).toBe('credit');
  });

  it('syncBankAccount calls POST', async () => {
    mockPost.mockResolvedValue({ data: { success: true } });
    const result = await syncBankAccount('ba1');
    expect(mockPost).toHaveBeenCalledWith('/finance/bank-accounts/ba1/sync');
    expect(result.success).toBe(true);
  });

  it('fetchBankAccountById calls GET', async () => {
    mockGet.mockResolvedValue({ data: { id: 'ba1', bank_name: 'KCB' } });
    const result = await fetchBankAccountById('ba1');
    expect(mockGet).toHaveBeenCalledWith('/finance/bank-accounts/ba1');
    expect(result.bank_name).toBe('KCB');
  });

  it('createBankAccountManual calls POST', async () => {
    const input = { account_name: 'Savings', bank_name: 'Equity', account_number: '123', currency: 'KES' };
    mockPost.mockResolvedValue({ data: { id: 'ba2', ...input } });
    const result = await createBankAccountManual(input);
    expect(mockPost).toHaveBeenCalledWith('/finance/bank-accounts', input);
    expect(result.id).toBe('ba2');
  });
});

describe('Financial API — Payment Gateways', () => {
  beforeEach(() => vi.clearAllMocks());

  it('fetchPaymentGateways calls GET', async () => {
    mockGet.mockResolvedValue({ data: [{ id: 'gw1', name: 'Stripe', is_enabled: true }] });
    const result = await fetchPaymentGateways();
    expect(mockGet).toHaveBeenCalledWith('/finance/payment-gateways');
    expect(result[0].name).toBe('Stripe');
  });

  it('configurePaymentGateway calls POST with settings', async () => {
    mockPost.mockResolvedValue({ data: { id: 'gw1', name: 'Stripe' } });
    const result = await configurePaymentGateway('gw1', { api_key: 'sk_test' });
    expect(mockPost).toHaveBeenCalledWith('/finance/payment-gateways/gw1/configure', { api_key: 'sk_test' });
    expect(result.id).toBe('gw1');
  });

  it('togglePaymentGateway calls POST', async () => {
    mockPost.mockResolvedValue({});
    await togglePaymentGateway('gw1', false);
    expect(mockPost).toHaveBeenCalledWith('/finance/payment-gateways/gw1/toggle', { enabled: false });
  });

  it('fetchPaymentTransactions calls GET with optional params', async () => {
    mockGet.mockResolvedValue({ data: { data: [{ id: 'pt1', amount: '500.00' }], meta: { total: 1, hasMore: false, nextCursor: null, generation: 'a'.repeat(32) }, aggregates: [{ currency: 'KES', amount: '500.00', count: 1 }], settledAggregates: [{ currency: 'KES', amount: '500.00', count: 1 }] } });
    const result = await fetchPaymentTransactions({ status: 'completed' });
    expect(mockGet).toHaveBeenCalledWith('/finance/payment-transactions', { params: { status: 'completed', limit: 100, after: undefined } });
    expect(result.transactions[0].amount).toBe('500.00');
  });

  it('fetchPaymentTransactions uses default limit', async () => {
    mockGet.mockResolvedValue({ data: { data: [], meta: { total: 0, hasMore: false, nextCursor: null, generation: 'a'.repeat(32) }, aggregates: [], settledAggregates: [] } });
    await fetchPaymentTransactions();
    expect(mockGet).toHaveBeenCalledWith('/finance/payment-transactions', { params: { limit: 100, after: undefined } });
  });
});

describe('Financial API — Mobile Money', () => {
  beforeEach(() => vi.clearAllMocks());

  it('initiateMTNPayment calls POST with DTO-shaped body', async () => {
    mockPost.mockResolvedValue({ data: { success: true, status: 'pending' } });
    const result = await initiateMTNPayment('33333333-3333-3333-3333-333333333333', '+256700000', 5000, 'ref1');
    expect(mockPost).toHaveBeenCalledWith('/finance/payments/mtn/initiate', {
      invoiceId: '33333333-3333-3333-3333-333333333333',
      phone: '+256700000',
      // @IsExactMoney: the wire value is an exact decimal string.
      amount: '5000.00',
      reference: 'ref1',
    });
    expect(result.status).toBe('pending');
  });

  it('initiateAirtelPayment calls POST with DTO-shaped body', async () => {
    mockPost.mockResolvedValue({ data: { success: true, transaction_id: 'atx1', status: 'completed' } });
    const result = await initiateAirtelPayment('44444444-4444-4444-4444-444444444444', '+254700000', 3000, 'ref2');
    expect(mockPost).toHaveBeenCalledWith('/finance/payments/airtel/initiate', {
      invoiceId: '44444444-4444-4444-4444-444444444444',
      phone: '+254700000',
      // @IsExactMoney: the wire value is an exact decimal string.
      amount: '3000.00',
      reference: 'ref2',
    });
    expect(result.transaction_id).toBe('atx1');
  });
});

describe('Financial API — Households', () => {
  beforeEach(() => vi.clearAllMocks());

  it('fetchHouseholds calls GET', async () => {
    mockGet.mockResolvedValue({ data: { data: [{ id: 'h1', name: 'Smith Family' }], meta: { hasMore: false, nextCursor: null } } });
    const result = await fetchHouseholds();
    expect(mockGet).toHaveBeenCalledWith('/finance/households', { params: { limit: 100, after: undefined } });
    expect(result[0].name).toBe('Smith Family');
  });

  it('createHousehold calls POST', async () => {
    const input = { name: 'Jones Family', primary_contact_name: 'Mrs Jones' };
    mockPost.mockResolvedValue({ data: { id: 'h2', ...input } });
    const result = await createHousehold(input);
    expect(mockPost).toHaveBeenCalledWith('/finance/households', input);
    expect(result.id).toBe('h2');
  });

  it('updateHousehold calls PATCH', async () => {
    mockPatch.mockResolvedValue({ data: { id: 'h1', name: 'Smith-Jones' } });
    const result = await updateHousehold('h1', { name: 'Smith-Jones' });
    expect(mockPatch).toHaveBeenCalledWith('/finance/households/h1', { name: 'Smith-Jones' });
    expect(result.name).toBe('Smith-Jones');
  });

  it('linkStudentToHousehold calls POST', async () => {
    mockPost.mockResolvedValue({});
    await linkStudentToHousehold('h1', 's1');
    expect(mockPost).toHaveBeenCalledWith('/finance/households/h1/students', { studentId: 's1' });
  });
});
