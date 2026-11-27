/**
 * Tests for lib/api/plans.ts
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';

const mockGet = vi.fn();
const mockPost = vi.fn();

vi.mock('@/lib/api/backendApi', () => ({
  backendApi: {
    get: (...args: unknown[]) => mockGet(...args),
    post: (...args: unknown[]) => mockPost(...args),
  },
}));

import {
  fetchPlatformPlans,
  fetchPlanDefinitions,
  fetchPlanTier,
  upgradeTenantPlan,
} from '@/lib/api/plans';

describe('api/plans', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGet.mockResolvedValue({ data: [] });
    mockPost.mockResolvedValue({ data: {} });
  });

  // ---- fetchPlatformPlans ----
  // R11-12: previously hit non-existent /billing/plans/catalog (404), leaving
  // the platform plan list empty. Must use the real GET /entitlements/plans.

  it('fetchPlatformPlans calls GET /entitlements/plans and maps plan_catalog rows', async () => {
    mockGet.mockResolvedValue({
      data: [
        {
          id: 'plan1',
          name: 'starter',
          display_name: 'Starter',
          monthly_price_cents: 2900,
          is_active: true,
        },
        {
          id: 'plan2',
          name: 'professional',
          display_name: 'Professional',
          monthly_price_cents: 7900,
          is_active: true,
        },
      ],
    });
    const result = await fetchPlatformPlans();
    expect(mockGet).toHaveBeenCalledWith('/entitlements/plans');
    expect(result).toHaveLength(2);
    expect(result[0].tier_name).toBe('starter');
    // cents -> currency units; annual derived from monthly * 12
    expect(result[1].monthly_price).toBe('79.00');
    expect(result[1].annual_price).toBe('948.00');
    expect(result[0].sort_order).toBe(0);
  });

  it('fetchPlatformPlans returns empty array when no plans', async () => {
    mockGet.mockResolvedValue({ data: [] });
    const result = await fetchPlatformPlans();
    expect(result).toEqual([]);
  });

  // ---- fetchPlanDefinitions ----
  // R11-12: previously hit non-existent /billing/plans/definitions (404), so
  // PlanSelection rendered no plan cards. Must use GET /entitlements/plans plus
  // GET /entitlements/plans/:id/features.

  it('fetchPlanDefinitions calls GET /entitlements/plans and fetches per-plan features', async () => {
    mockGet.mockImplementation((url: string) => {
      if (url === '/entitlements/plans') {
        return Promise.resolve({
          data: [
            {
              id: 'def1',
              name: 'starter',
              display_name: 'Starter Plan',
              monthly_price_cents: 2900,
              is_active: true,
            },
          ],
        });
      }
      if (url === '/entitlements/plans/def1/features') {
        return Promise.resolve({
          data: [
            {
              id: 'e1',
              plan_id: 'def1',
              feature_key: 'students',
              feature_name: 'Students',
              limit_value: 200,
              is_enabled: true,
            },
          ],
        });
      }
      return Promise.resolve({ data: [] });
    });
    const result = await fetchPlanDefinitions();
    expect(mockGet).toHaveBeenCalledWith('/entitlements/plans');
    expect(mockGet).toHaveBeenCalledWith('/entitlements/plans/def1/features');
    expect(result).toHaveLength(1);
    expect(result[0].tier).toBe('starter');
    expect(result[0].name).toBe('Starter Plan');
    expect(result[0].status).toBe('active');
    expect(result[0].plan_entitlements).toHaveLength(1);
    expect(result[0].plan_entitlements[0].feature_key).toBe('students');
    expect(result[0].plan_entitlements[0].limit_value).toBe(200);
  });

  it('fetchPlanDefinitions degrades to no entitlements when the features call fails', async () => {
    mockGet.mockImplementation((url: string) => {
      if (url === '/entitlements/plans') {
        return Promise.resolve({
          data: [{ id: 'def1', name: 'starter', monthly_price_cents: 0, is_active: true }],
        });
      }
      return Promise.reject(new Error('404'));
    });
    const result = await fetchPlanDefinitions();
    expect(result).toHaveLength(1);
    expect(result[0].plan_entitlements).toEqual([]);
  });

  // ---- fetchPlanTier ----

  it('fetchPlanTier calls GET /billing/plans/:id/tier', async () => {
    mockGet.mockResolvedValue({ data: { tier_name: 'professional' } });
    const result = await fetchPlanTier('plan1');
    expect(mockGet).toHaveBeenCalledWith('/billing/plans/plan1/tier');
    expect(result?.tier_name).toBe('professional');
  });

  it('fetchPlanTier returns null for unknown plan', async () => {
    mockGet.mockResolvedValue({ data: null });
    const result = await fetchPlanTier('unknown');
    expect(result).toBeNull();
  });

  // ---- upgradeTenantPlan ----
  // R11-12: previously POSTed to non-existent /billing/tenant-plans/upgrade
  // (404), making the upgrade button a dead-end. Must POST the plan_catalog
  // UUID to the real /organization/plan/upgrade route.

  it('upgradeTenantPlan posts the planId + billingCycle to /organization/plan/upgrade', async () => {
    mockPost.mockResolvedValue({
      data: {
        kind: 'changed',
        subscription: {
          id: 'sub1',
          tenant_id: 't1',
          plan_tier: 'professional',
          status: 'active',
          billing_cycle: 'monthly',
        },
      },
    });
    const result = await upgradeTenantPlan('plan-prof-uuid', 'monthly');
    expect(mockPost).toHaveBeenCalledWith('/organization/plan/upgrade', {
      planId: 'plan-prof-uuid',
      billingCycle: 'monthly',
    });
    expect(result.kind).toBe('changed');
    if (result.kind === 'changed') {
      expect(result.subscription.plan_tier).toBe('professional');
    }
  });

  it('upgradeTenantPlan supports yearly billing cycle', async () => {
    mockPost.mockResolvedValue({
      data: {
        kind: 'changed',
        subscription: {
          id: 'sub2',
          tenant_id: 't2',
          plan_tier: 'enterprise',
          status: 'active',
          billing_cycle: 'yearly',
        },
      },
    });
    const result = await upgradeTenantPlan('plan-ent-uuid', 'yearly');
    expect(mockPost).toHaveBeenCalledWith('/organization/plan/upgrade', {
      planId: 'plan-ent-uuid',
      billingCycle: 'yearly',
    });
    expect(result.kind).toBe('changed');
    if (result.kind === 'changed') {
      expect(result.subscription.billing_cycle).toBe('yearly');
    }
  });

  it('preserves an exact paid-checkout invoice response for provider collection', async () => {
    mockPost.mockResolvedValue({
      data: {
        kind: 'checkout',
        invoice_id: 'invoice-1',
        amount: '90071992547409.91',
        currency: 'KES',
      },
    });

    await expect(
      upgradeTenantPlan('plan-paid', 'monthly'),
    ).resolves.toEqual({
      kind: 'checkout',
      invoice_id: 'invoice-1',
      amount: '90071992547409.91',
      currency: 'KES',
    });
  });
});
