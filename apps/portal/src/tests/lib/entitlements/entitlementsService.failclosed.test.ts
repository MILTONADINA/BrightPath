/**
 * Entitlements must never be invented (INV-TRUTH-001).
 *
 * `getTenantEntitlements` used to answer a failed
 * `GET /entitlements/tenant/:id` with a hard-coded five-feature array — every
 * feature `is_enabled: true`, every `limit_value: null` (= unlimited). That
 * fabrication reached /admin/entitlements as "5 entitlements" with an ∞ limit
 * per row, and reached `getFeatureLimit`, where null means "unlimited" and so
 * waved every quota check through on the strength of an outage.
 *
 * These tests pin the three fail-closed properties: nothing is returned that the
 * service did not say, a quota lookup does not degrade to "unlimited", and the
 * one caller that must not throw denies rather than allows.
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
  checkFeatureAccess,
} from '@/lib/entitlements/entitlementsService';

const OUTAGE = new Error('Request failed with status code 500');

describe('entitlementsService fails closed on an entitlements-service outage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockPost.mockResolvedValue({ data: { success: true } });
  });

  it('does not fabricate a plan when the lookup fails', async () => {
    mockGet.mockRejectedValue(OUTAGE);
    await expect(getTenantEntitlements('tenant1')).rejects.toThrow(/500/);
  });

  it('never resolves a feature list the service did not return', async () => {
    mockGet.mockRejectedValue(OUTAGE);
    const outcome = await getTenantEntitlements('tenant1').catch(() => 'rejected');
    // The fabricated fallback was exactly these five keys, all enabled/unlimited.
    expect(outcome).toBe('rejected');
  });

  it('does not report a feature as enabled when it could not be checked', async () => {
    mockGet.mockRejectedValue(OUTAGE);
    await expect(hasFeatureAccess('tenant1', 'finance')).rejects.toThrow(/500/);
  });

  it('does not degrade a quota lookup to "unlimited" on failure', async () => {
    mockGet.mockRejectedValue(OUTAGE);
    // null here means "the plan says unlimited"; an outage must not say that.
    await expect(getFeatureLimit('tenant1', 'students')).rejects.toThrow(/500/);
  });

  it('checkFeatureAccess denies, and says the check failed rather than blaming the plan', async () => {
    mockGet.mockRejectedValue(OUTAGE);
    const result = await checkFeatureAccess('tenant1', 'user1', 'finance');
    expect(result.allowed).toBe(false);
    expect(result.denialCode).toBe('permission_denied');
    expect(result.reason).toMatch(/could not be verified/i);
    expect(result.reason).not.toMatch(/does not include/i);
  });

  it('still returns exactly what the service says on success', async () => {
    mockGet.mockResolvedValue({
      data: [{ feature_key: 'finance', is_enabled: false, limit_value: 10 }],
    });
    await expect(getTenantEntitlements('tenant1')).resolves.toEqual([
      { feature_key: 'finance', is_enabled: false, limit_value: 10 },
    ]);
    await expect(hasFeatureAccess('tenant1', 'finance')).resolves.toBe(false);
    await expect(getFeatureLimit('tenant1', 'finance')).resolves.toBe(10);
  });
});
