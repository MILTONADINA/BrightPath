import { describe, it, expect, vi } from 'vitest';
import { renderHook } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/lib/api/platform', () => ({
  fetchMrrData: vi.fn().mockResolvedValue({ current: 0, previous: 0, growth: 0 }),
  fetchMonthlyRevenue: vi.fn().mockResolvedValue([]),
  fetchRevenueByPlan: vi.fn().mockResolvedValue([]),
  fetchRevenueByCountry: vi.fn().mockResolvedValue([]),
  fetchTopPayingTenants: vi.fn().mockResolvedValue([]),
  fetchOutstandingInvoices: vi.fn().mockResolvedValue([]),
}));

import {
  useMrrData,
  useMonthlyRevenue,
  useRevenueByPlan,
  useRevenueByCountry,
  useTopPayingTenants,
  useOutstandingInvoices,
} from '@/hooks/usePlatformRevenue';

const wrapper = ({ children }: { children: React.ReactNode }) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return React.createElement(QueryClientProvider, { client: qc }, children);
};

describe('useMrrData', () => {
  it('returns a query result object', () => {
    const { result } = renderHook(() => useMrrData(), { wrapper });
    expect(result.current).toBeDefined();
    expect(result.current).toHaveProperty('data');
    expect(result.current).toHaveProperty('isLoading');
  });
});

describe('useMonthlyRevenue', () => {
  it('returns a query result object', () => {
    const { result } = renderHook(() => useMonthlyRevenue(), { wrapper });
    expect(result.current).toBeDefined();
    expect(result.current).toHaveProperty('data');
    expect(result.current).toHaveProperty('isLoading');
  });
});

describe('useRevenueByPlan', () => {
  it('returns a query result object', () => {
    const { result } = renderHook(() => useRevenueByPlan(), { wrapper });
    expect(result.current).toBeDefined();
    expect(result.current).toHaveProperty('data');
    expect(result.current).toHaveProperty('isLoading');
  });
});

describe('useRevenueByCountry', () => {
  it('returns a query result object', () => {
    const { result } = renderHook(() => useRevenueByCountry(), { wrapper });
    expect(result.current).toBeDefined();
    expect(result.current).toHaveProperty('data');
    expect(result.current).toHaveProperty('isLoading');
  });
});

describe('useTopPayingTenants', () => {
  it('returns a query result object', () => {
    const { result } = renderHook(() => useTopPayingTenants(), { wrapper });
    expect(result.current).toBeDefined();
    expect(result.current).toHaveProperty('data');
    expect(result.current).toHaveProperty('isLoading');
  });
});

describe('useOutstandingInvoices', () => {
  it('returns a query result object', () => {
    const { result } = renderHook(() => useOutstandingInvoices(), { wrapper });
    expect(result.current).toBeDefined();
    expect(result.current).toHaveProperty('data');
    expect(result.current).toHaveProperty('isLoading');
  });
});
