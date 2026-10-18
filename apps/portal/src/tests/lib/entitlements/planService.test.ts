import { describe, it, expect, vi, beforeEach } from 'vitest';

const mockGet = vi.fn();
const mockPost = vi.fn();

vi.mock('@/lib/api/backendApi', () => ({
  backendApi: {
    get: (...args: unknown[]) => mockGet(...args),
    post: (...args: unknown[]) => mockPost(...args),
  },
}));

import {
  getActivePlans,
  getPlanFeatures,
  getTenantSubscription,
  subscribeCurrentTenantToPlan,
  subscribeToPlan,
  cancelSubscription,
} from '@/lib/entitlements/planService';

const MOCK_PLAN = {
  id: 'plan-starter',
  name: 'starter',
  display_name: 'Starter',
  monthly_price_cents: 1999,
  features: { max_students: 200 },
  is_active: true,
  created_at: '2024-01-01T00:00:00Z',
  updated_at: '2024-01-01T00:00:00Z',
};

const MOCK_FEATURE = {
  id: 'feat-1',
  plan_id: 'plan-starter',
  feature_key: 'student_management',
  feature_name: 'Student Management',
  description: 'Manage students',
  limit_value: 200,
  is_enabled: true,
  created_at: '2024-01-01T00:00:00Z',
  updated_at: '2024-01-01T00:00:00Z',
};

const MOCK_SUBSCRIPTION = {
  id: 'sub-1',
  tenant_id: 'tenant-1',
  plan_id: 'plan-starter',
  status: 'active' as const,
  trial_ends_at: null,
  current_period_start: '2024-01-01',
  current_period_end: '2024-02-01',
  cancel_at_period_end: false,
  cancelled_at: null,
  created_at: '2024-01-01T00:00:00Z',
  updated_at: '2024-01-01T00:00:00Z',
};

