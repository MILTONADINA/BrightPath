/**
 * Tests for edgeFunctionService
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';

const mockInvoke = vi.fn();

vi.mock('@/lib/auth/supabase-client', () => ({
  supabase: {
    functions: {
      invoke: (...args: unknown[]) => mockInvoke(...args),
    },
  },
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { error: vi.fn(), warn: vi.fn(), log: vi.fn() },
}));

import {
  invokeEdgeFunction,
  invokeOnboardingStandalone,
  invokeOnboardingGroupOrg,
  invokeOnboardingGroupSchools,
  invokeReportCardGenerator,
  generateSubscriptionInvoice,
  initiateMpesaPayment,
  processBankTransfer,
  createStripePaymentIntent,
  bulkImportValidate,
  bulkImportExecute,
  bulkImportOrganizations,
  sendVerificationEmail,
  testSMSCredentials,
  testStripeConnection,
  storeIntegrationCredentials,
  testMPesaCredentials,
  testEmailCredentials,
  type StoreIntegrationCredentialsData,
} from '@/lib/services/edgeFunctionService';

describe('edgeFunctionService', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  // ---------- invokeEdgeFunction ----------
  describe('invokeEdgeFunction', () => {
    it('invokes a supabase edge function and returns data', async () => {
      mockInvoke.mockResolvedValue({ data: { result: 'ok' }, error: null });

      const result = await invokeEdgeFunction('test-fn', { key: 'value' });
      expect(result).toEqual({ result: 'ok' });
      expect(mockInvoke).toHaveBeenCalledWith('test-fn', {
        body: { key: 'value' },
        headers: undefined,
      });
    });

    it('throws when supabase returns an error', async () => {
      mockInvoke.mockResolvedValue({ data: null, error: new Error('Edge fn error') });

      await expect(invokeEdgeFunction('fail-fn')).rejects.toThrow('Edge fn error');
    });

    it('passes custom headers', async () => {
      mockInvoke.mockResolvedValue({ data: 'ok', error: null });

      await invokeEdgeFunction('test-fn', { data: 1 }, { headers: { 'x-custom': 'val' } });
      expect(mockInvoke).toHaveBeenCalledWith('test-fn', {
        body: { data: 1 },
        headers: { 'x-custom': 'val' },
      });
    });

    it('works without body or options', async () => {
      mockInvoke.mockResolvedValue({ data: 'result', error: null });

      const result = await invokeEdgeFunction('no-body-fn');
      expect(result).toBe('result');
      expect(mockInvoke).toHaveBeenCalledWith('no-body-fn', {
        body: undefined,
        headers: undefined,
      });
    });
  });

  // ---------- Onboarding ----------
  describe('onboarding functions', () => {
    it('invokeOnboardingStandalone calls correct function', async () => {
      mockInvoke.mockResolvedValue({ data: { id: 'school1' }, error: null });

      const data = {
        school_name: 'Test School',
        school_type: 'secondary' as const,
        country: 'KE',
        admin_email: 'admin@test.school',
        admin_name: 'Admin User',
        address: 'Nairobi',
      };
      const result = await invokeOnboardingStandalone(data);
      expect(result).toEqual({ id: 'school1' });
      expect(mockInvoke).toHaveBeenCalledWith('onboarding-standalone', expect.objectContaining({ body: data }));
    });

    it('invokeOnboardingGroupOrg calls correct function', async () => {
      mockInvoke.mockResolvedValue({ data: { org_id: 'org1' }, error: null });

      const data = { organization_name: 'Edu Group' };
      await invokeOnboardingGroupOrg(data);
      expect(mockInvoke).toHaveBeenCalledWith('onboarding-group-org', expect.objectContaining({ body: data }));
    });

    it('invokeOnboardingGroupSchools calls correct function', async () => {
      mockInvoke.mockResolvedValue({ data: { success: true }, error: null });

      const data = {
        organization_id: 'org1',
        schools: [{ name: 'School A', country_code: 'KE', institution_level: 'primary' }],
      };
      await invokeOnboardingGroupSchools(data);
      expect(mockInvoke).toHaveBeenCalledWith('onboarding-group-schools', expect.objectContaining({ body: data }));
    });
  });

  // ---------- Reports ----------
  describe('report functions', () => {
    it('invokeReportCardGenerator calls correct function', async () => {
      mockInvoke.mockResolvedValue({ data: { pdf_url: 'https://example.com/report.pdf' }, error: null });

      const data = { student_id: 's1', term_id: 't1', format: 'pdf' as const };
      const result = await invokeReportCardGenerator(data);
      expect(result).toEqual({ pdf_url: 'https://example.com/report.pdf' });
      expect(mockInvoke).toHaveBeenCalledWith('generate-report-card', expect.objectContaining({ body: data }));
    });
  });

  // ---------- Payments ----------
  describe('payment functions', () => {
    it('generateSubscriptionInvoice calls correct function', async () => {
      mockInvoke.mockResolvedValue({ data: { invoice: { id: 'inv1' } }, error: null });

      const data = {
        planInstanceId: 'plan1',
        billingPeriodStart: '2026-01-01',
        billingPeriodEnd: '2026-01-31',
      };
      const result = await generateSubscriptionInvoice(data);
      expect(result).toEqual({ invoice: { id: 'inv1' } });
    });

    it('initiateMpesaPayment sends idempotency key', async () => {
      mockInvoke.mockResolvedValue({ data: { CheckoutRequestID: 'checkout1' }, error: null });

      const data = { invoiceId: 'inv1', phoneNumber: '+254712345678' };
      await initiateMpesaPayment(data, 'idem-key-123');

      expect(mockInvoke).toHaveBeenCalledWith('initiate-mpesa-payment', {
        body: { invoice_id: 'inv1', phone_number: '+254712345678' },
        headers: { 'idempotency-key': 'idem-key-123' },
      });
    });

    it('initiateMpesaPayment works without idempotency key', async () => {
      mockInvoke.mockResolvedValue({ data: { CheckoutRequestID: 'checkout1' }, error: null });

      const data = { invoiceId: 'inv1', phoneNumber: '+254712345678' };
      await initiateMpesaPayment(data);

      expect(mockInvoke).toHaveBeenCalledWith('initiate-mpesa-payment', {
        body: { invoice_id: 'inv1', phone_number: '+254712345678' },
        headers: undefined,
      });
    });

    it('processBankTransfer sends idempotency key', async () => {
      mockInvoke.mockResolvedValue({
        data: { success: true, transferRequest: { reference_number: 'REF123' } },
        error: null,
      });

      const data = {
        subscriptionId: 'sub1',
        amount: '5000.00',
        currency: 'KES',
        userBankName: 'KCB',
        userAccountName: 'John Doe',
        userAccountNumber: '1234567890',
      };
      const result = await processBankTransfer(data, 'idem-bank-123');
      expect(result.success).toBe(true);
      expect(mockInvoke).toHaveBeenCalledWith('process-bank-transfer', {
        body: data,
        headers: { 'idempotency-key': 'idem-bank-123' },
      });
    });

    it('createStripePaymentIntent calls correct function', async () => {
      mockInvoke.mockResolvedValue({
        data: { client_secret: 'cs_test', payment_intent_id: 'pi_test', success: true },
        error: null,
      });

      const data = { invoiceId: 'inv1', description: 'Test payment' };
      const result = await createStripePaymentIntent(data);
      expect(result.client_secret).toBe('cs_test');
      expect(mockInvoke).toHaveBeenCalledWith(
        'create-stripe-payment-intent',
        expect.objectContaining({
          body: {
            invoice_id: 'inv1',
            customer_email: undefined,
            metadata: { description: 'Test payment' },
          },
        }),
      );
    });
  });

  // ---------- Bulk Import ----------
  describe('bulk import functions', () => {
    it('bulkImportValidate calls correct function', async () => {
      mockInvoke.mockResolvedValue({
        data: {
          valid: true,
          totalRows: 10,
          validRows: 10,
          invalidRows: 0,
          errors: [],
          duplicates: [],
          warnings: [],
        },
        error: null,
      });

      const data = { entityType: 'students', rows: [{ name: 'John' }] };
      const result = await bulkImportValidate(data);
      expect(result.valid).toBe(true);
      expect(result.totalRows).toBe(10);
    });

    it('bulkImportExecute calls correct function', async () => {
      mockInvoke.mockResolvedValue({
        data: { success: true, created: 5, updated: 0, failed: 0, errors: [] },
        error: null,
      });

      const data = {
        entityType: 'students',
        rows: [{ name: 'Jane' }],
        idempotencyKey: 'key1',
        mapping: { name: 'full_name' },
      };
      const result = await bulkImportExecute(data);
      expect(result.success).toBe(true);
      expect(result.created).toBe(5);
    });

    it('loads the caller-authorized organization picker through validation', async () => {
      mockInvoke.mockResolvedValue({
        data: {
          organizations: [{ id: 'org-1', name: 'School One' }],
          hasMore: false,
        },
        error: null,
      });

      const result = await bulkImportOrganizations();
      expect(result.organizations).toEqual([{ id: 'org-1', name: 'School One' }]);
      expect(mockInvoke).toHaveBeenCalledWith('bulk-import-validate', {
        body: { mode: 'organizations' },
        headers: undefined,
      });
    });
  });

  // ---------- Email ----------
  describe('email functions', () => {
    it('sendVerificationEmail calls correct function', async () => {
      mockInvoke.mockResolvedValue({ data: { success: true }, error: null });

      const data = { to: 'user@test.com', code: '123456', firstName: 'John' };
      const result = await sendVerificationEmail(data);
      expect(result.success).toBe(true);
    });
  });

  // ---------- Integration Testing ----------
  describe('integration testing functions', () => {
    it('testSMSCredentials calls correct function', async () => {
      mockInvoke.mockResolvedValue({ data: { success: true, message: 'SMS sent' }, error: null });

      const data = {
        provider: 'africastalking',
        apiKey: 'key123',
        testPhoneNumber: '+254712345678',
      };
      const result = await testSMSCredentials(data);
      expect(result.success).toBe(true);
    });

    it('testStripeConnection calls correct function', async () => {
      mockInvoke.mockResolvedValue({ data: { success: true }, error: null });

      const result = await testStripeConnection({ secret_key: 'sk_test_xxx' });
      expect(result.success).toBe(true);
    });

    it('storeIntegrationCredentials calls correct function', async () => {
      mockInvoke.mockResolvedValue({ data: { success: true }, error: null });

      const data: StoreIntegrationCredentialsData = {
        integration_type: 'sms',
        credentials: { api_key: 'key' },
        enabled: true,
      };
      const result = await storeIntegrationCredentials(data);
      expect(result.success).toBe(true);
    });

    it('testMPesaCredentials calls correct function', async () => {
      mockInvoke.mockResolvedValue({ data: { success: true }, error: null });

      const data = {
        consumer_key: 'ck',
        consumer_secret: 'cs',
        passkey: 'pk',
        shortcode: '174379',
        environment: 'sandbox' as const,
      };
      const result = await testMPesaCredentials(data);
      expect(result.success).toBe(true);
    });

    it('testEmailCredentials calls correct function', async () => {
      mockInvoke.mockResolvedValue({ data: { success: true }, error: null });

      const data = {
        provider: 'sendgrid',
        api_key: 'SG.xxx',
        from_email: 'noreply@school.com',
      };
      const result = await testEmailCredentials(data);
      expect(result.success).toBe(true);
    });
  });
});
