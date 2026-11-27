import { beforeEach, describe, expect, it, vi } from 'vitest';
import { selectHighestAuthorityRole } from '@brightpath/shared/roles';

const { backendApi } = vi.hoisted(() => ({
  backendApi: { get: vi.fn(), post: vi.fn() },
}));
vi.mock('@/lib/api/backendApi', () => ({ backendApi }));
vi.mock('@/lib/production-logger', () => ({
  prodConsole: { error: vi.fn(), warn: vi.fn() },
}));

import {
  checkAndIncrementQuota,
  checkQuotaAvailable,
} from '@/lib/entitlements/quotaService';
import { hasPermission } from '@/lib/permissions';
import {
  OrganizationScopeUnsupportedError,
  assertOrganizationScopeUnsupported,
  assertScopeApplied,
  normalizeOrganizationScope,
} from '@/lib/api/students/org-scope';
import { computeFullName } from '@/lib/validations/student';
import { strongPasswordSchema } from '@/lib/auth/password-schema';

describe('acceptance-level product boundaries', () => {
  beforeEach(() => vi.clearAllMocks());

  it('allows a principal to view students through the product permission map', () => {
    expect(hasPermission('principal', 'view_students')).toBe(true);
  });

  it('returns the quota verdict received from the canonical backend', async () => {
    backendApi.get.mockResolvedValue({
      data: { allowed: true, unlimited: false, limit: 1000, available: 100 },
    });
    await expect(checkQuotaAvailable('tenant-1', 'students')).resolves.toMatchObject({
      allowed: true,
      available: 100,
    });
    expect(backendApi.get).toHaveBeenCalledWith('/entitlements/quota/check', {
      params: { counterKey: 'students', increment: '1' },
    });
  });

  it('increments usage only after an allowed quota verdict', async () => {
    backendApi.get.mockResolvedValue({ data: { allowed: true, unlimited: false } });
    backendApi.post.mockResolvedValue({ data: undefined });
    await expect(checkAndIncrementQuota('tenant-1', 'students', 2)).resolves.toMatchObject({
      allowed: true,
    });
    expect(backendApi.post).toHaveBeenCalledWith('/entitlements/quota/increment', {
      counterKey: 'students',
      incrementBy: 2,
    });
  });

  it('does not increment usage after a denied quota verdict', async () => {
    backendApi.get.mockResolvedValue({ data: { allowed: false, unlimited: false, reason: 'limit' } });
    await expect(checkAndIncrementQuota('tenant-1', 'students')).resolves.toMatchObject({
      allowed: false,
      reason: 'limit',
    });
    expect(backendApi.post).not.toHaveBeenCalled();
  });

  it('normalizes a selected organization before sending it', () => {
    expect(normalizeOrganizationScope('  org-a  ')).toBe('org-a');
    expect(normalizeOrganizationScope('   ')).toBeUndefined();
  });

  it('accepts a response that confirms the requested organization scope', () => {
    const payload = { organization_id: 'org-a', total: 12 };
    expect(assertScopeApplied('student stats', 'org-a', payload)).toBe(payload);
  });

  it('fails closed when an endpoint cannot honor organization scope', () => {
    expect(() => assertOrganizationScopeUnsupported('student export', 'org-b', 'unsupported'))
      .toThrow(OrganizationScopeUnsupportedError);
  });

  it('uses the product helper to render a student name', () => {
    expect(computeFullName({ first_name: 'Amina', middle_name: '', last_name: 'Kamau' }))
      .toBe('Amina Kamau');
  });

  it('keeps privileged presentation and password rules on product code', () => {
    expect(selectHighestAuthorityRole(['teacher', 'principal'])).toBe('principal');
    expect(strongPasswordSchema.safeParse('BrightPath1!').success).toBe(true);
  });
});