describe('planService', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  // ------------------------------------------------------------------ getActivePlans
  describe('getActivePlans', () => {
    it('returns active plans from backend', async () => {
      mockGet.mockResolvedValue({ data: [MOCK_PLAN] });
      const result = await getActivePlans();
      expect(result).toEqual([MOCK_PLAN]);
    });

    it('calls the correct endpoint', async () => {
      mockGet.mockResolvedValue({ data: [] });
      await getActivePlans();
      expect(mockGet).toHaveBeenCalledWith('/entitlements/plans');
    });

    it('returns empty array when data is null', async () => {
      mockGet.mockResolvedValue({ data: null });
      const result = await getActivePlans();
      expect(result).toEqual([]);
    });

    it('returns multiple plans', async () => {
      const plans = [MOCK_PLAN, { ...MOCK_PLAN, id: 'plan-pro', name: 'pro' }];
      mockGet.mockResolvedValue({ data: plans });
      const result = await getActivePlans();
      expect(result).toHaveLength(2);
    });
  });

  // ------------------------------------------------------------------ getPlanFeatures
  describe('getPlanFeatures', () => {
    it('returns features for a plan', async () => {
      mockGet.mockResolvedValue({ data: [MOCK_FEATURE] });
      const result = await getPlanFeatures('plan-starter');
      expect(result).toEqual([MOCK_FEATURE]);
    });

    it('calls the correct endpoint with planId', async () => {
      mockGet.mockResolvedValue({ data: [] });
      await getPlanFeatures('plan-pro');
      expect(mockGet).toHaveBeenCalledWith('/entitlements/plans/plan-pro/features');
    });

    it('returns empty array when data is null', async () => {
      mockGet.mockResolvedValue({ data: null });
      const result = await getPlanFeatures('plan-1');
      expect(result).toEqual([]);
    });

    it('returns multiple features', async () => {
      const features = [
        MOCK_FEATURE,
        { ...MOCK_FEATURE, id: 'feat-2', feature_key: 'analytics' },
      ];
      mockGet.mockResolvedValue({ data: features });
      const result = await getPlanFeatures('plan-starter');
      expect(result).toHaveLength(2);
    });
  });

  // ------------------------------------------------------------------ getTenantSubscription
  describe('getTenantSubscription', () => {
    it('returns current subscription', async () => {
      mockGet.mockResolvedValue({ data: MOCK_SUBSCRIPTION });
      const result = await getTenantSubscription('tenant-1');
      expect(result).toEqual(MOCK_SUBSCRIPTION);
    });

    it('calls /entitlements/subscription', async () => {
      mockGet.mockResolvedValue({ data: MOCK_SUBSCRIPTION });
      await getTenantSubscription('tenant-1');
      expect(mockGet).toHaveBeenCalledWith('/entitlements/subscription');
    });

    it('propagates backend errors instead of presenting an outage as no subscription', async () => {
      mockGet.mockRejectedValue(new Error('unauthorized'));
      await expect(getTenantSubscription('tenant-1')).rejects.toThrow('unauthorized');
    });

    it('returns subscription with trial status', async () => {
      const trialSub = {
        ...MOCK_SUBSCRIPTION,
        status: 'trial' as const,
        trial_ends_at: '2024-02-01',
      };
      mockGet.mockResolvedValue({ data: trialSub });
      const result = await getTenantSubscription('tenant-1');
      expect(result?.status).toBe('trial');
      expect(result?.trial_ends_at).toBe('2024-02-01');
    });

    it('returns subscription with plan_catalog when included', async () => {
      const subWithCatalog = { ...MOCK_SUBSCRIPTION, plan_catalog: MOCK_PLAN };
      mockGet.mockResolvedValue({ data: subWithCatalog });
      const result = await getTenantSubscription('tenant-1');
      expect(result?.plan_catalog).toEqual(MOCK_PLAN);
    });
  });

  // ------------------------------------------------------------------ subscribeToPlan
  describe('subscribeToPlan', () => {
    it('supports onboarding without a cached tenant id', async () => {
      mockPost.mockResolvedValue({ data: MOCK_SUBSCRIPTION });
      const result = await subscribeCurrentTenantToPlan('plan-starter', true);
      expect(result).toEqual(MOCK_SUBSCRIPTION);
      expect(mockPost).toHaveBeenCalledWith('/entitlements/subscription', {
        planId: 'plan-starter',
        startTrial: true,
      });
    });

    it('returns new subscription after subscribing', async () => {
      mockPost.mockResolvedValue({ data: MOCK_SUBSCRIPTION });
      const result = await subscribeToPlan('tenant-1', 'plan-starter');
      expect(result).toEqual(MOCK_SUBSCRIPTION);
    });

    it('posts to /entitlements/subscription with planId and startTrial', async () => {
      mockPost.mockResolvedValue({ data: MOCK_SUBSCRIPTION });
      await subscribeToPlan('tenant-1', 'plan-starter', true);
      expect(mockPost).toHaveBeenCalledWith('/entitlements/subscription', {
        planId: 'plan-starter',
        startTrial: true,
      });
    });

    it('defaults startTrial to true', async () => {
      mockPost.mockResolvedValue({ data: MOCK_SUBSCRIPTION });
      await subscribeToPlan('tenant-1', 'plan-pro');
      const call = mockPost.mock.calls[0];
      expect(call[1].startTrial).toBe(true);
    });

    it('respects startTrial = false', async () => {
      mockPost.mockResolvedValue({ data: MOCK_SUBSCRIPTION });
      await subscribeToPlan('tenant-1', 'plan-starter', false);
      const call = mockPost.mock.calls[0];
      expect(call[1].startTrial).toBe(false);
    });

    it('throws on backend error (not caught)', async () => {
      mockPost.mockRejectedValue(new Error('plan not found'));
      await expect(subscribeToPlan('tenant-1', 'invalid-plan')).rejects.toThrow('plan not found');
    });
  });

  // ------------------------------------------------------------------ cancelSubscription
  describe('cancelSubscription', () => {
    it('posts to /entitlements/subscription/cancel', async () => {
      mockPost.mockResolvedValue({ data: {} });
      await cancelSubscription('tenant-1');
      expect(mockPost).toHaveBeenCalledWith('/entitlements/subscription/cancel');
    });

    it('resolves without a return value', async () => {
      mockPost.mockResolvedValue({ data: {} });
      const result = await cancelSubscription('tenant-1');
      expect(result).toBeUndefined();
    });

    it('throws on backend error (not caught)', async () => {
      mockPost.mockRejectedValue(new Error('already cancelled'));
      await expect(cancelSubscription('tenant-1')).rejects.toThrow('already cancelled');
    });
  });
});
