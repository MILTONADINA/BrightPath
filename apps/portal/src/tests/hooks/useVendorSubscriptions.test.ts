import { describe, it, expect, vi } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/hooks/useSubscriptionManagement', () => ({
  useSubscriptionPlans: vi.fn().mockReturnValue({
    data: [{ id: 'plan1', name: 'Starter', tier: 'starter', code: 'PRO', price_monthly: '99.00', price_annually: '990.00', currency: 'KES', max_students: 100, max_staff: 10, description: 'Starter plan' }],
    isLoading: false,
  }),
  useCreateSubscriptionPlan: vi.fn().mockReturnValue({
    mutate: vi.fn(),
    isPending: false,
  }),
  useUpdateSubscriptionPlan: vi.fn().mockReturnValue({
    mutate: vi.fn(),
    isPending: false,
  }),
  useDeleteSubscriptionPlan: vi.fn().mockReturnValue({
    mutate: vi.fn(),
    isPending: false,
  }),
  useSubscriptionAddons: vi.fn().mockReturnValue({
    data: [],
    isLoading: false,
  }),
}));

const wrapper = ({ children }: { children: React.ReactNode }) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return React.createElement(QueryClientProvider, { client: qc }, children);
};

import { useVendorSubscriptions } from '@/hooks/useVendorSubscriptions';

describe('useVendorSubscriptions', () => {
  it('returns expected shape', () => {
    const { result } = renderHook(() => useVendorSubscriptions(), { wrapper });
    expect(result.current).toHaveProperty('plans');
    expect(result.current).toHaveProperty('addons');
    expect(result.current).toHaveProperty('isLoading');
    expect(result.current).toHaveProperty('formData');
    expect(result.current).toHaveProperty('setFormData');
    expect(result.current).toHaveProperty('addonFormData');
    expect(result.current).toHaveProperty('setAddonFormData');
    expect(result.current).toHaveProperty('createPlanOpen');
    expect(result.current).toHaveProperty('setCreatePlanOpen');
    expect(result.current).toHaveProperty('editPlanOpen');
    expect(result.current).toHaveProperty('createAddonOpen');
    expect(result.current).toHaveProperty('setCreateAddonOpen');
    expect(result.current).toHaveProperty('deleteConfirmOpen');
    expect(result.current).toHaveProperty('setDeleteConfirmOpen');
    expect(result.current).toHaveProperty('selectedPlan');
    expect(result.current).toHaveProperty('handleCreatePlan');
    expect(result.current).toHaveProperty('handleUpdatePlan');
    expect(result.current).toHaveProperty('handleDeletePlan');
    expect(result.current).toHaveProperty('openEditDialog');
    expect(result.current).toHaveProperty('closeDialogs');
    expect(result.current).toHaveProperty('resetAddonForm');
  });

  it('formData has initial values', () => {
    const { result } = renderHook(() => useVendorSubscriptions(), { wrapper });
    expect(result.current.formData.name).toBe('');
    expect(result.current.formData.tier).toBe('starter');
    expect(result.current.formData.currency).toBe('KES');
    expect(result.current.formData.billing_cycle).toBe('monthly');
  });

  it('createPlanOpen starts false', () => {
    const { result } = renderHook(() => useVendorSubscriptions(), { wrapper });
    expect(result.current.createPlanOpen).toBe(false);
  });

  it('setCreatePlanOpen toggles dialog', () => {
    const { result } = renderHook(() => useVendorSubscriptions(), { wrapper });
    act(() => { result.current.setCreatePlanOpen(true); });
    expect(result.current.createPlanOpen).toBe(true);
  });

  it('selectedPlan starts null', () => {
    const { result } = renderHook(() => useVendorSubscriptions(), { wrapper });
    expect(result.current.selectedPlan).toBeNull();
  });

  it('closeDialogs resets state', () => {
    const { result } = renderHook(() => useVendorSubscriptions(), { wrapper });
    act(() => { result.current.setCreatePlanOpen(true); });
    act(() => { result.current.closeDialogs(); });
    expect(result.current.createPlanOpen).toBe(false);
    expect(result.current.selectedPlan).toBeNull();
  });

  it('handleCreatePlan is a function', () => {
    const { result } = renderHook(() => useVendorSubscriptions(), { wrapper });
    expect(typeof result.current.handleCreatePlan).toBe('function');
  });

  it('handleUpdatePlan is a function', () => {
    const { result } = renderHook(() => useVendorSubscriptions(), { wrapper });
    expect(typeof result.current.handleUpdatePlan).toBe('function');
  });

  it('handleDeletePlan does nothing when planToDelete is null', () => {
    const { result } = renderHook(() => useVendorSubscriptions(), { wrapper });
    expect(() => act(() => { result.current.handleDeletePlan(); })).not.toThrow();
  });

  it('openEditDialog sets selectedPlan and opens editPlanOpen', () => {
    const { result } = renderHook(() => useVendorSubscriptions(), { wrapper });
    const plan = { id: 'plan1', name: 'Starter', tier: 'starter', code: 'PRO', price_monthly: '99.00', price_annually: '990.00', currency: 'KES', max_students: 100, max_staff: 10, description: 'Starter plan' } as Parameters<typeof result.current.openEditDialog>[0];
    act(() => { result.current.openEditDialog(plan); });
    expect(result.current.selectedPlan).not.toBeNull();
    expect(result.current.editPlanOpen).toBe(true);
  });

  it('resetAddonForm is a function', () => {
    const { result } = renderHook(() => useVendorSubscriptions(), { wrapper });
    expect(typeof result.current.resetAddonForm).toBe('function');
  });
});
