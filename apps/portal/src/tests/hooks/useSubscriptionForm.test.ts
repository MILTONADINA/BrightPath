import { describe, it, expect, vi } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

// Mock useSubscriptionManagement hooks that useSubscriptionForm depends on
vi.mock('@/hooks/useSubscriptionManagement', () => ({
  useSubscriptionPlans: vi.fn().mockReturnValue({ data: [], isLoading: false }),
  useCreateSubscriptionPlan: vi.fn().mockReturnValue({ mutate: vi.fn(), isPending: false }),
  useUpdateSubscriptionPlan: vi.fn().mockReturnValue({ mutate: vi.fn(), isPending: false }),
  useDeleteSubscriptionPlan: vi.fn().mockReturnValue({ mutate: vi.fn(), isPending: false }),
  useSubscriptionAddons: vi.fn().mockReturnValue({ data: [], isLoading: false }),
  useCreateAddon: vi.fn().mockReturnValue({ mutate: vi.fn(), isPending: false }),
}));

vi.mock('@/integrations/supabase/types', () => ({
  Database: {},
}));

import { useSubscriptionForm } from '@/hooks/useSubscriptionForm';

const wrapper = ({ children }: { children: React.ReactNode }) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return React.createElement(QueryClientProvider, { client: qc }, children);
};

describe('useSubscriptionForm', () => {
  it('returns plans, addons and isLoading', () => {
    const { result } = renderHook(() => useSubscriptionForm(), { wrapper });
    expect(result.current).toHaveProperty('plans');
    expect(result.current).toHaveProperty('addons');
    expect(result.current).toHaveProperty('isLoading');
  });

  it('returns dialog open state booleans', () => {
    const { result } = renderHook(() => useSubscriptionForm(), { wrapper });
    expect(result.current).toHaveProperty('createPlanOpen');
    expect(result.current).toHaveProperty('editPlanOpen');
    expect(result.current).toHaveProperty('createAddonOpen');
    expect(result.current).toHaveProperty('deleteConfirmOpen');
  });

  it('dialog states default to false', () => {
    const { result } = renderHook(() => useSubscriptionForm(), { wrapper });
    expect(result.current.createPlanOpen).toBe(false);
    expect(result.current.editPlanOpen).toBe(false);
    expect(result.current.createAddonOpen).toBe(false);
    expect(result.current.deleteConfirmOpen).toBe(false);
  });

  it('returns formData with default values', () => {
    const { result } = renderHook(() => useSubscriptionForm(), { wrapper });
    expect(result.current.formData).toHaveProperty('name');
    expect(result.current.formData).toHaveProperty('tier');
    expect(result.current.formData.currency).toBe('KES');
    expect(result.current.formData.billing_cycle).toBe('monthly');
  });

  it('returns addonFormData with default values', () => {
    const { result } = renderHook(() => useSubscriptionForm(), { wrapper });
    expect(result.current.addonFormData).toHaveProperty('name');
    expect(result.current.addonFormData).toHaveProperty('addon_type');
    expect(result.current.addonFormData.currency).toBe('KES');
  });

  it('returns handler functions', () => {
    const { result } = renderHook(() => useSubscriptionForm(), { wrapper });
    expect(typeof result.current.handleCreatePlan).toBe('function');
    expect(typeof result.current.handleUpdatePlan).toBe('function');
    expect(typeof result.current.handleDeletePlan).toBe('function');
    expect(typeof result.current.handleCreateAddon).toBe('function');
    expect(typeof result.current.openEditDialog).toBe('function');
  });

  it('setCreatePlanOpen updates state', () => {
    const { result } = renderHook(() => useSubscriptionForm(), { wrapper });
    act(() => {
      result.current.setCreatePlanOpen(true);
    });
    expect(result.current.createPlanOpen).toBe(true);
  });

  it('setFormData updates formData', () => {
    const { result } = renderHook(() => useSubscriptionForm(), { wrapper });
    act(() => {
      result.current.setFormData((prev) => ({ ...prev, name: 'Gold Plan' }));
    });
    expect(result.current.formData.name).toBe('Gold Plan');
  });

  it('planToDelete defaults to null', () => {
    const { result } = renderHook(() => useSubscriptionForm(), { wrapper });
    expect(result.current.planToDelete).toBeNull();
  });
});
