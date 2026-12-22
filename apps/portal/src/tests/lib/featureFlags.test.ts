/**
 * Tests for lib/featureFlags.ts
 *
 * Tests FeatureFlagsService: isEnabled, getAll, toggle, clearCache.
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';

// ---------- mocks ----------

vi.mock('@/lib/api/backendApi', () => ({
  backendApi: {
    request: vi.fn(),
    get: vi.fn(),
    patch: vi.fn(),
  },
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
}));

vi.mock('@/hooks/useFeatureFlag', () => ({
  useFeatureFlag: vi.fn(),
}));

import { backendApi } from '@/lib/api/backendApi';
import { featureFlags } from '@/lib/featureFlags';

const mockGet = vi.mocked(backendApi.request);
const mockPatch = backendApi.patch as ReturnType<typeof vi.fn>;

const flagsApiResponse = [
  { key: 'payments_webhooks', name: 'Payments Webhooks', description: null, default_enabled: true, enabled: true, has_override: false },
  { key: 'offline_packs', name: 'Offline Packs', description: null, default_enabled: false, enabled: false, has_override: false },
];

describe('featureFlags', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    featureFlags.clearCache();
  });

  // ========== getAll ==========
  describe('getAll', () => {
    it('returns mapped flags from primary endpoint', async () => {
      mockGet.mockResolvedValueOnce({ data: flagsApiResponse });
      const flags = await featureFlags.getAll();
      expect(mockGet).toHaveBeenCalledWith({ method: 'GET', url: '/feature-flags' });
      expect(flags).toHaveLength(2);
      expect(flags[0]).toMatchObject({ key: 'payments_webhooks', value: true });
      expect(flags[1]).toMatchObject({ key: 'offline_packs', value: false });
    });

    it('propagates absent-route refusal without a legacy fallback', async () => {
      const refusal = Object.assign(new Error('RELEASE.OPERATION.DISABLED'), { response: { status: 404 } });
      mockGet.mockRejectedValueOnce(refusal);
      await expect(featureFlags.getAll()).rejects.toBe(refusal);
      expect(mockGet).toHaveBeenCalledTimes(1);
      expect(backendApi.get).not.toHaveBeenCalled();
    });

    it('propagates a primary service outage without trying an unrelated endpoint', async () => {
      const outage = Object.assign(new Error('primary failed'), { response: { status: 503 } });
      mockGet.mockRejectedValueOnce(outage);

      await expect(featureFlags.getAll()).rejects.toBe(outage);
      expect(mockGet).toHaveBeenCalledTimes(1);
    });

    it('propagates authorization refusal without fallback', async () => {
      const refusal = Object.assign(new Error('Forbidden'), { response: { status: 403 } });
      mockGet.mockRejectedValueOnce(refusal);
      await expect(featureFlags.getAll()).rejects.toBe(refusal);
      expect(mockGet).toHaveBeenCalledTimes(1);
      expect(backendApi.get).not.toHaveBeenCalled();
    });

    it('rejects malformed null data instead of claiming an empty inventory', async () => {
      mockGet.mockResolvedValueOnce({ data: null });
      await expect(featureFlags.getAll()).rejects.toThrow();
      expect(mockGet).toHaveBeenCalledTimes(1);
    });
  });

  // ========== isEnabled ==========
  describe('isEnabled', () => {
    it('returns true for enabled flag from API', async () => {
      mockGet.mockResolvedValueOnce({ data: flagsApiResponse });
      const result = await featureFlags.isEnabled('payments_webhooks');
      expect(result).toBe(true);
    });

    it('returns false for disabled flag from API', async () => {
      mockGet.mockResolvedValueOnce({ data: flagsApiResponse });
      const result = await featureFlags.isEnabled('offline_packs');
      expect(result).toBe(false);
    });

    it('returns false for unknown flag key (fail-closed)', async () => {
      mockGet.mockResolvedValueOnce({ data: flagsApiResponse });
      const result = await featureFlags.isEnabled('analytics_kpis');
      expect(result).toBe(false);
    });

    it('returns false on API error (fail-closed)', async () => {
      mockGet.mockRejectedValueOnce(new Error('API down'));
      const result = await featureFlags.isEnabled('payments_webhooks');
      expect(result).toBe(false);
    });

    it('uses cache on second call without re-fetching', async () => {
      mockGet.mockResolvedValueOnce({ data: flagsApiResponse });
      await featureFlags.isEnabled('payments_webhooks'); // prime cache
      await featureFlags.isEnabled('payments_webhooks'); // should use cache
      expect(mockGet).toHaveBeenCalledTimes(1);
    });

    it('re-fetches after clearCache', async () => {
      mockGet.mockResolvedValue({ data: flagsApiResponse });
      await featureFlags.isEnabled('payments_webhooks');
      featureFlags.clearCache();
      await featureFlags.isEnabled('payments_webhooks');
      expect(mockGet).toHaveBeenCalledTimes(2);
    });
  });

  // ========== toggle ==========
  describe('toggle', () => {
    it('PATCHes the correct endpoint with value', async () => {
      mockPatch.mockResolvedValueOnce({});
      await featureFlags.toggle('payments_webhooks', false);
      expect(mockPatch).toHaveBeenCalledWith('/feature-flags/payments_webhooks', { default_enabled: false });
    });

    it('invalidates cache entry after toggle', async () => {
      mockGet.mockResolvedValue({ data: flagsApiResponse });
      // Prime cache
      await featureFlags.isEnabled('payments_webhooks');
      mockPatch.mockResolvedValueOnce({});
      await featureFlags.toggle('payments_webhooks', false);
      // Next isEnabled should re-fetch
      await featureFlags.isEnabled('payments_webhooks');
      expect(mockGet).toHaveBeenCalledTimes(2);
    });

    it('throws when PATCH fails', async () => {
      mockPatch.mockRejectedValueOnce(new Error('Forbidden'));
      await expect(featureFlags.toggle('payments_webhooks', true)).rejects.toThrow('Forbidden');
    });
  });

  // ========== clearCache ==========
  describe('clearCache', () => {
    it('clears all cached entries', async () => {
      mockGet.mockResolvedValue({ data: flagsApiResponse });
      await featureFlags.isEnabled('payments_webhooks');
      featureFlags.clearCache();
      await featureFlags.isEnabled('payments_webhooks');
      // Should have been called twice (once before, once after clear)
      expect(mockGet).toHaveBeenCalledTimes(2);
    });
  });
});
