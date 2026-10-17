/**
 * Tests for integrations API service
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';

const mockGet = vi.fn();
const mockPost = vi.fn();
const mockPatch = vi.fn();

vi.mock('@/lib/api/backendApi', () => ({
  backendApi: {
    get: (...args: unknown[]) => mockGet(...args),
    post: (...args: unknown[]) => mockPost(...args),
    patch: (...args: unknown[]) => mockPatch(...args),
  },
}));

// Mock global fetch for Google APIs
const mockFetch = vi.fn();
vi.stubGlobal('fetch', mockFetch);

import {
  fetchMpesaSettings,
  saveMpesaSettings,
  testMpesaConnection,
  fetchBankAccountSettings,
  saveBankAccountSettings,
  fetchCountryIntegrationConfig,
  fetchGoogleClassroomIntegration,
  syncClassroomCourses,
  fetchGoogleCourses,
  fetchGoogleGrades,
} from '@/lib/api/integrations';
import {
  EMAIL_INTEGRATION_AVAILABLE,
  SSO_INTEGRATION_AVAILABLE,
  upsertEmailSettings,
  testEmailConnection,
  upsertSsoSettings,
} from '@/lib/api/settings/integrations';

describe('Integrations API', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  // ===== M-Pesa Settings =====
  describe('M-Pesa Settings', () => {
    it('fetchMpesaSettings consumes the backend safe-view shape (R11-10)', async () => {
      // Backend safeMpesaView strips consumer_secret/passkey and adds is_configured.
      const safeView = {
        id: '1',
        shortcode: '174379',
        consumer_key: 'pub-key',
        environment: 'sandbox',
        is_configured: true,
      };
      mockGet.mockResolvedValue({ data: safeView });

      const result = await fetchMpesaSettings();
      expect(mockGet).toHaveBeenCalledWith('/settings/integrations/mpesa');
      expect(result).toEqual(safeView);
      // Secrets must never come back from the read endpoint.
      expect(result).not.toHaveProperty('consumer_secret');
      expect(result).not.toHaveProperty('passkey');
      expect(result?.is_configured).toBe(true);
    });

    it('fetchMpesaSettings returns null when not configured', async () => {
      mockGet.mockResolvedValue({ data: null });
      const result = await fetchMpesaSettings();
      expect(result).toBeNull();
    });

    it('saveMpesaSettings creates new settings', async () => {
      mockPost.mockResolvedValue({ data: {} });

      await saveMpesaSettings('tenant-1', {
        shortcode: '174379',
        consumer_key: 'key',
        consumer_secret: 'secret',
        passkey: 'passkey',
        is_sandbox: true,
        is_enabled: true,
      });

      expect(mockPost).toHaveBeenCalledWith('/settings/integrations/mpesa', {
        shortcode: '174379',
        consumer_key: 'key',
        consumer_secret: 'secret',
        passkey: 'passkey',
        environment: 'sandbox',
        is_enabled: true,
      });
    });

    it('saveMpesaSettings upserts via POST even when an existing id is supplied', async () => {
      mockPost.mockResolvedValue({ data: {} });

      // Backend exposes a single upsert route (POST /settings/integrations/mpesa)
      // keyed by tenant; there is no per-id PATCH route, so existingId is ignored.
      await saveMpesaSettings(
        'tenant-1',
        {
          shortcode: '174379',
          consumer_key: 'key',
          consumer_secret: 'secret',
          passkey: 'passkey',
          is_sandbox: false,
          is_enabled: true,
        },
        'existing-id'
      );

      expect(mockPatch).not.toHaveBeenCalled();
      expect(mockPost).toHaveBeenCalledWith('/settings/integrations/mpesa', {
        shortcode: '174379',
        consumer_key: 'key',
        consumer_secret: 'secret',
        passkey: 'passkey',
        environment: 'production',
        is_enabled: true,
      });
    });

    it('saveMpesaSettings omits blank secrets (preserve-on-empty)', async () => {
      mockPost.mockResolvedValue({ data: {} });

      // An already-configured integration: user edits the shortcode but leaves the
      // secret inputs blank. Blank secrets must NOT be sent (they would wipe the
      // stored credentials server-side); non-secret fields are still saved.
      await saveMpesaSettings('tenant-1', {
        shortcode: '174379',
        consumer_key: 'key',
        consumer_secret: '',
        passkey: '   ',
        is_sandbox: true,
        is_enabled: true,
      });

      expect(mockPost).toHaveBeenCalledWith('/settings/integrations/mpesa', {
        shortcode: '174379',
        consumer_key: 'key',
        environment: 'sandbox',
        is_enabled: true,
      });
      const payload = mockPost.mock.calls[0][1] as Record<string, unknown>;
      expect(payload).not.toHaveProperty('consumer_secret');
      expect(payload).not.toHaveProperty('passkey');
      expect(payload.is_enabled).toBe(true);
    });

    it('saveMpesaSettings trims whitespace from fields', async () => {
      mockPost.mockResolvedValue({ data: {} });

      await saveMpesaSettings('tenant-1', {
        shortcode: '  174379  ',
        consumer_key: '  key  ',
        consumer_secret: '  secret  ',
        passkey: '  passkey  ',
        is_sandbox: true,
        is_enabled: true,
      });

      const call = mockPost.mock.calls[0];
      expect(call[1].shortcode).toBe('174379');
      expect(call[1].consumer_key).toBe('key');
      expect(call[1].consumer_secret).toBe('secret');
      expect(call[1].passkey).toBe('passkey');
    });

    it('testMpesaConnection returns success', async () => {
      const testResult = { success: true };
      mockPost.mockResolvedValue({ data: testResult });

      const result = await testMpesaConnection({
        shortcode: '174379',
        consumer_key: 'key',
        consumer_secret: 'secret',
        is_sandbox: true,
      });

      // Backend tests the stored gateway config (no ad-hoc params in the body).
      expect(mockPost).toHaveBeenCalledWith('/finance/settings/mpesa/test');
      expect(result.success).toBe(true);
    });

    it('testMpesaConnection returns failure with error', async () => {
      // Backend returns the failure reason in `message`; the service maps it to `error`.
      const testResult = { success: false, message: 'Invalid credentials' };
      mockPost.mockResolvedValue({ data: testResult });

      const result = await testMpesaConnection({
        shortcode: '174379',
        consumer_key: 'bad-key',
        consumer_secret: 'bad-secret',
        is_sandbox: true,
      });

      expect(result.success).toBe(false);
      expect(result.error).toBe('Invalid credentials');
    });
  });

  // ===== Bank Account Settings =====
  describe('Bank Account Settings', () => {
    it('fetchBankAccountSettings reads the real finance list route (no 404 /integrations path)', async () => {
      // R30-03: the read previously hit GET /integrations/bank-accounts/default,
      // which the backend never registers (404), so saved details never
      // repopulated the onboarding form. The canonical route is the finance
      // list — the same module the write (POST /finance/bank-accounts) targets.
      const rows = [
        {
          id: 'acc-1',
          tenant_id: 't-1',
          account_name: 'BrightPath School',
          account_number: '123456789',
          bank_name: 'KCB',
          bank_code: 'Westlands',
          swift_code: 'KCBLKENX',
          currency: 'USD',
          is_primary: true,
        },
      ];
      mockGet.mockResolvedValue({ data: rows });

      const result = await fetchBankAccountSettings();
      expect(mockGet).toHaveBeenCalledWith('/finance/bank-accounts');
      // Must NOT call the dead 404 route.
      expect(mockGet).not.toHaveBeenCalledWith('/integrations/bank-accounts/default');
      expect(result).toMatchObject({
        id: 'acc-1',
        bank_name: 'KCB',
        account_name: 'BrightPath School',
        account_number: '123456789',
        swift_code: 'KCBLKENX',
        branch_name: 'Westlands',
        currency: 'USD',
        is_default: true,
      });
    });

    it('fetchBankAccountSettings picks the primary account when several exist', async () => {
      const rows = [
        {
          id: 'a',
          account_name: 'Secondary',
          account_number: '111',
          bank_name: 'Equity',
          is_primary: false,
        },
        {
          id: 'b',
          account_name: 'Primary',
          account_number: '222',
          bank_name: 'KCB',
          is_primary: true,
        },
      ];
      mockGet.mockResolvedValue({ data: rows });

      const result = await fetchBankAccountSettings();
      expect(result?.id).toBe('b');
      expect(result?.account_name).toBe('Primary');
    });

    it('fetchBankAccountSettings falls back to the first account when none is flagged primary', async () => {
      const rows = [
        { id: 'a', account_name: 'First', account_number: '111', bank_name: 'Equity' },
        { id: 'b', account_name: 'Second', account_number: '222', bank_name: 'KCB' },
      ];
      mockGet.mockResolvedValue({ data: rows });

      const result = await fetchBankAccountSettings();
      expect(result?.id).toBe('a');
    });

    it('fetchBankAccountSettings returns null when no accounts are configured', async () => {
      mockGet.mockResolvedValue({ data: [] });
      const result = await fetchBankAccountSettings();
      expect(result).toBeNull();
    });

    it('fetchBankAccountSettings returns null when the backend returns null', async () => {
      mockGet.mockResolvedValue({ data: null });
      const result = await fetchBankAccountSettings();
      expect(result).toBeNull();
    });

    it('saveBankAccountSettings posts only CreateBankAccountDto-whitelisted fields', async () => {
      mockPost.mockResolvedValue({ data: {} });

      await saveBankAccountSettings({
        tenant_id: 't-1',
        bank_name: 'KCB',
        account_name: 'BrightPath School',
        account_number: '123456789',
        branch_name: 'Westlands',
        swift_code: 'KCBLKENX',
        payment_instructions: 'Pay early',
        currency: 'KES',
        country_code: 'KE',
        is_active: true,
        is_default: true,
      });

      // Canonical write route is POST /finance/bank-accounts. branch_name maps to
      // the DTO's bank_code; tenant_id (JWT-derived) and non-DTO keys are dropped.
      expect(mockPost).toHaveBeenCalledWith('/finance/bank-accounts', {
        account_name: 'BrightPath School',
        account_number: '123456789',
        bank_name: 'KCB',
        is_primary: true,
        bank_code: 'Westlands',
        swift_code: 'KCBLKENX',
        currency: 'KES',
      });
      const payload = mockPost.mock.calls[0][1] as Record<string, unknown>;
      expect(payload).not.toHaveProperty('tenant_id');
      expect(payload).not.toHaveProperty('branch_name');
      expect(payload).not.toHaveProperty('payment_instructions');
      expect(payload).not.toHaveProperty('country_code');
      expect(payload).not.toHaveProperty('is_active');
      expect(payload).not.toHaveProperty('is_default');
      // PRESERVATION (F0228): a FIRST-TIME save has no id, so it must still be
      // a create — never a PATCH to an undefined path.
      expect(mockPatch).not.toHaveBeenCalled();
    });

    // REGRESSION (F0228). Pre-fix this path was `backendApi.post(...)` with no
    // id, which inserted a SECOND row flagged primary while the stale account
    // stayed active and payer-facing.
    it('saveBankAccountSettings UPDATES the existing account in place instead of inserting a second primary', async () => {
      mockPatch.mockResolvedValue({ data: {} });

      await saveBankAccountSettings({
        id: 'acc-existing-1',
        tenant_id: 't-1',
        bank_name: 'Equity Bank',
        account_name: 'BrightPath School',
        account_number: '999888777',
        branch_name: 'Kilimani',
        swift_code: 'EQBLKENA',
        currency: 'KES',
        country_code: 'KE',
        is_active: true,
        is_default: true,
      });

      expect(mockPatch).toHaveBeenCalledTimes(1);
      expect(mockPatch).toHaveBeenCalledWith('/finance/bank-accounts/acc-existing-1', {
        account_name: 'BrightPath School',
        account_number: '999888777',
        bank_name: 'Equity Bank',
        is_primary: true,
        bank_code: 'Kilimani',
        swift_code: 'EQBLKENA',
        currency: 'KES',
      });
      // The create route must NOT be hit — that is the duplicate-primary defect.
      expect(mockPost).not.toHaveBeenCalled();
    });

    // REGRESSION (F0228). The payer-facing dialog reads
    // GET /finance/bank-transfer/accounts, ordered `is_primary DESC,
    // created_at ASC` → it shows the OLDEST primary. The admin list route is
    // ordered created_at DESC, so the pre-fix `accounts.find(a => a.is_primary)`
    // returned the NEWEST primary: the administrator edited a different row from
    // the one parents were told to pay into.
    it('fetchBankAccountSettings resolves the same row the payer dialog shows when duplicate primaries exist', async () => {
      const rows = [
        {
          id: 'acc-newer-primary',
          account_name: 'Newer Primary',
          account_number: '222',
          bank_name: 'Equity',
          is_primary: true,
          created_at: '2026-05-01T00:00:00.000Z',
        },
        {
          id: 'acc-older-primary',
          account_name: 'Older Primary (payer-facing)',
          account_number: '111',
          bank_name: 'KCB',
          is_primary: true,
          created_at: '2026-01-01T00:00:00.000Z',
        },
      ];
      mockGet.mockResolvedValue({ data: rows });

      const result = await fetchBankAccountSettings();
      expect(result).not.toBeNull();
      expect(result?.id).toBe('acc-older-primary');
      expect(result?.account_name).toBe('Older Primary (payer-facing)');
    });

    // PRESERVATION: a non-primary row never outranks a primary one, however old.
    it('fetchBankAccountSettings still prefers a primary account over an older non-primary one', async () => {
      const rows = [
        {
          id: 'acc-old-secondary',
          account_name: 'Old Secondary',
          account_number: '111',
          bank_name: 'Equity',
          is_primary: false,
          created_at: '2020-01-01T00:00:00.000Z',
        },
        {
          id: 'acc-primary',
          account_name: 'The Primary',
          account_number: '222',
          bank_name: 'KCB',
          is_primary: true,
          created_at: '2026-06-01T00:00:00.000Z',
        },
      ];
      mockGet.mockResolvedValue({ data: rows });

      const result = await fetchBankAccountSettings();
      expect(result?.id).toBe('acc-primary');
      expect(result?.account_name).toBe('The Primary');
    });
  });

  // ===== Country Config =====
  describe('Country Integration Config', () => {
    it('fetchCountryIntegrationConfig returns config', async () => {
      const config = { id: '1', name: 'Kenya', payment_gateways: [] };
      mockGet.mockResolvedValue({ data: config });

      const result = await fetchCountryIntegrationConfig('tenant-1');
      expect(mockGet).toHaveBeenCalledWith('/integrations/country-config/tenant-1');
      expect(result).toEqual(config);
    });

    it('returns null for unknown tenant', async () => {
      mockGet.mockResolvedValue({ data: null });
      const result = await fetchCountryIntegrationConfig('unknown');
      expect(result).toBeNull();
    });
  });

  // ===== Google Classroom =====
  describe('Google Classroom Integration', () => {
    it('fetchGoogleClassroomIntegration returns integration', async () => {
      const integration = { id: '1', provider: 'google_classroom' };
      mockGet.mockResolvedValue({ data: integration });

      const result = await fetchGoogleClassroomIntegration();
      expect(mockGet).toHaveBeenCalledWith('/integrations/provider/google_classroom');
      expect(result).toEqual(integration);
    });

    it('syncClassroomCourses posts courses', async () => {
      mockPost.mockResolvedValue({ data: {} });
      const courses = [
        { id: 'c1', name: 'Math 101', section: 'A', courseState: 'ACTIVE', enrollmentCode: 'XYZ' },
      ];

      await syncClassroomCourses(courses, 'tenant-1');
      expect(mockPost).toHaveBeenCalledWith('/integrations/google-classroom/sync', { courses });
    });

    it('fetchGoogleCourses fetches from Google API', async () => {
      mockFetch.mockResolvedValue({
        ok: true,
        json: () => Promise.resolve({ courses: [{ id: 'c1', name: 'Math' }] }),
      });

      const result = await fetchGoogleCourses('access-token');
      expect(result).toEqual([{ id: 'c1', name: 'Math' }]);
      expect(mockFetch).toHaveBeenCalledWith(
        'https://classroom.googleapis.com/v1/courses',
        expect.objectContaining({
          headers: { Authorization: 'Bearer access-token' },
        })
      );
    });

    it('fetchGoogleCourses returns empty array when no courses', async () => {
      mockFetch.mockResolvedValue({
        ok: true,
        json: () => Promise.resolve({}),
      });

      const result = await fetchGoogleCourses('token');
      expect(result).toEqual([]);
    });

    it('fetchGoogleCourses throws on API error', async () => {
      mockFetch.mockResolvedValue({ ok: false, status: 401 });
      await expect(fetchGoogleCourses('bad-token')).rejects.toThrow('Failed to fetch courses');
    });

    it('fetchGoogleGrades fetches assignments from Google API', async () => {
      mockFetch.mockResolvedValue({
        ok: true,
        json: () => Promise.resolve({ courseWork: [{ id: 'cw1', title: 'HW1' }] }),
      });

      const result = await fetchGoogleGrades('token');
      expect(result).toEqual([{ id: 'cw1', title: 'HW1' }]);
    });

    it('fetchGoogleGrades returns empty array when no courseWork', async () => {
      mockFetch.mockResolvedValue({
        ok: true,
        json: () => Promise.resolve({}),
      });

      const result = await fetchGoogleGrades('token');
      expect(result).toEqual([]);
    });

    it('fetchGoogleGrades throws on API error', async () => {
      mockFetch.mockResolvedValue({ ok: false, status: 403 });
      await expect(fetchGoogleGrades('bad-token')).rejects.toThrow('Failed to fetch assignments');
    });
  });

  // ===== Email & SSO (R48-04: no backend routes -> honest-degrade) =====
  describe('Email & SSO honest-degrade (R48-04)', () => {
    it('exposes both integrations as unavailable (no backend routes built)', () => {
      expect(EMAIL_INTEGRATION_AVAILABLE).toBe(false);
      expect(SSO_INTEGRATION_AVAILABLE).toBe(false);
    });

    it('upsertEmailSettings fails closed without firing a dead 404 POST', async () => {
      await expect(upsertEmailSettings({})).rejects.toThrow(/not available/i);
      expect(mockPost).not.toHaveBeenCalled();
    });

    it('testEmailConnection fails closed without firing a dead 404 POST', async () => {
      await expect(testEmailConnection({})).rejects.toThrow(/not available/i);
      expect(mockPost).not.toHaveBeenCalled();
    });

    it('upsertSsoSettings fails closed without firing a dead 404 POST', async () => {
      await expect(
        upsertSsoSettings({ tenant_id: 't1', provider_type: 'oauth', is_enabled: true })
      ).rejects.toThrow(/not available/i);
      expect(mockPost).not.toHaveBeenCalled();
    });
  });

  // ===== Error Handling =====
  describe('Error handling', () => {
    it('propagates backend API errors', async () => {
      mockGet.mockRejectedValue(new Error('Unauthorized'));
      await expect(fetchMpesaSettings()).rejects.toThrow('Unauthorized');
    });

    it('propagates post errors', async () => {
      mockPost.mockRejectedValue(new Error('Server error'));
      await expect(
        saveBankAccountSettings({
          bank_name: 'Test',
          account_name: 'Test',
          account_number: '123',
          currency: 'KES',
          country_code: 'KE',
          is_active: true,
          is_default: true,
        })
      ).rejects.toThrow('Server error');
    });
  });
});
