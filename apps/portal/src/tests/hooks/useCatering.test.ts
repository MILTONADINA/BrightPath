import { describe, it, expect, vi } from 'vitest';
import { renderHook } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/lib/api/catering', () => ({
  fetchCateringStats: vi.fn().mockResolvedValue({ totalMeals: 0, activeMenus: 0, lowStockItems: 0, todayOrders: 0 }),
  fetchMealPlans: vi.fn().mockResolvedValue([]),
  createMealPlan: vi.fn().mockResolvedValue({ id: 'mp-1' }),
  fetchKitchenInventory: vi.fn().mockResolvedValue([]),
  fetchDietaryRequirements: vi.fn().mockResolvedValue([]),
}));

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    profile: { id: 'u1', tenant_id: 't1', school_id: 's1' },
    user: { id: 'u1' },
    tenantId: 't1',
    roles: [{ role: 'admin' }],
    hasRole: () => true,
  }),
}));

vi.mock('@/lib/authorization/checkPermissions', () => ({
  requirePermission: vi.fn().mockResolvedValue(true),
}));

vi.mock('@/lib/audit/auditLogger', () => ({
  logAuditEvent: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn() },
}));

import {
  useCateringStats,
  useMealPlans,
  useCreateMealPlan,
  useKitchenInventory,
  useDietaryRequirements,
} from '@/hooks/useCatering';

const wrapper = ({ children }: { children: React.ReactNode }) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return React.createElement(QueryClientProvider, { client: qc }, children);
};

describe('useCatering', () => {
  describe('useCateringStats', () => {
    it('returns query object', () => {
      const { result } = renderHook(() => useCateringStats(), { wrapper });
      expect(result.current).toBeDefined();
      expect(result.current).toHaveProperty('data');
      expect(result.current).toHaveProperty('isLoading');
    });

    it('isLoading is boolean', () => {
      const { result } = renderHook(() => useCateringStats(), { wrapper });
      expect(typeof result.current.isLoading).toBe('boolean');
    });
  });

  describe('useMealPlans', () => {
    it('returns query object', () => {
      const { result } = renderHook(() => useMealPlans(), { wrapper });
      expect(result.current).toBeDefined();
      expect(result.current).toHaveProperty('isLoading');
    });

    it('accepts optional limit', () => {
      const { result } = renderHook(() => useMealPlans(20), { wrapper });
      expect(result.current).toBeDefined();
    });
  });

  describe('useCreateMealPlan', () => {
    it('returns mutation object', () => {
      const { result } = renderHook(() => useCreateMealPlan(), { wrapper });
      expect(result.current).toBeDefined();
      expect(typeof result.current.mutate).toBe('function');
    });

    it('isPending is boolean', () => {
      const { result } = renderHook(() => useCreateMealPlan(), { wrapper });
      expect(typeof result.current.isPending).toBe('boolean');
    });
  });

  describe('useKitchenInventory', () => {
    it('returns query object', () => {
      const { result } = renderHook(() => useKitchenInventory(), { wrapper });
      expect(result.current).toBeDefined();
      expect(result.current).toHaveProperty('isLoading');
    });
  });

  describe('useDietaryRequirements', () => {
    it('returns query object', () => {
      const { result } = renderHook(() => useDietaryRequirements(), { wrapper });
      expect(result.current).toBeDefined();
      expect(result.current).toHaveProperty('isLoading');
    });
  });
});
