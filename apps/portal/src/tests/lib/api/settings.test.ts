/**
 * Tests for settings.ts API service layer
 *
 * Mocks backendApi and tests each exported function.
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('@/lib/api/backendApi', () => ({
  backendApi: {
    get: vi.fn(),
    post: vi.fn(),
    put: vi.fn(),
    patch: vi.fn(),
    delete: vi.fn(),
  },
}));

import { backendApi } from '@/lib/api/backendApi';
import {
  fetchAISettings,
  upsertAISettings,
  fetchAdmissionNumberSettings,
  upsertAdmissionNumberSettings,
  getNextAdmissionNumber,
  fetchSecurityEvents,
  fetchAuditLogs,
  fetchAcademicYears,
  fetchAllTenants,
  getActiveSessions,
  revokeSession,
  fetchSmsSettings,
  upsertSmsSettings,
  fetchMpesaSettings,
  upsertMpesaSettings,
  fetchWhatsappSettings,
  upsertWhatsappSettings,
  fetchCountries,
  upsertSystemSetting,
  updateSchool,
  updateUserProfile,
  fetchActivities,
  fetchActivePlanInstance,
  fetchSsoSettings,
  upsertSsoSettings,
  fetchEmailSettings,
  upsertEmailSettings,
  testEmailConnection,
  fetchWhatsappDialogSettings,
  upsertWhatsappDialogSettings,
  testWhatsappConnection,
  fetchSmsDialogSettings,
  upsertSmsDialogSettings,
  testSmsConnection,
  fetchPaymentGateway,
  upsertPaymentGateway,
  fetchAISettingsDetailed,
  upsertAISettingsDetailed,
  updateAISettingsDetailed,
  fetchAdmissionNumberFormat,
  upsertAdmissionNumberFormat,
  fetchTwoFactorStatus,
  enableTwoFactor,
  disableTwoFactor,
  fetchTenantCountryPreset,
  fetchRoleDescriptions,
  fetchCountryPresetById,
  fetchSignupIntentByToken,
  sendResumeSignupEmail,
  fetchIncompleteOnboardingState,
  fetchTeachersList,
  fetchOrgSchoolsWithCounts,
  importCourseUnits,
} from '@/lib/api/settings';

const mockGet = vi.mocked(backendApi.get);
const mockPost = vi.mocked(backendApi.post);
const mockPatch = vi.mocked(backendApi.patch);

describe('Settings API', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  // ============================================================================
  // AI SETTINGS
  // ============================================================================

  describe('fetchAISettings', () => {
    it('should get AI settings', async () => {
      mockGet.mockResolvedValue({ data: { id: 'ai1', ai_enabled: true } });
      const res = await fetchAISettings();
      expect(mockGet).toHaveBeenCalledWith('/settings/ai');
      expect(res?.ai_enabled).toBe(true);
    });
  });

  describe('upsertAISettings', () => {
    it('should post AI settings', async () => {
      mockPost.mockResolvedValue({ data: { id: 'ai1' } });
      const res = await upsertAISettings({ ai_enabled: false });
      expect(mockPost).toHaveBeenCalledWith('/settings/ai', { ai_enabled: false });
      expect(res.id).toBe('ai1');
    });
  });


  // ============================================================================
  // ADMISSION NUMBERS
  // ============================================================================

  describe('fetchAdmissionNumberSettings', () => {
    it('should get admission number settings', async () => {
      mockGet.mockResolvedValue({ data: { id: 'an1', start_number: 1 } });
      const res = await fetchAdmissionNumberSettings();
      expect(mockGet).toHaveBeenCalledWith('/settings/admission-numbers');
      expect(res?.start_number).toBe(1);
    });
  });

  describe('upsertAdmissionNumberSettings', () => {
    it('should post settings', async () => {
      mockPost.mockResolvedValue({ data: { id: 'an1' } });
      const res = await upsertAdmissionNumberSettings({ prefix: 'STU' });
      expect(mockPost).toHaveBeenCalledWith('/settings/admission-numbers', { prefix: 'STU' });
      expect(res.id).toBe('an1');
    });
  });

  describe('getNextAdmissionNumber', () => {
    it('should get next number', async () => {
      mockGet.mockResolvedValue({ data: 'STU-0042' });
      const res = await getNextAdmissionNumber();
      expect(mockGet).toHaveBeenCalledWith('/settings/admission-numbers/next');
      expect(res).toBe('STU-0042');
    });
  });

  // ============================================================================
  // AUDIT LOGS
  // ============================================================================

  describe('fetchSecurityEvents', () => {
    it('should get security events with limit', async () => {
      mockGet.mockResolvedValue({ data: [{ id: 'se1' }] });
      const res = await fetchSecurityEvents(50);
      expect(mockGet).toHaveBeenCalledWith('/settings/security-logs', { params: { limit: 50 } });
      expect(res).toEqual([{ id: 'se1' }]);
    });
  });

  describe('fetchAuditLogs', () => {
    it('should get audit logs', async () => {
      mockGet.mockResolvedValue({ data: [{ id: 'al1' }] });
      const res = await fetchAuditLogs(25);
      expect(mockGet).toHaveBeenCalledWith('/settings/audit-logs', { params: { limit: 25 } });
      expect(res).toEqual([{ id: 'al1' }]);
    });
  });

  // ============================================================================
  // ACADEMIC YEARS & TENANTS
  // ============================================================================

  describe('fetchAcademicYears', () => {
    it('should get academic years', async () => {
      mockGet.mockResolvedValue({ data: [{ id: 'ay1' }] });
      const res = await fetchAcademicYears();
      expect(mockGet).toHaveBeenCalledWith('/settings/academic-years');
      expect(res).toEqual([{ id: 'ay1' }]);
    });
  });

  describe('fetchAllTenants', () => {
    it('should get all tenants', async () => {
      mockGet.mockResolvedValue({ data: [{ id: 't1' }] });
      const res = await fetchAllTenants();
      expect(mockGet).toHaveBeenCalledWith('/settings/tenants');
      expect(res).toEqual([{ id: 't1' }]);
    });
  });

  // ============================================================================
  // SESSION MANAGEMENT (placeholder)
  // ============================================================================

  describe('getActiveSessions', () => {
    it('should return empty array', async () => {
      const res = await getActiveSessions();
      expect(res).toEqual([]);
    });
  });

  describe('revokeSession', () => {
    it('should be callable without error', async () => {
      await expect(revokeSession('session1')).resolves.toBeUndefined();
    });
  });

  // ============================================================================
  // INTEGRATION SETTINGS
  // ============================================================================

  describe('fetchSmsSettings', () => {
    it('should get SMS settings as the backend safe-view (R11-10)', async () => {
      // safeApiKeyView: api_key_encrypted stripped, is_configured added.
      mockGet.mockResolvedValue({
        data: { id: 'sms1', provider: 'africastalking', sender_id: 'MYSCHOOL', is_configured: true },
      });
      const res = await fetchSmsSettings();
      expect(mockGet).toHaveBeenCalledWith('/settings/integrations/sms');
      expect(res?.provider).toBe('africastalking');
      expect(res?.is_configured).toBe(true);
      expect(res).not.toHaveProperty('api_key_encrypted');
    });
  });

  describe('upsertSmsSettings', () => {
    it('should post SMS settings', async () => {
      mockPost.mockResolvedValue({ data: { id: 'sms1' } });
      const res = await upsertSmsSettings({ provider: 'twilio' });
      expect(mockPost).toHaveBeenCalledWith('/settings/integrations/sms', { provider: 'twilio' });
      expect(res.id).toBe('sms1');
    });
  });

  describe('fetchMpesaSettings', () => {
    it('DEC-SETTINGS reads the canonical finance view and adapts it', async () => {
      mockGet.mockResolvedValue({
        data: { business_shortcode: '174379', is_sandbox: true, is_configured: true, is_enabled: true },
      });
      const res = await fetchMpesaSettings();
      expect(mockGet).toHaveBeenCalledWith('/finance/settings/mpesa');
      expect(res).toEqual({
        id: 'mpesa',
        shortcode: '174379',
        environment: 'sandbox',
        is_configured: true,
      });
      expect(res).not.toHaveProperty('consumer_secret');
      expect(res).not.toHaveProperty('passkey');
    });
  });

  describe('upsertMpesaSettings', () => {
    it('DEC-SETTINGS saves through the canonical finance writer and keeps enablement', async () => {
      mockGet.mockResolvedValue({ data: { is_enabled: true, is_configured: true } });
      mockPost.mockResolvedValue({ data: { success: true } });
      await upsertMpesaSettings({ consumer_key: 'key', consumer_secret: 'secret', shortcode: '174379', environment: 'production' });
      expect(mockPost).toHaveBeenCalledWith('/finance/settings/mpesa', {
        consumer_key: 'key',
        consumer_secret: 'secret',
        business_shortcode: '174379',
        is_sandbox: false,
        is_enabled: true,
      });
      expect(mockPost).not.toHaveBeenCalledWith('/settings/integrations/mpesa', expect.anything());
    });
  });

  describe('fetchWhatsappSettings', () => {
    it('should get WhatsApp settings as the backend safe-view (R11-10)', async () => {
      // safeApiKeyView: api_key_encrypted stripped, is_configured added.
      mockGet.mockResolvedValue({
        data: { id: 'wa1', phone_number_id: '123456789012', is_configured: true },
      });
      const res = await fetchWhatsappSettings();
      expect(mockGet).toHaveBeenCalledWith('/settings/integrations/whatsapp');
      expect(res?.id).toBe('wa1');
      expect(res?.is_configured).toBe(true);
      expect(res).not.toHaveProperty('api_key_encrypted');
    });
  });

  describe('upsertWhatsappSettings', () => {
    it('should post WhatsApp settings', async () => {
      mockPost.mockResolvedValue({ data: { id: 'wa1' } });
      const res = await upsertWhatsappSettings({ provider: 'twilio' });
      expect(mockPost).toHaveBeenCalledWith('/settings/integrations/whatsapp', { provider: 'twilio' });
      expect(res.id).toBe('wa1');
    });
  });

  // ============================================================================
  // COUNTRY PRESETS
  // ============================================================================

  describe('fetchCountries', () => {
    it('should get countries', async () => {
      mockGet.mockResolvedValue({ data: [{ id: 'ke', name: 'Kenya' }] });
      const res = await fetchCountries();
      expect(mockGet).toHaveBeenCalledWith('/settings/countries');
      expect(res[0].name).toBe('Kenya');
    });
  });

  // ============================================================================
  // SYSTEM SETTINGS & SCHOOL
  // ============================================================================

  describe('upsertSystemSetting', () => {
    it('posts only UpsertSystemSettingDto fields (tenant_id is JWT-derived)', async () => {
      mockPost.mockResolvedValue({ data: undefined });
      await upsertSystemSetting('t1', 'theme', { mode: 'dark' });
      expect(mockPost).toHaveBeenCalledWith('/settings/system', {
        setting_key: 'theme', setting_value: { mode: 'dark' },
      });
      const payload = mockPost.mock.calls[0][1] as Record<string, unknown>;
      expect(payload).not.toHaveProperty('tenant_id');
    });
  });

  describe('updateSchool', () => {
    it('should patch school', async () => {
      mockPatch.mockResolvedValue({ data: undefined });
      mockGet.mockResolvedValueOnce({ data: { name: 'Original' } });
      mockPost.mockResolvedValueOnce({ data: {} });
      await updateSchool('s1', { name: 'Updated' });
      expect(mockPost).toHaveBeenCalledWith('/organization/schools/s1/name-versions', { display_name: 'Updated', base_version: 0, intent_id: expect.any(String) }, expect.any(Object));
    });
  });

  describe('updateUserProfile', () => {
    it('should patch user profile', async () => {
      mockPatch.mockResolvedValue({ data: undefined });
      await updateUserProfile({ full_name: 'John' });
      expect(mockPatch).toHaveBeenCalledWith('/users/me/profile', { full_name: 'John' });
    });
  });

  // ============================================================================
  // ACTIVITIES
  // ============================================================================

  describe('fetchActivities', () => {
    it('should get activities with params', async () => {
      mockGet.mockResolvedValue({ data: [{ id: 'act1' }] });
      const res = await fetchActivities({ entityType: 'user', limit: 10 });
      expect(mockGet).toHaveBeenCalledWith('/settings/audit-logs', {
        params: { entityType: 'user', limit: 10 },
      });
      expect(res).toEqual([{ id: 'act1' }]);
    });
  });

  // ============================================================================
  // PLAN INSTANCE
  // ============================================================================

  describe('fetchActivePlanInstance', () => {
    it('should get active plan', async () => {
      mockGet.mockResolvedValue({ data: { id: 'pi1', status: 'active' } });
      const res = await fetchActivePlanInstance();
      expect(mockGet).toHaveBeenCalledWith('/billing/tenant-plans/active');
      expect(res?.status).toBe('active');
    });

    it('propagates an outage instead of turning it into no active plan (INV-TRUTH-001)', async () => {
      const failure = new Error('fail');
      mockGet.mockRejectedValue(failure);
      await expect(fetchActivePlanInstance()).rejects.toBe(failure);
    });
  });

  // ============================================================================
  // SSO SETTINGS
  // ============================================================================

  describe('fetchSsoSettings', () => {
    it('should get SSO settings', async () => {
      mockGet.mockResolvedValue({ data: { provider_type: 'oauth', is_enabled: true } });
      const res = await fetchSsoSettings();
      expect(mockGet).toHaveBeenCalledWith('/settings/integrations/sso');
      expect(res?.is_enabled).toBe(true);
    });

    it('should return null on error', async () => {
      mockGet.mockRejectedValue(new Error('fail'));
      const res = await fetchSsoSettings();
      expect(res).toBeNull();
    });
  });

  describe('upsertSsoSettings', () => {
    // R48-04: the backend has no /settings/integrations/sso route, so this fails
    // closed with a clear message instead of firing a dead 404 POST.
    it('fails closed without firing a dead POST', async () => {
      await expect(
        upsertSsoSettings({ provider_type: 'saml', is_enabled: true, tenant_id: 't1' }),
      ).rejects.toThrow(/not available/i);
      expect(mockPost).not.toHaveBeenCalled();
    });
  });

  // ============================================================================
  // EMAIL SETTINGS
  // ============================================================================

  describe('fetchEmailSettings', () => {
    it('should get email settings', async () => {
      mockGet.mockResolvedValue({ data: { provider: 'smtp', is_enabled: true } });
      const res = await fetchEmailSettings();
      expect(res?.provider).toBe('smtp');
    });

    it('should return null on error', async () => {
      mockGet.mockRejectedValue(new Error('fail'));
      const res = await fetchEmailSettings();
      expect(res).toBeNull();
    });
  });

  describe('upsertEmailSettings', () => {
    // R48-04: the backend has no /settings/integrations/email route, so this
    // fails closed with a clear message instead of firing a dead 404 POST.
    it('fails closed without firing a dead POST', async () => {
      await expect(
        upsertEmailSettings({ provider: 'smtp', is_enabled: true, tenant_id: 't1' }),
      ).rejects.toThrow(/not available/i);
      expect(mockPost).not.toHaveBeenCalled();
    });
  });

  describe('testEmailConnection', () => {
    // R48-04: the backend has no /settings/integrations/email/test route.
    it('fails closed without firing a dead POST', async () => {
      await expect(testEmailConnection({ host: 'smtp.test.com' })).rejects.toThrow(/not available/i);
      expect(mockPost).not.toHaveBeenCalled();
    });
  });

  // ============================================================================
  // WHATSAPP DIALOG & SMS DIALOG
  // ============================================================================

  describe('fetchWhatsappDialogSettings', () => {
    it('should get whatsapp dialog settings as the backend safe-view (R11-10)', async () => {
      // safeApiKeyView: access token stripped, is_configured added.
      mockGet.mockResolvedValue({
        data: { id: 'wa1', phone_number_id: '123456789012', is_active: true, is_configured: true },
      });
      const res = await fetchWhatsappDialogSettings();
      expect(res?.is_configured).toBe(true);
      expect(res?.is_active).toBe(true);
      expect(res).not.toHaveProperty('access_token');
    });

    it('propagates failure instead of reporting unconfigured WhatsApp (INV-TRUTH-001)', async () => {
      const failure = new Error('fail');
      mockGet.mockRejectedValue(failure);
      await expect(fetchWhatsappDialogSettings()).rejects.toBe(failure);
    });
  });

  describe('upsertWhatsappDialogSettings', () => {
    it('should post whatsapp dialog settings', async () => {
      mockPost.mockResolvedValue({ data: { is_enabled: true } });
      const res = await upsertWhatsappDialogSettings({ is_enabled: true });
      expect(mockPost).toHaveBeenCalledWith('/settings/integrations/whatsapp', { is_enabled: true });
      expect(res.is_enabled).toBe(true);
    });
  });

  describe('testWhatsappConnection', () => {
    it('should probe WhatsApp through the canonical backend', async () => {
      mockPost.mockResolvedValue({ data: { success: true } });
      const res = await testWhatsappConnection({ provider: 'meta', token: 'abc' });
      expect(mockPost).toHaveBeenCalledWith('/integrations/test/whatsapp', {
        provider: 'meta',
        credentials: { provider: 'meta', token: 'abc' },
      });
      expect(res.success).toBe(true);
    });
  });

  describe('fetchSmsDialogSettings', () => {
    it('should get SMS dialog settings as the backend safe-view (R11-10)', async () => {
      // safeApiKeyView: api_key stripped, is_configured added.
      mockGet.mockResolvedValue({
        data: { id: 'sms1', provider: 'africas_talking', sender_id: 'MYSCHOOL', is_active: true, is_configured: true },
      });
      const res = await fetchSmsDialogSettings();
      expect(mockGet).toHaveBeenCalledWith('/settings/integrations/sms');
      expect(res?.is_configured).toBe(true);
      expect(res?.provider).toBe('africas_talking');
      expect(res).not.toHaveProperty('api_key');
    });

    it('should return null on error', async () => {
      mockGet.mockRejectedValue(new Error('fail'));
      const res = await fetchSmsDialogSettings();
      expect(res).toBeNull();
    });
  });

  describe('upsertSmsDialogSettings', () => {
    it('should post SMS dialog settings', async () => {
      mockPost.mockResolvedValue({ data: { provider: 'twilio' } });
      const res = await upsertSmsDialogSettings({ provider: 'twilio' });
      expect(mockPost).toHaveBeenCalledWith('/settings/integrations/sms', { provider: 'twilio' });
      expect(res.provider).toBe('twilio');
    });
  });

  describe('testSmsConnection', () => {
    it('should probe SMS through the canonical backend', async () => {
      mockPost.mockResolvedValue({ data: { success: true } });
      const res = await testSmsConnection({ provider: 'africastalking', api_key: 'key' });
      expect(mockPost).toHaveBeenCalledWith('/integrations/test/sms', {
        provider: 'africastalking',
        credentials: { provider: 'africastalking', api_key: 'key' },
      });
      expect(res.success).toBe(true);
    });
  });

  // ============================================================================
  // PAYMENT GATEWAYS
  // ============================================================================

  describe('fetchPaymentGateway', () => {
    it('should get the gateway config from the finance contract', async () => {
      mockGet.mockResolvedValue({
        data: { is_enabled: true, is_configured: true },
      });
      const res = await fetchPaymentGateway('stripe');
      expect(mockGet).toHaveBeenCalledWith('/finance/settings/gateways/stripe');
      expect(res?.is_configured).toBe(true);
    });

    it('should url-encode the provider segment', async () => {
      mockGet.mockResolvedValue({ data: null });
      await fetchPaymentGateway('bank_transfer');
      expect(mockGet).toHaveBeenCalledWith(
        '/finance/settings/gateways/bank_transfer'
      );
    });

    it('should propagate authorization/network errors instead of fabricating an unset gateway', async () => {
      mockGet.mockRejectedValue(new Error('fail'));
      await expect(fetchPaymentGateway('stripe')).rejects.toThrow('fail');
    });
  });

  describe('upsertPaymentGateway', () => {
    it('should post the config to the provider route without tenant_id', async () => {
      mockPost.mockResolvedValue({ data: { success: true } });
      const res = await upsertPaymentGateway('mpesa', {
        config: { consumer_key: 'ck' },
        is_enabled: true,
        is_sandbox: false,
      });
      expect(mockPost).toHaveBeenCalledWith('/finance/settings/gateways/mpesa', {
        config: { consumer_key: 'ck' },
        is_enabled: true,
        is_sandbox: false,
      });
      // tenant_id must never be sent from the client.
      expect(mockPost.mock.calls[0][1]).not.toHaveProperty('tenant_id');
      expect(res.success).toBe(true);
    });
  });

  // ============================================================================
  // AI SETTINGS DETAILED
  // ============================================================================

  describe('fetchAISettingsDetailed', () => {
    it('should get detailed AI settings', async () => {
      mockGet.mockResolvedValue({ data: { summaries_enabled: true } });
      const res = await fetchAISettingsDetailed();
      expect(res?.summaries_enabled).toBe(true);
    });

    it('propagates read errors instead of treating them as an absent row', async () => {
      mockGet.mockRejectedValue(new Error('fail'));
      await expect(fetchAISettingsDetailed()).rejects.toThrow('fail');
    });
  });

  describe('upsertAISettingsDetailed', () => {
    it('should post detailed AI settings', async () => {
      mockPatch.mockResolvedValue({ data: { summaries_enabled: true } });
      const res = await upsertAISettingsDetailed({ summaries_enabled: true });
      expect(mockPatch).toHaveBeenCalledWith('/settings/ai/detailed', { summaries_enabled: true });
      expect(res.summaries_enabled).toBe(true);
    });
  });

  describe('updateAISettingsDetailed', () => {
    it('should patch detailed AI settings', async () => {
      mockPatch.mockResolvedValue({ data: undefined });
      await updateAISettingsDetailed({ ocr_enabled: true });
      expect(mockPatch).toHaveBeenCalledWith('/settings/ai/detailed', { ocr_enabled: true });
    });
  });

  // ============================================================================
  // ADMISSION NUMBER FORMAT
  // ============================================================================

  describe('fetchAdmissionNumberFormat', () => {
    it('should return null on error', async () => {
      mockGet.mockRejectedValue(new Error('fail'));
      const res = await fetchAdmissionNumberFormat();
      expect(res).toBeNull();
    });
  });

  describe('upsertAdmissionNumberFormat', () => {
    it('should post format', async () => {
      mockPost.mockResolvedValue({ data: { format_pattern: '{YEAR}/{SEQ}' } });
      const res = await upsertAdmissionNumberFormat({ format_pattern: '{YEAR}/{SEQ}' });
      expect(mockPost).toHaveBeenCalledWith('/settings/admission-numbers', { format_pattern: '{YEAR}/{SEQ}' });
      expect(res.format_pattern).toBe('{YEAR}/{SEQ}');
    });
  });

  // ============================================================================
  // TWO-FACTOR AUTH
  // ============================================================================

  describe('fetchTwoFactorStatus', () => {
    it('should return null on error', async () => {
      mockGet.mockRejectedValue(new Error('fail'));
      const res = await fetchTwoFactorStatus();
      expect(res).toBeNull();
    });
  });

  describe('enableTwoFactor', () => {
    it('should enable 2FA', async () => {
      mockPost.mockResolvedValue({ data: { enabled: true } });
      const res = await enableTwoFactor();
      expect(mockPost).toHaveBeenCalledWith('/security/2fa/enable');
      expect(res.enabled).toBe(true);
    });
  });

  describe('disableTwoFactor', () => {
    it('should disable 2FA', async () => {
      mockPost.mockResolvedValue({ data: undefined });
      await disableTwoFactor();
      expect(mockPost).toHaveBeenCalledWith('/security/2fa/disable');
    });
  });

  // ============================================================================
  // COUNTRY PRESET, ROLE DESCRIPTIONS
  // ============================================================================

  describe('fetchTenantCountryPreset', () => {
    it('should return null on error', async () => {
      mockGet.mockRejectedValue(new Error('fail'));
      const res = await fetchTenantCountryPreset();
      expect(res).toBeNull();
    });
  });

  describe('fetchRoleDescriptions', () => {
    it('should get role descriptions', async () => {
      mockGet.mockResolvedValue({ data: [{ role_key: 'admin' }] });
      const res = await fetchRoleDescriptions();
      expect(mockGet).toHaveBeenCalledWith('/settings/role-descriptions');
      expect(res[0].role_key).toBe('admin');
    });
  });

  describe('fetchCountryPresetById', () => {
    it('should get country by ID', async () => {
      mockGet.mockResolvedValue({ data: { id: 'ke', name: 'Kenya' } });
      const res = await fetchCountryPresetById('ke');
      expect(mockGet).toHaveBeenCalledWith('/settings/countries/ke');
      expect(res?.name).toBe('Kenya');
    });

    it('should return null on error', async () => {
      mockGet.mockRejectedValue(new Error('fail'));
      const res = await fetchCountryPresetById('ke');
      expect(res).toBeNull();
    });
  });

  // ============================================================================
  // SIGNUP INTENTS
  // ============================================================================

  describe('fetchSignupIntentByToken', () => {
    it('should get intent by token', async () => {
      mockGet.mockResolvedValue({ data: { id: 'si1', token: 'abc' } });
      const res = await fetchSignupIntentByToken('abc');
      expect(mockGet).toHaveBeenCalledWith('/auth/signup-intents/abc');
      expect(res?.token).toBe('abc');
    });

    it('should return null on error', async () => {
      mockGet.mockRejectedValue(new Error('fail'));
      const res = await fetchSignupIntentByToken('abc');
      expect(res).toBeNull();
    });
  });

  // fetchSignupIntentByEmail removed with the backend route (PR #161 P1):
  // resume tokens must not be fetchable by email; send-resume is the path.

  describe('sendResumeSignupEmail', () => {
    it('should send resume email', async () => {
      mockPost.mockResolvedValue({ data: undefined });
      await sendResumeSignupEmail('test@test.com');
      expect(mockPost).toHaveBeenCalledWith('/auth/signup-intents/send-resume', { email: 'test@test.com' });
    });
  });

  // ============================================================================
  // ONBOARDING STATE
  // ============================================================================

  describe('fetchIncompleteOnboardingState', () => {
    it('should return null on error', async () => {
      mockGet.mockRejectedValue(new Error('fail'));
      const res = await fetchIncompleteOnboardingState();
      expect(res).toBeNull();
    });
  });

  // ============================================================================
  // TEACHER LIST & ORG SCHOOLS
  // ============================================================================

  describe('fetchTeachersList', () => {
    it('should get teachers', async () => {
      mockGet.mockResolvedValue({ data: [{ id: 't1', full_name: 'John' }] });
      const res = await fetchTeachersList();
      expect(mockGet).toHaveBeenCalledWith('/staff/teachers');
      expect(res[0].full_name).toBe('John');
    });

    it('should return empty on null data', async () => {
      mockGet.mockResolvedValue({ data: null });
      const res = await fetchTeachersList();
      expect(res).toEqual([]);
    });
  });

  describe('fetchOrgSchoolsWithCounts', () => {
    it('should get schools with counts', async () => {
      mockGet.mockResolvedValue({ data: [{ id: 's1', student_count: 100 }] });
      const res = await fetchOrgSchoolsWithCounts();
      expect(mockGet).toHaveBeenCalledWith('/owner/dashboard/schools');
      expect(res[0].student_count).toBe(100);
    });
  });

  // ============================================================================
  // COURSE UNIT IMPORT
  // ============================================================================

  describe('importCourseUnits', () => {
    it('should import course units', async () => {
      const result = { successful: 5, failed: 1, errors: [{ row: 3, field: 'code', message: 'duplicate' }] };
      mockPost.mockResolvedValue({ data: result });
      const units = [{ course_code: 'CS101', unit_code: 'U1', unit_name: 'Intro' }];
      const res = await importCourseUnits(units);
      expect(mockPost).toHaveBeenCalledWith('/imports/course-units', { units });
      expect(res.successful).toBe(5);
    });
  });
});
