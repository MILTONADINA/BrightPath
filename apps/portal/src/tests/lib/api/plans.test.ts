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

  it('fetchPlatformPlans calls GET /billing/plans/catalog', async () => {
    mockGet.mockResolvedValue({
      data: [
        {
          id: 'plan1',
          tier_name: 'starter',
          display_name: 'Starter',
          monthly_price: 29,
          annual_price: 290,
          is_active: true,
          sort_order: 1,
        },
        {
          id: 'plan2',
          tier_name: 'professional',
          display_name: 'Professional',
          monthly_price: 79,
          annual_price: 790,
          is_active: true,
          sort_order: 2,
        },
      ],
    });
    const result = await fetchPlatformPlans();
    expect(mockGet).toHaveBeenCalledWith('/billing/plans/catalog');
    expect(result).toHaveLength(2);
    expect(result[0].tier_name).toBe('starter');
    expect(result[1].monthly_price).toBe(79);
  });

  it('fetchPlatformPlans returns empty array when no plans', async () => {
    mockGet.mockResolvedValue({ data: [] });
    const result = await fetchPlatformPlans();
    expect(result).toEqual([]);
  });

  // ---- fetchPlanDefinitions ----

  it('fetchPlanDefinitions calls GET /billing/plans/definitions', async () => {
    mockGet.mockResolvedValue({
      data: [
        {
          id: 'def1',
          tier: 'starter',
          name: 'Starter Plan',
          monthly_price: 29,
          yearly_price: 290,
          status: 'active',
          plan_entitlements: [{ id: 'e1', feature_key: 'students', limit_value: 200, is_enabled: true }],
        },
      ],
    });
    const result = await fetchPlanDefinitions();
    expect(mockGet).toHaveBeenCalledWith('/billing/plans/definitions');
    expect(result).toHaveLength(1);
    expect(result[0].tier).toBe('starter');
    expect(result[0].plan_entitlements).toHaveLength(1);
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

  it('upgradeTenantPlan posts to /billing/tenant-plans/upgrade with all fields', async () => {
    mockPost.mockResolvedValue({
      data: {
        id: 'tp1',
        tenant_id: 't1',
        plan_tier: 'professional',
        status: 'active',
        billing_cycle: 'monthly',
      },
    });
    const result = await upgradeTenantPlan('t1', 'old-plan-id', 'professional', 'monthly');
    expect(mockPost).toHaveBeenCalledWith('/billing/tenant-plans/upgrade', {
      tenantId: 't1',
      currentPlanId: 'old-plan-id',
      planTier: 'professional',
      billingCycle: 'monthly',
    });
    expect(result.plan_tier).toBe('professional');
    expect(result.billing_cycle).toBe('monthly');
  });

  it('upgradeTenantPlan supports yearly billing cycle', async () => {
    mockPost.mockResolvedValue({
      data: { id: 'tp2', tenant_id: 't2', plan_tier: 'enterprise', status: 'active', billing_cycle: 'yearly' },
    });
    const result = await upgradeTenantPlan('t2', undefined, 'enterprise', 'yearly');
    expect(mockPost).toHaveBeenCalledWith('/billing/tenant-plans/upgrade', {
      tenantId: 't2',
      currentPlanId: undefined,
      planTier: 'enterprise',
      billingCycle: 'yearly',
    });
    expect(result.billing_cycle).toBe('yearly');
  });
});
