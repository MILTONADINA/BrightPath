/**
 * Tests for usePlanFeatures hook
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import React from 'react';

const mockFetchTenantEntitlements = vi.fn();

// Mock a real exported API boundary; the previous test invented two exports
// that production could never call successfully (INV-CONTRACT-004).
vi.mock('@/lib/api/tenant', () => ({
  fetchTenantEntitlements: (...args: unknown[]) => mockFetchTenantEntitlements(...args),
}));

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    profile: { id: 'user-1', tenant_id: 'tenant-1' },
    user: { id: 'user-1' },
  }),
}));

vi.mock('@/lib/production-logger', () => ({
  default: { log: vi.fn(), error: vi.fn(), warn: vi.fn() },
}));

import { usePlanFeatures } from '@/hooks/usePlanFeatures';

describe('usePlanFeatures', () => {
  let queryClient: QueryClient;

  const wrapper = ({ children }: { children: React.ReactNode }) =>
    React.createElement(QueryClientProvider, { client: queryClient }, children);

  beforeEach(() => {
    vi.clearAllMocks();
    queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
    });
  });

  const tenantEntitlements = [
    { feature_key: 'advanced_reports', is_enabled: true, limit_value: null },
    { feature_key: 'sms_alerts', is_enabled: false, limit_value: null },
    { feature_key: 'multi_campus', is_enabled: true, limit_value: null },
    { feature_key: 'max_students', is_enabled: true, limit_value: 500 },
    { feature_key: 'max_staff', is_enabled: true, limit_value: 50 },
  ];

  it('reads the caller tenant entitlements through the real API export', async () => {
    mockFetchTenantEntitlements.mockResolvedValue(tenantEntitlements);
    const { result } = renderHook(() => usePlanFeatures(), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(mockFetchTenantEntitlements).toHaveBeenCalledWith();
    expect(result.current.entitlements).toEqual(tenantEntitlements);
  });

  it('derives feature flags and numeric limits from the same entitlement rows', async () => {
    mockFetchTenantEntitlements.mockResolvedValue(tenantEntitlements);
    const { result } = renderHook(() => usePlanFeatures(), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.hasFeature('advanced_reports')).toBe(true);
    expect(result.current.hasFeature('sms_alerts')).toBe(false);
    expect(result.current.hasFeature('nonexistent_feature')).toBe(false);
    expect(result.current.getParameter('max_students')).toBe(500);
    expect(result.current.getParameter('max_staff')).toBe(50);
    expect(result.current.getParameter('nonexistent')).toBe(0);
  });

  it('enforces a stored limit and treats an absent limit as unlimited', async () => {
    mockFetchTenantEntitlements.mockResolvedValue(tenantEntitlements);
    const { result } = renderHook(() => usePlanFeatures(), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.isWithinLimit('max_students', 499)).toBe(true);
    expect(result.current.isWithinLimit('max_students', 500)).toBe(false);
    expect(result.current.isWithinLimit('unknown_limit', 99999)).toBe(true);
  });

  it('returns an actionable denial at the stored limit', async () => {
    mockFetchTenantEntitlements.mockResolvedValue(tenantEntitlements);
    const { result } = renderHook(() => usePlanFeatures(), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.canPerformAction('max_students', 499)).toEqual({ allowed: true });
    const denied = result.current.canPerformAction('max_students', 500);
    expect(denied.allowed).toBe(false);
    expect(denied.reason).toContain('max students');
    expect(denied.reason).toContain('500');
  });

  it('returns empty effective state when the endpoint has no rows', async () => {
    mockFetchTenantEntitlements.mockResolvedValue([]);
    const { result } = renderHook(() => usePlanFeatures(), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.effectiveFeatures).toEqual({});
    expect(result.current.effectiveParameters).toEqual({});
  });
});
