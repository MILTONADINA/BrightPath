/**
 * Tests for entitlementsService
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';

const mockGet = vi.fn();
const mockPost = vi.fn();

vi.mock('@/lib/api/backendApi', () => ({
  backendApi: {
    get: (...args: unknown[]) => mockGet(...args),
    post: (...args: unknown[]) => mockPost(...args),
  },
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { error: vi.fn(), warn: vi.fn(), log: vi.fn() },
}));

import {
  getTenantEntitlements,
  hasFeatureAccess,
  getFeatureLimit,
  logEntitlementDenial,
  checkFeatureAccess,
} from '@/lib/entitlements/entitlementsService';

describe('entitlementsService', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  // ---------- getTenantEntitlements ----------
  describe('getTenantEntitlements', () => {
    it('fetches entitlements from backend', async () => {
      const entitlements = [
        { feature_key: 'student_management', is_enabled: true, limit_value: null },
        { feature_key: 'analytics', is_enabled: false, limit_value: null },
      ];
      mockGet.mockResolvedValue({ data: entitlements });

      const result = await getTenantEntitlements('tenant1');
      expect(result).toEqual(entitlements);
      expect(mockGet).toHaveBeenCalledWith('/entitlements/tenant/tenant1');
    });

    it('returns empty array when backend returns null data', async () => {
      mockGet.mockResolvedValue({ data: null });

      const result = await getTenantEntitlements('tenant1');
      expect(result).toEqual([]);
    });

    it('returns default entitlements on backend error', async () => {
      mockGet.mockRejectedValue(new Error('Network error'));

      const result = await getTenantEntitlements('tenant1');
      expect(result.length).toBe(5);
      expect(result[0].feature_key).toBe('student_management');
      expect(result[0].is_enabled).toBe(true);
      expect(result.map(e => e.feature_key)).toContain('academics');
      expect(result.map(e => e.feature_key)).toContain('finance');
      expect(result.map(e => e.feature_key)).toContain('communication');
      expect(result.map(e => e.feature_key)).toContain('reports');
    });
  });

  // ---------- hasFeatureAccess ----------
  describe('hasFeatureAccess', () => {
    it('returns true when feature is enabled', async () => {
      mockGet.mockResolvedValue({
        data: [
          { feature_key: 'analytics', is_enabled: true, limit_value: null },
        ],
      });

      const result = await hasFeatureAccess('tenant1', 'analytics');
      expect(result).toBe(true);
    });

    it('returns false when feature is disabled', async () => {
      mockGet.mockResolvedValue({
        data: [
          { feature_key: 'analytics', is_enabled: false, limit_value: null },
        ],
      });

      const result = await hasFeatureAccess('tenant1', 'analytics');
      expect(result).toBe(false);
    });

    it('returns false when feature is not in entitlements', async () => {
      mockGet.mockResolvedValue({
        data: [
          { feature_key: 'other', is_enabled: true, limit_value: null },
        ],
      });

      const result = await hasFeatureAccess('tenant1', 'analytics');
      expect(result).toBe(false);
    });
  });

  // ---------- getFeatureLimit ----------
  describe('getFeatureLimit', () => {
    it('returns limit value for feature', async () => {
      mockGet.mockResolvedValue({
        data: [
          { feature_key: 'students', is_enabled: true, limit_value: 500 },
        ],
      });

      const result = await getFeatureLimit('tenant1', 'students');
      expect(result).toBe(500);
    });

    it('returns null for unlimited feature', async () => {
      mockGet.mockResolvedValue({
        data: [
          { feature_key: 'students', is_enabled: true, limit_value: null },
        ],
      });

      const result = await getFeatureLimit('tenant1', 'students');
      expect(result).toBeNull();
    });

    it('returns null when feature not found', async () => {
      mockGet.mockResolvedValue({ data: [] });

      const result = await getFeatureLimit('tenant1', 'missing');
      expect(result).toBeNull();
    });
  });

  // ---------- logEntitlementDenial ----------
  describe('logEntitlementDenial', () => {
    it('posts denial to backend', async () => {
      mockPost.mockResolvedValue({ data: { success: true } });

      await logEntitlementDenial(
        'tenant1',
        'user1',
        'advanced_reports',
        'plan_limit',
        'export_pdf',
        { extra: 'data' }
      );

      expect(mockPost).toHaveBeenCalledWith('/entitlements/denial', {
        featureKey: 'advanced_reports',
        denialReason: 'plan_limit',
        requestedAction: 'export_pdf',
        metadata: { extra: 'data' },
      });
    });

    it('handles backend error silently', async () => {
      mockPost.mockRejectedValue(new Error('Server error'));

      // Should not throw
      await expect(
        logEntitlementDenial('tenant1', 'user1', 'feature', 'reason')
      ).resolves.toBeUndefined();
    });

    it('sends with null userId', async () => {
      mockPost.mockResolvedValue({ data: { success: true } });

      await logEntitlementDenial('tenant1', null, 'feature', 'reason');
      expect(mockPost).toHaveBeenCalled();
    });
  });

  // ---------- checkFeatureAccess ----------
  describe('checkFeatureAccess', () => {
    it('returns allowed: true when feature is accessible', async () => {
      mockGet.mockResolvedValue({
        data: [
          { feature_key: 'analytics', is_enabled: true, limit_value: null },
        ],
      });

      const result = await checkFeatureAccess('tenant1', 'user1', 'analytics');
      expect(result).toEqual({ allowed: true });
    });

    it('returns denial result when feature is not accessible', async () => {
      mockGet.mockResolvedValue({
        data: [
          { feature_key: 'analytics', is_enabled: false, limit_value: null },
        ],
      });
      mockPost.mockResolvedValue({ data: { success: true } });

      const result = await checkFeatureAccess('tenant1', 'user1', 'analytics', 'view');
      expect(result.allowed).toBe(false);
      expect(result.denialCode).toBe('plan_limit_reached');
      expect(result.reason).toContain('analytics');
    });

    it('logs denial when feature access is denied', async () => {
      mockGet.mockResolvedValue({ data: [] });
      mockPost.mockResolvedValue({ data: { success: true } });

      await checkFeatureAccess('tenant1', 'user1', 'premium_feature', 'export');
      expect(mockPost).toHaveBeenCalledWith('/entitlements/denial', expect.objectContaining({
        featureKey: 'premium_feature',
        denialReason: 'plan_limit',
        requestedAction: 'export',
      }));
    });

    it('works with null userId', async () => {
      mockGet.mockResolvedValue({ data: [] });
      mockPost.mockResolvedValue({ data: { success: true } });

      const result = await checkFeatureAccess('tenant1', null, 'feature');
      expect(result.allowed).toBe(false);
    });
  });
});
