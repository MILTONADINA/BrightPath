/**
 * Tests for tenant.ts API service layer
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
  fetchTenantPlan,
  fetchTenantEntitlements,
  fetchPlanDefinitions,
  fetchTenantConfig,
  updateTenantConfig,
  fetchFeatureFlags,
  updateFeatureFlag,
  fetchTenantFeatureFlags,
  toggleFeatureFlag,
  createFeatureFlag,
  getTenantIdFromAuth,
  fetchTenantConfigTable,
  fetchSupportedLocales,
  fetchUserLocalePreference,
  updateUserLocalePreference,
  fetchPricingTiers,
  fetchTenantTier,
  fetchTenantTierDetails,
  fetchTenantUsage,
  fetchCurrentUsage,
  fetchBillingInvoices,
  downloadInvoice,
  fetchPaymentMethods,
  addPaymentMethod,
  removePaymentMethod,
  setDefaultPaymentMethod,
  upgradePlan,
  downgradePlan,
  cancelPlan,
  getTenantCountryPresetId,
  fetchDetailedCountryPreset,
  fetchCountryPresets,
  fetchTranslations,
  createTranslation,
  updateTranslation,
  fetchCurrentTransferRequest,
  fetchPendingTransferRequests,
  createTransferRequest,
  cancelTransferRequest,
  decidePrincipalTransfer,
} from '@/lib/api/tenant';

describe('tenant API', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  // ============================
  // PLANS
  // ============================

  // R11-11: these previously hit non-existent /organization/plan,
  // /organization/entitlements and /organization/plans (all 404), silently
  // denying every gated feature. They must use the real @Controller(
  // 'entitlements') contract.
  describe('fetchTenantPlan', () => {
    it('GETs /entitlements/subscription and maps plan_catalog.name -> plan_tier', async () => {
      mockGet.mockResolvedValue({
        data: {
          id: 'sub1',
          tenant_id: 't1',
          plan_id: 'plan-uuid',
          status: 'active',
          current_period_start: '2026-01-01',
          current_period_end: '2026-02-01',
          plan_catalog: { name: 'pro' },
        },
      });
      const result = await fetchTenantPlan();
      expect(mockGet).toHaveBeenCalledWith('/entitlements/subscription');
      expect(result?.plan_tier).toBe('pro');
      expect(result?.started_at).toBe('2026-01-01');
      expect(result?.expires_at).toBe('2026-02-01');
    });

    it('returns null when there is no subscription row', async () => {
      mockGet.mockResolvedValue({ data: null });
      const result = await fetchTenantPlan();
      expect(result).toBeNull();
    });
  });

  describe('fetchTenantEntitlements', () => {
    it('GETs the JWT-scoped /entitlements route', async () => {
      mockGet.mockResolvedValue({ data: [{ feature_key: 'sms', is_enabled: true }] });
      const result = await fetchTenantEntitlements();
      expect(mockGet).toHaveBeenCalledWith('/entitlements');
      expect(result[0].feature_key).toBe('sms');
    });

    it('tolerates a null body', async () => {
      mockGet.mockResolvedValue({ data: null });
      const result = await fetchTenantEntitlements();
      expect(result).toEqual([]);
    });
  });

  describe('fetchPlanDefinitions', () => {
    it('GETs /entitlements/plans and maps plan_catalog rows', async () => {
      mockGet.mockResolvedValue({
        data: [
          {
            id: 'plan1',
            name: 'free',
            display_name: 'Free',
            monthly_price_cents: 0,
            features: { reports: true },
            is_active: true,
          },
          {
            id: 'plan2',
            name: 'pro',
            display_name: 'Pro',
            monthly_price_cents: 2900,
            is_active: true,
          },
        ],
      });
      const result = await fetchPlanDefinitions();
      expect(mockGet).toHaveBeenCalledWith('/entitlements/plans');
      expect(result).toHaveLength(2);
      expect(result[0].tier).toBe('free');
      expect(result[0].name).toBe('Free');
      expect(result[1].tier).toBe('pro');
      // cents -> currency units, yearly derived from monthly * 12
      expect(result[1].monthly_price).toBe('29.00');
      expect(result[1].yearly_price).toBe('348.00');
    });
  });

  // ============================
  // CONFIG
  // ============================

  describe('fetchTenantConfig', () => {
    it('should GET /organization/config', async () => {
      mockGet.mockResolvedValue({ data: { id: 'cfg1', timezone: 'Africa/Nairobi' } });
      const result = await fetchTenantConfig();
      expect(result?.timezone).toBe('Africa/Nairobi');
    });
  });

  describe('updateTenantConfig', () => {
    it('should POST /organization/:tenantId/config', async () => {
      mockPost.mockResolvedValue({ data: { id: 'cfg1', language: 'sw' } });
      const result = await updateTenantConfig('ten1', { language: 'sw' });
      expect(mockPost).toHaveBeenCalledWith('/organization/ten1/config', { config: { language: 'sw' } });
      expect(result.language).toBe('sw');
    });
  });

  // ============================
  // FEATURE FLAGS
  // ============================

  describe('fetchFeatureFlags', () => {
    it('should GET /feature-flags and map key->feature_key/id', async () => {
      mockGet.mockResolvedValue({
        data: [{ key: 'dark_mode', name: 'Dark Mode', enabled: true }],
      });
      const result = await fetchFeatureFlags();
      expect(mockGet).toHaveBeenCalledWith('/feature-flags');
      expect(result).toEqual([
        { id: 'dark_mode', tenant_id: '', feature_key: 'dark_mode', is_enabled: true },
      ]);
    });
    it('should tolerate a null payload', async () => {
      mockGet.mockResolvedValue({ data: null });
      expect(await fetchFeatureFlags()).toEqual([]);
    });
  });

  describe('updateFeatureFlag', () => {
    it('should PATCH /organization/feature-flags/:key', async () => {
      mockPatch.mockResolvedValue({});
      await updateFeatureFlag('ten1', 'dark_mode', false);
      expect(mockPatch).toHaveBeenCalledWith('/organization/feature-flags/dark_mode', { isEnabled: false });
    });
  });

  describe('fetchTenantFeatureFlags', () => {
    it('should GET /feature-flags and map rows into the tenant shape', async () => {
      mockGet.mockResolvedValue({
        data: [{ key: 'beta', name: 'Beta', description: 'd', enabled: false }],
      });
      const result = await fetchTenantFeatureFlags();
      expect(mockGet).toHaveBeenCalledWith('/feature-flags');
      expect(result[0]).toMatchObject({
        id: 'beta',
        feature_key: 'beta',
        is_enabled: false,
        metadata: { name: 'Beta', description: 'd' },
      });
    });
    it('should tolerate a null payload', async () => {
      mockGet.mockResolvedValue({ data: null });
      expect(await fetchTenantFeatureFlags()).toEqual([]);
    });
  });

  describe('toggleFeatureFlag', () => {
    it('should PATCH /organization/feature-flags/:key with the flag key', async () => {
      mockPatch.mockResolvedValue({});
      await toggleFeatureFlag('dark_mode', true);
      expect(mockPatch).toHaveBeenCalledWith('/organization/feature-flags/dark_mode', { isEnabled: true });
    });
  });

  describe('createFeatureFlag', () => {
    it('should POST /organization/feature-flags', async () => {
      const flag = { tenant_id: 'ten1', feature_key: 'beta', is_enabled: true, metadata: {} };
      mockPost.mockResolvedValue({ data: { id: 'ff1', ...flag } });
      const result = await createFeatureFlag(flag);
      expect(mockPost).toHaveBeenCalledWith('/organization/feature-flags', flag);
      expect(result.id).toBe('ff1');
    });
  });

  // ============================
  // AUTH CONTEXT
  // ============================

  describe('getTenantIdFromAuth', () => {
    it('should GET /auth/context and return tenantId', async () => {
      mockGet.mockResolvedValue({ data: { tenantId: 'ten1' } });
      const result = await getTenantIdFromAuth();
      expect(result).toBe('ten1');
    });
  });

  describe('fetchTenantConfigTable', () => {
    it('should GET /organization/config/detailed', async () => {
      mockGet.mockResolvedValue({ data: { key: 'val' } });
      const result = await fetchTenantConfigTable();
      expect(result).toEqual({ key: 'val' });
    });
  });

  // ============================
  // LOCALES
  // ============================

  describe('fetchSupportedLocales', () => {
    it('should GET /organization/locales', async () => {
      mockGet.mockResolvedValue({ data: [{ locale_code: 'en', is_default: true }] });
      const result = await fetchSupportedLocales();
      expect(result[0].locale_code).toBe('en');
    });
  });

  describe('fetchUserLocalePreference', () => {
    it('should GET /users/:id/locale-preference and map backend `locale` -> `locale_code`', async () => {
      mockGet.mockResolvedValue({ data: { locale: 'sw', timezone: 'Africa/Nairobi' } });
      const result = await fetchUserLocalePreference('u1');
      expect(mockGet).toHaveBeenCalledWith('/users/u1/locale-preference');
      expect(result?.locale_code).toBe('sw');
      expect(result?.timezone).toBe('Africa/Nairobi');
    });

    it('should return null when backend has no preference', async () => {
      mockGet.mockResolvedValue({ data: null });
      const result = await fetchUserLocalePreference('u1');
      expect(result).toBeNull();
    });
  });

  describe('updateUserLocalePreference', () => {
    it('should PATCH locale_code translated to the backend DTO key `locale`', async () => {
      mockPatch.mockResolvedValue({});
      await updateUserLocalePreference('u1', 'ten1', { locale_code: 'fr' });
      expect(mockPatch).toHaveBeenCalledWith('/users/u1/locale-preference', { locale: 'fr' });
    });

    it('should PATCH non-locale fields untouched (no spurious locale key)', async () => {
      mockPatch.mockResolvedValue({});
      await updateUserLocalePreference('u1', 'ten1', { timezone: 'Africa/Lagos' });
      expect(mockPatch).toHaveBeenCalledWith('/users/u1/locale-preference', { timezone: 'Africa/Lagos' });
    });
  });

  // ============================
  // PRICING
  // ============================

  describe('fetchPricingTiers', () => {
    it('keeps platform plan prices as exact strings', async () => {
      mockGet.mockResolvedValue({ data: [{
        id: 'free', name: 'Free', tier: 'free',
        pricing: { monthly: '0.00', annual: '0.00' },
      }] });
      const result = await fetchPricingTiers();
      expect(result[0].price_monthly).toBe('0.00');
    });

    it('rejects numeric platform plan prices', async () => {
      mockGet.mockResolvedValue({ data: [{
        id: 'bad', name: 'Bad', tier: 'bad',
        pricing: { monthly: 10, annual: '100.00' },
      }] });
      await expect(fetchPricingTiers()).rejects.toThrow('pricing.monthly');
    });
  });

  describe('fetchTenantTier', () => {
    it('should GET /organization/tier and return tier string', async () => {
      mockGet.mockResolvedValue({ data: { tier: 'pro' } });
      const result = await fetchTenantTier();
      expect(result).toBe('pro');
    });
  });

  describe('fetchTenantTierDetails', () => {
    it('should GET /organization/tier/details', async () => {
      mockGet.mockResolvedValue({ data: { tier: 'pro', max_students: 500 } });
      const result = await fetchTenantTierDetails();
      expect(result.tier).toBe('pro');
    });
  });

  // ============================
  // USAGE & BILLING
  // ============================

  describe('fetchTenantUsage', () => {
    it('should GET /organization/usage with optional params', async () => {
      mockGet.mockResolvedValue({ data: [{ student_count: 100 }] });
      const result = await fetchTenantUsage('ten1', '2026-01-01', '2026-03-31');
      expect(mockGet).toHaveBeenCalledWith('/organization/usage', { params: { periodStart: '2026-01-01', periodEnd: '2026-03-31' } });
      expect(result[0].student_count).toBe(100);
    });
  });

  describe('fetchCurrentUsage', () => {
    it('should GET /organization/usage/current', async () => {
      mockGet.mockResolvedValue({ data: { student_count: 50 } });
      const result = await fetchCurrentUsage();
      expect(result?.student_count).toBe(50);
    });
  });

  describe('fetchBillingInvoices', () => {
    it('should GET /organization/billing/invoices', async () => {
      mockGet.mockResolvedValue({ data: [{ id: 'inv1', status: 'paid' }] });
      const result = await fetchBillingInvoices();
      expect(result[0].status).toBe('paid');
    });
  });

  describe('downloadInvoice', () => {
    it('should GET /organization/billing/invoices/:id/download and return url', async () => {
      mockGet.mockResolvedValue({ data: { url: 'https://example.com/inv.pdf' } });
      const result = await downloadInvoice('inv1');
      expect(result).toBe('https://example.com/inv.pdf');
    });
  });

  // ============================
  // PAYMENT METHODS
  // ============================

  describe('fetchPaymentMethods', () => {
    it('should GET /organization/billing/payment-methods', async () => {
      mockGet.mockResolvedValue({ data: [{ id: 'pm1', type: 'mpesa' }] });
      const result = await fetchPaymentMethods();
      expect(result[0].type).toBe('mpesa');
    });
  });

  describe('addPaymentMethod', () => {
    it('should POST to /organization/billing/payment-methods', async () => {
      const method = { tenant_id: 'ten1', type: 'card' as const, is_default: true };
      mockPost.mockResolvedValue({ data: { id: 'pm1', ...method } });
      const result = await addPaymentMethod(method);
      expect(result.id).toBe('pm1');
    });
  });

  describe('removePaymentMethod', () => {
    it('should DELETE /organization/billing/payment-methods/:id', async () => {
      mockDelete.mockResolvedValue({});
      await removePaymentMethod('pm1');
      expect(mockDelete).toHaveBeenCalledWith('/organization/billing/payment-methods/pm1');
    });
  });

  describe('setDefaultPaymentMethod', () => {
    it('should POST to /organization/billing/payment-methods/:id/set-default', async () => {
      mockPost.mockResolvedValue({});
      await setDefaultPaymentMethod('pm1');
      expect(mockPost).toHaveBeenCalledWith('/organization/billing/payment-methods/pm1/set-default');
    });
  });

  // ============================
  // PLAN CHANGES
  // ============================

  describe('upgradePlan', () => {
    it('should POST to /organization/plan/upgrade', async () => {
      mockPost.mockResolvedValue({});
      await upgradePlan('plan2', 'yearly');
      expect(mockPost).toHaveBeenCalledWith('/organization/plan/upgrade', { planId: 'plan2', billingCycle: 'yearly' });
    });
  });

  describe('downgradePlan', () => {
    it('should POST to /organization/plan/downgrade', async () => {
      mockPost.mockResolvedValue({});
      await downgradePlan('plan1');
      expect(mockPost).toHaveBeenCalledWith('/organization/plan/downgrade', { planId: 'plan1' });
    });
  });

  describe('cancelPlan', () => {
    it('should POST to /organization/plan/cancel', async () => {
      mockPost.mockResolvedValue({});
      await cancelPlan('Too expensive');
      expect(mockPost).toHaveBeenCalledWith('/organization/plan/cancel', { reason: 'Too expensive' });
    });
  });

  // ============================
  // COUNTRY PRESETS
  // ============================

  describe('getTenantCountryPresetId', () => {
    it('should return country_preset_id from /organization/country-preset', async () => {
      mockGet.mockResolvedValue({ data: { country_preset_id: 'cp1' } });
      const result = await getTenantCountryPresetId();
      expect(result).toBe('cp1');
    });

    it('should propagate an outage instead of reporting a configured absence', async () => {
      mockGet.mockRejectedValue(new Error('Not found'));
      await expect(getTenantCountryPresetId()).rejects.toThrow('Not found');
    });

    it('should return null when no country_preset_id', async () => {
      mockGet.mockResolvedValue({ data: {} });
      const result = await getTenantCountryPresetId();
      expect(result).toBeNull();
    });
  });

  describe('fetchDetailedCountryPreset', () => {
    it('selects and explicitly maps the configured preset from the canonical list', async () => {
      mockGet.mockResolvedValue({ data: [{
        id: 'ke',
        country_code: 'KE',
        country_name: 'Kenya',
        currency: 'KES',
        language: 'en',
        timezone: 'Africa/Nairobi',
        date_format: 'DD/MM/YYYY',
        grading_system: 'CBC',
      }] });
      const result = await fetchDetailedCountryPreset('KE');
      expect(mockGet).toHaveBeenCalledWith('/organization/country-presets');
      expect(result?.country_code).toBe('KE');
      expect(result?.name).toBe('Kenya');
      expect(result?.formats.date).toBe('DD/MM/YYYY');
    });

    it('returns null without a configured preset id and makes no detail request', async () => {
      await expect(fetchDetailedCountryPreset()).resolves.toBeNull();
      expect(mockGet).not.toHaveBeenCalled();
    });

    it('rejects an unknown configured id instead of rendering it as unset', async () => {
      mockGet.mockResolvedValue({ data: [] });
      await expect(fetchDetailedCountryPreset('bad')).rejects.toThrow(
        'Configured country preset bad was not found',
      );
    });

    it('propagates a country-preset list outage', async () => {
      mockGet.mockRejectedValue(new Error('preset service unavailable'));
      await expect(fetchDetailedCountryPreset('ke')).rejects.toThrow(
        'preset service unavailable',
      );
    });
  });

  describe('fetchCountryPresets', () => {
    it('should GET /organization/country-presets', async () => {
      mockGet.mockResolvedValue({ data: [{ country_code: 'KE' }, { country_code: 'NG' }] });
      const result = await fetchCountryPresets();
      expect(result).toHaveLength(2);
    });
  });

  // ============================
  // TRANSLATIONS
  // ============================

  describe('fetchTranslations', () => {
    it('should GET /organization/translations with optional language', async () => {
      mockGet.mockResolvedValue({ data: [] });
      await fetchTranslations('sw');
      expect(mockGet).toHaveBeenCalledWith('/organization/translations', { params: { language: 'sw' } });
    });

    it('should GET without language filter', async () => {
      mockGet.mockResolvedValue({ data: [] });
      await fetchTranslations();
      expect(mockGet).toHaveBeenCalledWith('/organization/translations', { params: undefined });
    });
  });

  describe('createTranslation', () => {
    it('should POST to /organization/translations', async () => {
      const translation = { key: 'welcome', language: 'sw', value: 'Karibu' };
      mockPost.mockResolvedValue({ data: { id: 't1', ...translation } });
      const result = await createTranslation(translation);
      expect(result.key).toBe('welcome');
    });
  });

  describe('updateTranslation', () => {
    it('should PATCH /organization/translations/:id', async () => {
      mockPatch.mockResolvedValue({ data: { id: 't1', value: 'Updated' } });
      const result = await updateTranslation('t1', { value: 'Updated' });
      expect(mockPatch).toHaveBeenCalledWith('/organization/translations/t1', { value: 'Updated' });
      expect(result.value).toBe('Updated');
    });
  });

  // ============================
  // PRINCIPAL TRANSFER
  // ============================

  describe('fetchCurrentTransferRequest', () => {
    it('should GET /platform/transfer-requests and return the open request', async () => {
      mockGet.mockResolvedValue({
        data: [
          { id: 'tr0', status: 'cancelled' },
          { id: 'tr1', status: 'pending' },
        ],
      });
      const result = await fetchCurrentTransferRequest();
      expect(mockGet).toHaveBeenCalledWith('/platform/transfer-requests');
      expect(result?.status).toBe('pending');
    });

    it('should scope to the given tenantId', async () => {
      mockGet.mockResolvedValue({
        data: [
          { id: 'tr1', status: 'pending', tenant_id: 'other' },
          { id: 'tr2', status: 'approved', tenant_id: 'ten1' },
        ],
      });
      const result = await fetchCurrentTransferRequest('ten1');
      expect(result?.id).toBe('tr2');
    });

    it('should return null on error', async () => {
      mockGet.mockRejectedValue(new Error('Not found'));
      const result = await fetchCurrentTransferRequest();
      expect(result).toBeNull();
    });
  });

  describe('fetchPendingTransferRequests', () => {
    it('should GET /organization/transfer-requests/pending', async () => {
      mockGet.mockResolvedValue({ data: [{ id: 'tr1' }] });
      const result = await fetchPendingTransferRequests();
      expect(result).toHaveLength(1);
    });
  });

  describe('createTransferRequest', () => {
    it('should POST the DTO to the real OWNER route /owner/principal-transfer-requests', async () => {
      mockPost.mockResolvedValue({ data: undefined });
      await createTransferRequest({
        schoolId: 'school-1',
        requestedPrincipalId: 'newPrincipal1',
        reason: 'Retiring',
      });
      expect(mockPost).toHaveBeenCalledWith('/owner/principal-transfer-requests', {
        schoolId: 'school-1',
        requestedPrincipalId: 'newPrincipal1',
        reason: 'Retiring',
      });
    });
  });

  describe('cancelTransferRequest', () => {
    it('should POST to /organization/transfer-requests/:id/cancel', async () => {
      mockPost.mockResolvedValue({});
      await cancelTransferRequest('tr1');
      expect(mockPost).toHaveBeenCalledWith('/organization/transfer-requests/tr1/cancel');
    });
  });

  describe('decidePrincipalTransfer', () => {
    it('should POST to /organization/transfer-requests/:id/decide', async () => {
      mockPost.mockResolvedValue({});
      await decidePrincipalTransfer('tr1', true, 'Approved');
      expect(mockPost).toHaveBeenCalledWith('/organization/transfer-requests/tr1/decide', { approved: true, notes: 'Approved' });
    });
  });
});
