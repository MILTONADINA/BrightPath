/**
 * Tests for src/lib/middleware/entitlementsMiddleware.ts
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';

// Mock entitlementsService
vi.mock('@/lib/entitlements/entitlementsService', () => ({
  hasFeatureAccess: vi.fn(),
  getFeatureLimit: vi.fn(),
  checkFeatureAccess: vi.fn(),
}));

// Mock production-logger (used via dynamic import in getFeatureStatus)
vi.mock('@/lib/production-logger', () => ({
  prodConsole: { error: vi.fn(), warn: vi.fn(), log: vi.fn() },
}));

import { EntitlementsMiddleware } from '@/lib/middleware/entitlementsMiddleware';
import {
  hasFeatureAccess,
  getFeatureLimit,
  checkFeatureAccess,
} from '@/lib/entitlements/entitlementsService';

const mockHasAccess = vi.mocked(hasFeatureAccess);
const mockGetLimit = vi.mocked(getFeatureLimit);
const mockCheckAccess = vi.mocked(checkFeatureAccess);

beforeEach(() => {
  vi.clearAllMocks();
});

// ------------------------------------------------------------------ requireFeature
describe('EntitlementsMiddleware.requireFeature', () => {
  it('resolves without throwing when tenant has access', async () => {
    mockHasAccess.mockResolvedValue(true);
    await expect(
      EntitlementsMiddleware.requireFeature('tenant-1', 'student_management')
    ).resolves.toBeUndefined();
  });

  it('throws an EntitlementError when access is denied', async () => {
    mockHasAccess.mockResolvedValue(false);
    await expect(
      EntitlementsMiddleware.requireFeature('tenant-1', 'advanced_reports')
    ).rejects.toMatchObject({
      code: 'ENTITLEMENT_REQUIRED',
      featureKey: 'advanced_reports',
    });
  });

  it('includes the feature key in the error message', async () => {
    mockHasAccess.mockResolvedValue(false);
    await expect(
      EntitlementsMiddleware.requireFeature('t1', 'analytics')
    ).rejects.toMatchObject({
      message: expect.stringContaining('analytics'),
    });
  });

  it('passes tenantId and featureKey to hasFeatureAccess', async () => {
    mockHasAccess.mockResolvedValue(true);
    await EntitlementsMiddleware.requireFeature('tenant-abc', 'hr');
    expect(mockHasAccess).toHaveBeenCalledWith('tenant-abc', 'hr');
  });
});

// ------------------------------------------------------------------ requireWithinLimit
describe('EntitlementsMiddleware.requireWithinLimit', () => {
  it('resolves when limit is null (unlimited)', async () => {
    mockGetLimit.mockResolvedValue(null);
    await expect(
      EntitlementsMiddleware.requireWithinLimit('t1', 'students', 9999)
    ).resolves.toBeUndefined();
  });

  it('resolves when usage is below the limit', async () => {
    mockGetLimit.mockResolvedValue(100);
    await expect(
      EntitlementsMiddleware.requireWithinLimit('t1', 'students', 50)
    ).resolves.toBeUndefined();
  });

  it('throws when usage equals the limit', async () => {
    mockGetLimit.mockResolvedValue(100);
    await expect(
      EntitlementsMiddleware.requireWithinLimit('t1', 'students', 100)
    ).rejects.toMatchObject({ code: 'ENTITLEMENT_REQUIRED' });
  });

  it('throws when usage exceeds the limit', async () => {
    mockGetLimit.mockResolvedValue(50);
    await expect(
      EntitlementsMiddleware.requireWithinLimit('t1', 'students', 75)
    ).rejects.toMatchObject({ code: 'ENTITLEMENT_REQUIRED' });
  });

  it('error message includes current usage and limit', async () => {
    mockGetLimit.mockResolvedValue(10);
    await expect(
      EntitlementsMiddleware.requireWithinLimit('t1', 'students', 15)
    ).rejects.toMatchObject({
      message: expect.stringContaining('15'),
    });
  });
});

// ------------------------------------------------------------------ getFeatureStatus
describe('EntitlementsMiddleware.getFeatureStatus', () => {
  it('returns enabled: true when access is granted', async () => {
    mockHasAccess.mockResolvedValue(true);
    const result = await EntitlementsMiddleware.getFeatureStatus('t1', 'finance');
    expect(result).toEqual({ enabled: true });
  });

  it('returns enabled: false when access is denied', async () => {
    mockHasAccess.mockResolvedValue(false);
    const result = await EntitlementsMiddleware.getFeatureStatus('t1', 'finance');
    expect(result).toEqual({ enabled: false });
  });

  it('returns enabled: false with a reason when hasFeatureAccess throws', async () => {
    mockHasAccess.mockRejectedValue(new Error('network failure'));
    const result = await EntitlementsMiddleware.getFeatureStatus('t1', 'finance');
    expect(result.enabled).toBe(false);
    expect(result.reason).toBeDefined();
  });

  it('never throws even on internal errors', async () => {
    mockHasAccess.mockRejectedValue(new Error('unexpected'));
    await expect(
      EntitlementsMiddleware.getFeatureStatus('t1', 'x')
    ).resolves.toBeDefined();
  });
});

// ------------------------------------------------------------------ checkAccess
describe('EntitlementsMiddleware.checkAccess', () => {
  it('delegates to checkFeatureAccess', async () => {
    mockCheckAccess.mockResolvedValue({ allowed: true });
    const result = await EntitlementsMiddleware.checkAccess(
      'tenant-1',
      'user-1',
      'exams',
      'read'
    );
    expect(result).toEqual({ allowed: true });
    expect(mockCheckAccess).toHaveBeenCalledWith('tenant-1', 'user-1', 'exams', 'read');
  });

  it('accepts null userId', async () => {
    mockCheckAccess.mockResolvedValue({ allowed: false, denialCode: 'permission_denied' });
    const result = await EntitlementsMiddleware.checkAccess('t1', null, 'feature');
    expect(result.allowed).toBe(false);
  });

  it('forwards requestedAction as fourth argument', async () => {
    mockCheckAccess.mockResolvedValue({ allowed: true });
    await EntitlementsMiddleware.checkAccess('t1', 'u1', 'feat', 'write');
    expect(mockCheckAccess).toHaveBeenCalledWith('t1', 'u1', 'feat', 'write');
  });
});
