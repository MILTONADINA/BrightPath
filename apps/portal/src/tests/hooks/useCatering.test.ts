import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook } from '@testing-library/react';
import { render, screen, waitFor } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/lib/api/catering', () => ({
  fetchCateringStats: vi.fn().mockResolvedValue({ totalMeals: 0, activeMenus: 0, lowStockItems: 0, todayOrders: 0 }),
  fetchMealPlans: vi.fn().mockResolvedValue([]),
  createMealPlan: vi.fn().mockResolvedValue({ id: 'mp-1' }),
  fetchKitchenInventory: vi.fn().mockResolvedValue([]),
  fetchDietaryRequirements: vi.fn().mockResolvedValue([]),
}));

const backendGet = vi.hoisted(() => vi.fn());
vi.mock('@/lib/api/backendApi', () => ({
  backendApi: { get: (...args: unknown[]) => backendGet(...args) },
}));

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    profile: { id: 'u1', tenant_id: 't1', school_id: 's1' },
    user: { id: 'u1' },
    tenantId: 't1', getCurrentTenantId: () => 't1',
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
  beforeEach(() => {
    backendGet.mockReset().mockImplementation((url: string) => Promise.resolve({
      data: url.endsWith('/stats')
        ? { dailyMeals: 0, scheduledMeals: 0, lowStock: 0, pendingOrders: 0 }
        : [],
    }));
  });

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

    it('preserves a successful zero-stat response as genuine data', async () => {
      const { result } = renderHook(() => useCateringStats(), { wrapper });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(result.current.data).toEqual({ dailyMeals: 0, scheduledMeals: 0, lowStock: 0, pendingOrders: 0 });
      expect(result.current.error).toBeNull();
    });

    it('throws a stats outage to the route error boundary instead of fabricating zeros', async () => {
      backendGet.mockRejectedValue(new Error('catering stats offline'));
      class Boundary extends React.Component<{ children: React.ReactNode }, { error: Error | null }> {
        state = { error: null as Error | null };
        static getDerivedStateFromError(error: Error) { return { error }; }
        render() { return this.state.error ? React.createElement('div', null, this.state.error.message) : this.props.children; }
      }
      const Consumer = () => { useCateringStats(); return React.createElement('div', null, 'stats-ready'); };
      render(React.createElement(Boundary, null, React.createElement(wrapper, null, React.createElement(Consumer))));
      expect(await screen.findByText('catering stats offline')).toBeTruthy();
      expect(screen.queryByText('stats-ready')).toBeNull();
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

    it('preserves a successful empty inventory response', async () => {
      const { result } = renderHook(() => useKitchenInventory(), { wrapper });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(result.current.data).toEqual([]);
      expect(result.current.error).toBeNull();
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
